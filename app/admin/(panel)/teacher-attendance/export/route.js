import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';
import { adminScope } from '@/lib/branch';
import { parseDay } from '@/lib/dates';
import { ATTENDANCE_LABEL } from '@/lib/utils';

export const dynamic = 'force-dynamic';
const cell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;

// Administrator-only CSV export of teacher attendance.
export async function GET(req) {
  const admin = await getSessionUser('ADMIN');
  if (!admin) return new NextResponse('Not found', { status: 404 });
  const scope = await adminScope();
  const sp = new URL(req.url).searchParams;
  const from = parseDay(sp.get('from')), to = parseDay(sp.get('to'));
  const teacherId = sp.get('teacherId') || '';
  const rows = await prisma.teacherAttendance.findMany({
    where: {
      ...(scope.branchId ? { branchId: scope.branchId } : {}),
      ...(teacherId ? { teacherId } : {}),
      ...(from || to ? { date: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } } : {}),
    },
    orderBy: [{ date: 'asc' }], include: { teacher: true, branch: true }, take: 50000,
  });
  const lines = [['Date', 'Teacher', 'Branch', 'Status', 'Arrival time', 'Note', 'Recorded by'].map(cell).join(',')];
  for (const r of rows) lines.push([r.date.toISOString().slice(0, 10), r.teacher.displayName, r.branch.name, ATTENDANCE_LABEL[r.status], r.arrivalTime, r.note, r.recordedBy].map(cell).join(','));
  return new NextResponse('\uFEFF' + lines.join('\r\n'), {
    headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="teacher-attendance.csv"', 'Cache-Control': 'no-store' },
  });
}
