import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';
import { assertTeacherClass } from '@/lib/branch';
import { signedUrl } from '@/lib/storage';

// Pupil and teacher photographs are private. A short-lived link is created only
// after checking who is asking:
//   administrator -> any photo
//   teacher       -> pupils of THEIR assigned classes (in an authorised branch) and their own photo
//   pupil         -> their own photo only
export const dynamic = 'force-dynamic';
const notFound = () => new NextResponse('Not found', { status: 404 });

export async function GET(_req, { params }) {
  const { kind, id } = params;
  if (!['student', 'teacher'].includes(kind)) return notFound();

  const [admin, teacher, student] = await Promise.all([
    getSessionUser('ADMIN'), getSessionUser('TEACHER'), getSessionUser('STUDENT'),
  ]);

  let path = null;
  let allowed = false;
  if (kind === 'student') {
    const st = await prisma.student.findUnique({ where: { id }, select: { id: true, photoPath: true, classId: true } });
    if (!st) return notFound();
    path = st.photoPath;
    if (admin) allowed = true;
    else if (teacher?.teacher && (await assertTeacherClass(teacher, st.classId))) allowed = true;
    else if (student?.student && student.student.id === st.id && student.student.portalEnabled) allowed = true;
  } else {
    const t = await prisma.teacher.findUnique({ where: { id }, select: { id: true, photoPath: true } });
    if (!t) return notFound();
    path = t.photoPath;
    if (admin) allowed = true;
    else if (teacher?.teacher && teacher.teacher.id === t.id) allowed = true;
  }
  if (!allowed || !path) return notFound();

  const url = await signedUrl(path, 600).catch(() => null);
  if (!url) return notFound();
  const res = NextResponse.redirect(url, 302);
  res.headers.set('Cache-Control', 'private, max-age=300');
  return res;
}
