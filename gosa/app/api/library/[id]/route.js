import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';
import { assertTeacherSubject } from '@/lib/branch';
import { signedUrl } from '@/lib/storage';

// E-Library files. There is NO public link to any PDF. This route decides, on
// the server, whether the person asking may open the file, and only then makes
// a link that expires in two minutes.
//   ?download=1 -> saves the file, otherwise it opens in the browser for preview
//   The file is streamed through this route so the storage link never reaches the browser.
export const dynamic = 'force-dynamic';
const notFound = () => new NextResponse('Not found', { status: 404 });

export async function GET(req, { params }) {
  const m = await prisma.learningMaterial.findUnique({ where: { id: params.id } });
  if (!m) return notFound();

  const [admin, teacher, student] = await Promise.all([
    getSessionUser('ADMIN'), getSessionUser('TEACHER'), getSessionUser('STUDENT'),
  ]);

  let allowed = false;
  if (admin) allowed = true;
  else if (teacher?.teacher && (await assertTeacherSubject(teacher, m.classId, m.subjectId))) allowed = true;
  else if (student?.student) {
    const s = student.student;
    // same branch AND same class AND published, and the portal must be switched on
    allowed = s.portalEnabled && m.published && m.branchId === s.branchId && m.classId === s.classId;
  }
  if (!allowed) return notFound();

  const download = new URL(req.url).searchParams.get('download') === '1';
  const url = await signedUrl(m.filePath, 60).catch(() => null);
  if (!url) return notFound();

  // The file is streamed THROUGH this route (the signed link is never shown to the
  // browser), so previews work in every browser and access stays under our control.
  const upstream = await fetch(url, { cache: 'no-store' }).catch(() => null);
  if (!upstream || !upstream.ok || !upstream.body) return notFound();
  const safeName = (m.fileName || 'material.pdf').replace(/[^\w.\- ]+/g, '_');
  const headers = new Headers({
    'Content-Type': 'application/pdf',
    'Content-Disposition': `${download ? 'attachment' : 'inline'}; filename="${safeName}"`,
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'SAMEORIGIN',
  });
  const len = upstream.headers.get('content-length');
  if (len) headers.set('Content-Length', len);
  return new Response(upstream.body, { status: 200, headers });
}
