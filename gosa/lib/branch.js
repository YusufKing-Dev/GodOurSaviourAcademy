// Branch separation lives HERE, on the server. Every admin, teacher and student
// query goes through these helpers, so a request for another branch's record is
// refused even if someone edits a URL or calls an action directly.
import { cache } from 'react';
import { cookies } from 'next/headers';
import { prisma } from './db';

export const SCOPE_COOKIE = 'gosa_branch';

export const getBranches = cache(async () =>
  prisma.branch.findMany({ orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] })
);

// ---------------------------------------------------------------- admin ----
// The administrator may work in all branches. The selector (All / Branch A /
// Branch B) is stored in a cookie and re-validated against the database on
// every request: an unknown value simply means "All branches".
export const adminScope = cache(async () => {
  const branches = await getBranches();
  const raw = cookies().get(SCOPE_COOKIE)?.value;
  const branch = branches.find((b) => b.id === raw) || null;
  return { branches, branch, branchId: branch ? branch.id : null };
});

// Prisma `where` fragments for the selected branch (empty = all branches).
export const byBranch = (scope) => (scope.branchId ? { branchId: scope.branchId } : {});
export const byClassBranch = (scope) => (scope.branchId ? { class: { branchId: scope.branchId } } : {});

// ------------------------------------------------------------- teachers ----
export async function teacherBranchIds(user) {
  const rows = await prisma.teacherBranch.findMany({ where: { teacherId: user.teacher.id }, select: { branchId: true } });
  return rows.map((r) => r.branchId);
}

// A teacher may open a class only if (1) the administrator assigned it to them
// AND (2) the class belongs to a branch the teacher is authorised for.
export async function assertTeacherClass(user, classId) {
  if (!classId) return null;
  const link = await prisma.teacherClass.findUnique({
    where: { teacherId_classId: { teacherId: user.teacher.id, classId } },
    include: { class: { include: { branch: true } } },
  });
  if (!link || !link.class.active) return null;
  const ok = await prisma.teacherBranch.findUnique({
    where: { teacherId_branchId: { teacherId: user.teacher.id, branchId: link.class.branchId } },
  });
  return ok ? link.class : null;
}

// Subject-level permission: the teacher must be assigned to this exact
// class AND subject (results, library uploads).
export async function assertTeacherSubject(user, classId, subjectId) {
  const cls = await assertTeacherClass(user, classId);
  if (!cls || !subjectId) return null;
  const link = await prisma.teacherSubject.findUnique({
    where: { teacherId_classId_subjectId: { teacherId: user.teacher.id, classId, subjectId } },
    include: { subject: true },
  });
  if (!link || !link.subject.active) return null;
  return { class: cls, subject: link.subject };
}

// Every class (with branch) a teacher is currently allowed to work in.
export async function teacherClasses(user) {
  const branchIds = await teacherBranchIds(user);
  if (!branchIds.length) return [];
  const links = await prisma.teacherClass.findMany({
    where: { teacherId: user.teacher.id, class: { active: true, branchId: { in: branchIds } } },
    include: { class: { include: { branch: true } } },
  });
  return links.map((l) => l.class).sort((a, b) => a.branch.name.localeCompare(b.branch.name) || a.sortOrder - b.sortOrder);
}

// ------------------------------------------------------------- students ----
// A student's branch and class always come from THEIR database record.
export const studentScope = (user) => ({ branchId: user.student.branchId, classId: user.student.classId });

// Checks that a class and a subject belong to the same branch before linking them.
export async function sameBranch(classId, subjectId) {
  const [c, s] = await Promise.all([
    prisma.schoolClass.findUnique({ where: { id: classId }, select: { branchId: true } }),
    prisma.subject.findUnique({ where: { id: subjectId }, select: { branchId: true } }),
  ]);
  return !!c && !!s && c.branchId === s.branchId;
}
