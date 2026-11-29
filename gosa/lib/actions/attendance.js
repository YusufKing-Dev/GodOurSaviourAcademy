'use server';

import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { assertTeacherClass } from '@/lib/branch';
import { getCurrent } from '@/lib/academic';
import { audit } from '@/lib/audit';
import { str, ok, fail } from '@/lib/utils';
import { parseDay, todayLagos } from '@/lib/dates';

const STATUSES = ['PRESENT', 'ABSENT', 'LATE'];

// Shared by teachers and the administrator. `who` decides what is allowed.
async function save(who, classId, dateStr, fd) {
  const day = parseDay(dateStr);
  if (!day) return fail('Choose a valid date.');
  if (day.toISOString().slice(0, 10) > todayLagos()) return fail('Attendance cannot be recorded for a future date.');

  const cls = who.admin
    ? await prisma.schoolClass.findUnique({ where: { id: classId } })
    : await assertTeacherClass(who.user, classId);
  if (!cls) return fail('You are not assigned to this class.');

  const { term } = await getCurrent();
  if (!term) return fail('The administrator has not set the current term yet.');

  // Students must really belong to this class and branch (never trust the form).
  const students = await prisma.student.findMany({
    where: { classId, branchId: cls.branchId, user: { active: true } },
    select: { id: true },
  });
  if (!students.length) return fail('This class has no active students.');

  const rows = [];
  for (const st of students) {
    const status = str(fd, 'st_' + st.id, 10);
    if (!STATUSES.includes(status)) return fail('Mark every student as Present, Absent or Late before saving.');
    rows.push({ studentId: st.id, status });
  }

  const recorder = who.user.teacher?.displayName || who.user.username;
  // One row per student, class and date: re-saving updates instead of duplicating.
  await prisma.$transaction(
    rows.map((r) =>
      prisma.attendance.upsert({
        where: { studentId_classId_date: { studentId: r.studentId, classId, date: day } },
        create: { studentId: r.studentId, classId, branchId: cls.branchId, termId: term.id, date: day, status: r.status, recordedById: who.user.id, recordedBy: recorder },
        update: { status: r.status, recordedById: who.user.id, recordedBy: recorder },
      })
    )
  );
  await audit(who.user, 'ATTENDANCE_SAVED', 'class', classId, `${cls.name} ${dateStr}: ${rows.length} pupils`);
  revalidatePath('/teacher/attendance');
  revalidatePath('/admin/attendance');
  revalidatePath('/student/attendance');
  return ok(`Attendance saved for ${rows.length} pupils.`);
}

export async function saveTeacherAttendance(classId, dateStr, fd) {
  const user = await requireUser('TEACHER');
  return save({ admin: false, user }, classId, dateStr, fd);
}

export async function saveAdminAttendance(classId, dateStr, fd) {
  const user = await requireUser('ADMIN');
  return save({ admin: true, user }, classId, dateStr, fd);
}
