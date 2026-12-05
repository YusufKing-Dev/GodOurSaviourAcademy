'use server';

import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { audit } from '@/lib/audit';
import { parseDay, todayLagos } from '@/lib/dates';
import { str, ok, fail } from '@/lib/utils';

const STATUSES = ['PRESENT', 'LATE', 'ABSENT'];
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

// Teacher attendance is recorded by the ADMINISTRATOR only. A teacher cannot mark
// their own attendance. For each teacher of the branch the admin chooses Present,
// Late or Absent and types the time they arrived. "Not recorded" clears the entry.
export async function saveTeacherAttendanceAdmin(branchId, dateStr, fd) {
  const admin = await requireUser('ADMIN');
  const day = parseDay(dateStr);
  if (!day) return fail('Choose a valid date.');
  if (day.toISOString().slice(0, 10) > todayLagos()) return fail('Attendance cannot be recorded for a future date.');
  const branch = await prisma.branch.findUnique({ where: { id: branchId } });
  if (!branch) return fail('Choose a branch.');

  // only teachers authorised for THIS branch can be recorded here
  const teachers = await prisma.teacher.findMany({
    where: { user: { active: true }, branches: { some: { branchId } } },
    select: { id: true, displayName: true },
  });

  const ops = [];
  let saved = 0, cleared = 0;
  for (const t of teachers) {
    const status = str(fd, 'st_' + t.id, 10);
    const where = { teacherId_branchId_date: { teacherId: t.id, branchId, date: day } };
    if (!status) {
      ops.push(prisma.teacherAttendance.deleteMany({ where: { teacherId: t.id, branchId, date: day } }));
      cleared += 1;
      continue;
    }
    if (!STATUSES.includes(status)) return fail(`${t.displayName}: choose Present, Late or Absent.`);
    const time = status === 'ABSENT' ? null : str(fd, 'tm_' + t.id, 5);
    if (status !== 'ABSENT' && !TIME.test(time || '')) return fail(`${t.displayName}: enter the time they arrived (for example 07:45).`);
    const note = str(fd, 'nt_' + t.id, 200) || null;
    ops.push(prisma.teacherAttendance.upsert({
      where,
      create: { teacherId: t.id, branchId, date: day, status, arrivalTime: time, note, recordedBy: admin.username },
      update: { status, arrivalTime: time, note, recordedBy: admin.username },
    }));
    saved += 1;
  }
  if (!ops.length) return fail('This branch has no active teachers yet.');
  await prisma.$transaction(ops);
  await audit(admin, 'TEACHER_ATTENDANCE_SAVED', 'branch', branchId, `${branch.name} ${dateStr}: ${saved} recorded`);
  revalidatePath('/admin/teacher-attendance');
  revalidatePath('/teacher/my-attendance');
  return ok(`Teacher attendance saved for ${branch.name}, ${dateStr} (${saved} recorded).`);
}
