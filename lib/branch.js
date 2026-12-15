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

// ------------------------------------------------------------- sections ----
// Secondary = JSS 1 to SS 3 (the Junior and Senior Secondary levels). Everything
// else (Creche, KG, Nursery, Primary, Adult Education) is the Primary section.
export const SECONDARY_CLASS_WHERE = {
  OR: [
    { level: { name: { contains: 'secondary', mode: 'insensitive' } } },
    { name: { startsWith: 'JSS', mode: 'insensitive' } },
    { name: { startsWith: 'SS', mode: 'insensitive' } },
  ],
};
// cls must include its level ({ level: true }) for the level name to be checked.
export const isSecondaryClass = (cls) =>
  !!cls && (/secondary/i.test(cls.level?.name || '') || /^(jss|ss)/i.test(cls.name || ''));
export const isSecondaryTeacher = (user) => user?.teacher?.section === 'SECONDARY';
// "All sections" teacher: every class (Primary and Secondary) of the branches she belongs to.
export const isAllTeacher = (user) => user?.teacher?.section === 'ALL';

// ------------------------------------------------------------- teachers ----
export async function teacherBranchIds(user) {
  const rows = await prisma.teacherBranch.findMany({ where: { teacherId: user.teacher.id }, select: { branchId: true } });
  return rows.map((r) => r.branchId);
}

// A teacher may open a class only if the class belongs to a branch the teacher is
// authorised for AND:
//   * All-sections teacher: any class of that branch, no assignment needed.
//   * Secondary teacher: the class is any Secondary class (JSS 1 to SS 3), no assignment needed.
//   * Primary teacher: the administrator assigned that class to them. This may include
//     one or more Secondary classes (for example Primary 3, Primary 4 and JSS 1).
export async function assertTeacherClass(user, classId) {
  if (!classId) return null;
  const cls = await prisma.schoolClass.findUnique({
    where: { id: classId },
    include: { branch: true, level: true },
  });
  if (!cls || !cls.active) return null;
  const ok = await prisma.teacherBranch.findUnique({
    where: { teacherId_branchId: { teacherId: user.teacher.id, branchId: cls.branchId } },
  });
  if (!ok) return null;
  if (isAllTeacher(user)) return cls;
  if (isSecondaryTeacher(user)) return isSecondaryClass(cls) ? cls : null;
  const link = await prisma.teacherClass.findUnique({
    where: { teacherId_classId: { teacherId: user.teacher.id, classId } },
  });
  return link ? cls : null;
}

// Subject-level permission: a teacher assigned to a class takes EVERY subject
// that the class has (results, library uploads, CBT).
export async function assertTeacherSubject(user, classId, subjectId) {
  const cls = await assertTeacherClass(user, classId);
  if (!cls || !subjectId) return null;
  const link = await prisma.classSubject.findUnique({
    where: { classId_subjectId: { classId, subjectId } },
    include: { subject: true },
  });
  if (!link || !link.subject.active) return null;
  return { class: cls, subject: link.subject };
}

// Every class (with branch) a teacher is currently allowed to work in.
export async function teacherClasses(user) {
  const branchIds = await teacherBranchIds(user);
  if (!branchIds.length) return [];
  let classes;
  if (isAllTeacher(user)) {
    // All-sections teachers see every active class of their branches
    classes = await prisma.schoolClass.findMany({
      where: { active: true, branchId: { in: branchIds } },
      include: { branch: true },
    });
  } else if (isSecondaryTeacher(user)) {
    // Secondary teachers see every Secondary class of their branches
    classes = await prisma.schoolClass.findMany({
      where: { active: true, branchId: { in: branchIds }, ...SECONDARY_CLASS_WHERE },
      include: { branch: true },
    });
  } else {
    // Primary teachers see only the classes assigned to them (Secondary classes included, if assigned)
    const links = await prisma.teacherClass.findMany({
      where: { teacherId: user.teacher.id, class: { active: true, branchId: { in: branchIds } } },
      include: { class: { include: { branch: true } } },
    });
    classes = links.map((l) => l.class);
  }
  return classes.sort((a, b) => a.branch.name.localeCompare(b.branch.name) || a.sortOrder - b.sortOrder);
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
