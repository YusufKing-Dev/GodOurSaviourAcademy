import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';
import { adminScope, byBranch } from '@/lib/branch';
import { parseDay } from '@/lib/dates';
import { studentName, ATTENDANCE_LABEL } from '@/lib/utils';

export const dynamic = 'force-dynamic';
const cell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;

// Administrator-only CSV export of attendance, with the same filters as the page.
export async function GET(req) {
  const admin = await getSessionUser('ADMIN');
  if (!admin) return new NextResponse('Not found', { status: 404 });
  const scope = await adminScope();
  const sp = new URL(req.url).searchParams;
  const classId = sp.get('classId') || '', studentId = sp.get('studentId') || '', termId = sp.get('termId') || '';
  const date = parseDay(sp.get('date'));
  const rows = await prisma.attendance.findMany({
    where: { ...byBranch(scope), ...(classId ? { classId } : {}), ...(studentId ? { studentId } : {}), ...(termId ? { termId } : {}), ...(date ? { date } : {}) },
    orderBy: [{ date: 'asc' }, { classId: 'asc' }],
    include: { student: true, class: true, branch: true, term: { include: { session: true } } },
    take: 50000,
  });
  const head = ['Date', 'Admission no', 'Pupil', 'Branch', 'Class', 'Status', 'Session', 'Term', 'Recorded by'];
  const lines = [head.map(cell).join(',')];
  for (const r of rows) {
    lines.push([r.date.toISOString().slice(0, 10), r.student.admissionNo, studentName(r.student), r.branch.name, r.class.name, ATTENDANCE_LABEL[r.status], r.term.session.name, r.term.number, r.recordedBy].map(cell).join(','));
  }
  return new NextResponse('\uFEFF' + lines.join('\r\n'), {
    headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="attendance.csv"', 'Cache-Control': 'no-store' },
  });
}
