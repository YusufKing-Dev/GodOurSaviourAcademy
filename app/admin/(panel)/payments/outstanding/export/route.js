import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { getSessionUser } from '@/lib/auth';
import { adminScope, byBranch } from '@/lib/branch';
import { balancesFor } from '@/lib/payments';
import { studentName } from '@/lib/utils';

export const dynamic = 'force-dynamic';
const cell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;

// Administrator-only CSV of pupils who owe fees.
export async function GET(req) {
  const admin = await getSessionUser('ADMIN');
  if (!admin) return new NextResponse('Not found', { status: 404 });
  const scope = await adminScope();
  const classId = new URL(req.url).searchParams.get('classId') || '';
  const students = await prisma.student.findMany({
    where: { ...byBranch(scope), ...(classId ? { classId } : {}), user: { active: true } },
    include: { class: true, branch: true }, orderBy: [{ branch: { sortOrder: 'asc' } }, { class: { sortOrder: 'asc' } }, { surname: 'asc' }],
  });
  const bal = await balancesFor(students);
  const lines = [['Admission no', 'Student', 'Branch', 'Class', 'Earlier terms', 'Current term', 'Total outstanding', 'Portal'].map(cell).join(',')];
  for (const s of students) {
    const b = bal.get(s.id);
    if (!b || b.total <= 0) continue;
    lines.push([s.admissionNo, studentName(s), s.branch.name, s.class.name, b.arrears, b.currentBalance, b.total, s.portalEnabled ? 'ON' : 'OFF'].map(cell).join(','));
  }
  return new NextResponse('\uFEFF' + lines.join('\r\n'), {
    headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="outstanding-balances.csv"', 'Cache-Control': 'no-store' },
  });
}
