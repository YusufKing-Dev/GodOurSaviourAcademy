'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { prisma } from '@/lib/db';
import { requireUser, hashPassword, initialPassword } from '@/lib/auth';
import { audit } from '@/lib/audit';
import { removeObjects } from '@/lib/storage';
import { isSecondaryClass } from '@/lib/branch';
import { termsUpToCurrent, ensureStudentFees } from '@/lib/payments';
import {
  str, normKey, normAdmission, isAdmissionFormat, ADMISSION_HINT, branchLetter, isEmail, isPhone, studentName, ok, fail,
} from '@/lib/utils';

const A = () => requireUser('ADMIN');
const refresh = () => {
  revalidatePath('/admin', 'layout');
  revalidatePath('/teacher', 'layout');
  revalidatePath('/student', 'layout');
};

// ------------------------------------------------------------------ STUDENTS
function readStudent(fd) {
  const dobRaw = str(fd, 'dob', 12);
  const admRaw = str(fd, 'admissionDate', 12);
  return {
    admissionNo: normAdmission(str(fd, 'admissionNo', 60)),
    surname: str(fd, 'surname', 60),
    firstName: str(fd, 'firstName', 60),
    otherNames: str(fd, 'otherNames', 80) || null,
    gender: str(fd, 'gender', 10),
    dob: dobRaw ? new Date(dobRaw) : null,
    admissionDate: admRaw ? new Date(admRaw) : null,
    branchId: str(fd, 'branchId', 40),
    classId: str(fd, 'classId', 40),
    guardianName: str(fd, 'guardianName', 120) || null,
    guardianPhone: str(fd, 'guardianPhone', 25) || null,
    guardianEmail: str(fd, 'guardianEmail', 120).toLowerCase() || null,
    address: str(fd, 'address', 300) || null,
    photoPath: str(fd, 'photoPath', 300) || null,
    portalEnabled: fd.get('portalEnabled') === 'on',
  };
}

// currentNo: the number the pupil already has (editing). An older number that is left
// unchanged is not rejected, so existing pupils can still be edited; any NEW number
// must be GOSA/BA/000 (Branch A) or GOSA/BB/000 (Branch B).
async function checkStudent(d, currentNo = null) {
  if (!d.admissionNo) return 'Enter an admission number.';
  const unchanged = !!currentNo && d.admissionNo === currentNo;
  if (!unchanged && !isAdmissionFormat(d.admissionNo)) return ADMISSION_HINT;
  if (!d.surname) return 'Enter the student’s surname.';
  if (!d.firstName) return 'Enter the student’s first name.';
  if (!['Male', 'Female'].includes(d.gender)) return 'Select the student’s gender.';
  if (d.dob && Number.isNaN(d.dob.getTime())) return 'The date of birth is not a valid date.';
  if (d.admissionDate && Number.isNaN(d.admissionDate.getTime())) return 'The admission date is not a valid date.';
  if (d.guardianPhone && !isPhone(d.guardianPhone)) return 'Enter a valid parent/guardian phone number or leave it empty.';
  if (d.guardianEmail && !isEmail(d.guardianEmail)) return 'Enter a valid parent/guardian email or leave it empty.';
  if (!d.branchId) return 'Select a branch.';
  if (!d.classId) return 'Select a class.';
  // The class must exist, be active and belong to the SAME branch as the student.
  const cls = await prisma.schoolClass.findUnique({ where: { id: d.classId } });
  if (!cls) return 'That class does not exist.';
  if (cls.branchId !== d.branchId) return 'The selected class does not belong to the selected branch.';
  // the branch code in the admission number must match the pupil's branch
  if (isAdmissionFormat(d.admissionNo)) {
    const branch = await prisma.branch.findUnique({ where: { id: d.branchId } });
    const letter = branchLetter(branch?.name);
    if (letter && !d.admissionNo.startsWith(`GOSA/B${letter}/`)) {
      return `${branch.name} admission numbers must be in the format GOSA/B${letter}/000 (for example GOSA/B${letter}/001).`;
    }
  }
  return null;
}

export async function createStudent(fd) {
  const admin = await A();
  const d = readStudent(fd);
  const problem = await checkStudent(d);
  if (problem) return fail(problem);
  const key = d.admissionNo.toLowerCase();
  if (await prisma.user.findUnique({ where: { usernameKey: key } })) {
    return fail(`The admission number ${d.admissionNo} is already in use. No two pupils can share an admission number.`);
  }
  const password = str(fd, 'password', 60) || d.surname;
  if (password.trim().length < 3) return fail('The initial password must be at least 3 characters.');

  const user = await prisma.user.create({
    data: {
      username: d.admissionNo,
      usernameKey: key,
      passwordHash: await hashPassword(initialPassword(password)),
      role: 'STUDENT',
      mustChangePassword: false,
      student: { create: d },
    },
    include: { student: true },
  });
  await audit(admin, 'STUDENT_CREATED', 'student', user.student.id, `${studentName(d)} (${d.admissionNo})`);
  refresh();
  redirect(`/admin/students/${user.student.id}?created=1`);
}

export async function updateStudent(id, fd) {
  const admin = await A();
  const d = readStudent(fd);
  const st = await prisma.student.findUnique({ where: { id } });
  if (!st) return fail('Student not found.');
  const problem = await checkStudent(d, st.admissionNo);
  if (problem) return fail(problem);
  const key = d.admissionNo.toLowerCase();
  const clash = await prisma.user.findUnique({ where: { usernameKey: key } });
  if (clash && clash.id !== st.userId) return fail(`The admission number ${d.admissionNo} is already in use.`);

  // moving to another class: first save this student's fees for the terms so far,
  // using the OLD class, so earlier terms keep the fee they were charged
  if (st.classId !== d.classId) await ensureStudentFees([st], await termsUpToCurrent());
  await prisma.$transaction([
    prisma.user.update({ where: { id: st.userId }, data: { username: d.admissionNo, usernameKey: key } }),
    prisma.student.update({ where: { id }, data: d }),
  ]);
  if (st.photoPath && st.photoPath !== d.photoPath) await removeObjects(st.photoPath);
  await audit(admin, 'STUDENT_UPDATED', 'student', id, `${studentName(d)} (${d.admissionNo})`);
  refresh();
  return ok('Student details saved.');
}

// Switches a student's portal ON or OFF. Enforced on every request by the server.
export async function setPortalAccess(id, enabled) {
  const admin = await A();
  const st = await prisma.student.update({ where: { id }, data: { portalEnabled: !!enabled } }).catch(() => null);
  if (!st) return fail('Student not found.');
  await audit(admin, enabled ? 'PORTAL_ON' : 'PORTAL_OFF', 'student', id, `${studentName(st)} (${st.admissionNo})`);
  refresh();
  return ok(enabled ? 'Portal access is now ON.' : 'Portal access is now OFF.');
}

export async function resetStudentPassword(id, fd) {
  const admin = await A();
  const st = await prisma.student.findUnique({ where: { id } });
  if (!st) return fail('Student not found.');
  const pw = (fd && str(fd, 'password', 60)) || st.surname;
  if (pw.trim().length < 3) return fail('The password must be at least 3 characters.');
  await prisma.user.update({
    where: { id: st.userId },
    data: { passwordHash: await hashPassword(initialPassword(pw)), mustChangePassword: false, tokenVersion: { increment: 1 } },
  });
  await audit(admin, 'PASSWORD_RESET', 'student', id, `${st.admissionNo}`);
  return ok(`Password reset. The student can now log in with: ${pw}`);
}

export async function setStudentActive(id, active) {
  const admin = await A();
  const st = await prisma.student.findUnique({ where: { id } });
  if (!st) return fail('Student not found.');
  await prisma.user.update({ where: { id: st.userId }, data: { active: !!active, tokenVersion: { increment: 1 } } });
  await audit(admin, active ? 'STUDENT_ACTIVATED' : 'STUDENT_DEACTIVATED', 'student', id, st.admissionNo);
  refresh();
  return ok(active ? 'Student reactivated.' : 'Student deactivated.');
}

export async function deleteStudent(id) {
  const admin = await A();
  const st = await prisma.student.findUnique({
    where: { id },
    include: { _count: { select: { results: true, attendance: true, payments: true } } },
  });
  if (!st) return fail('Student not found.');
  if (st._count.results > 0 || st._count.attendance > 0 || st._count.payments > 0) {
    return fail('This student has results, attendance or payments on record. Deactivate the student instead of deleting, so school records are kept.');
  }
  await prisma.user.delete({ where: { id: st.userId } });
  await removeObjects(st.photoPath);
  await audit(admin, 'STUDENT_DELETED', 'student', id, `${studentName(st)} (${st.admissionNo})`);
  refresh();
  redirect('/admin/students');
}

// ------------------------------------------------------------------ TEACHERS
export async function createTeacher(fd) {
  const admin = await A();
  const fullName = str(fd, 'fullName', 100);
  const displayName = str(fd, 'displayName', 100) || fullName;
  const username = str(fd, 'username', 60);
  const password = String(fd.get('password') || '');
  const phone = str(fd, 'phone', 25) || null;
  const email = str(fd, 'email', 120).toLowerCase() || null;
  const photoPath = str(fd, 'photoPath', 300) || null;
  const section = str(fd, 'section', 12) === 'SECONDARY' ? 'SECONDARY' : 'PRIMARY';
  const branchIds = [...new Set(fd.getAll('branchIds').map(String))];

  if (fullName.length < 2) return fail('Enter the teacher’s full name.');
  if (username.length < 2) return fail('Enter a login name for the teacher.');
  if (password.length < 6) return fail('The password must be at least 6 characters.');
  if (email && !isEmail(email)) return fail('Enter a valid email address or leave it empty.');
  if (phone && !isPhone(phone)) return fail('Enter a valid phone number or leave it empty.');
  if (!branchIds.length) return fail('Select at least one branch for this teacher.');
  const valid = await prisma.branch.count({ where: { id: { in: branchIds } } });
  if (valid !== branchIds.length) return fail('One of the selected branches does not exist.');
  if (await prisma.user.findUnique({ where: { usernameKey: normKey(username) } })) {
    return fail(`The login name "${username}" is already taken. Add a number or initial to make it unique.`);
  }

  const user = await prisma.user.create({
    data: {
      username, usernameKey: normKey(username), passwordHash: await hashPassword(password),
      role: 'TEACHER', mustChangePassword: true,
      teacher: { create: { fullName, displayName, section, phone, email, photoPath, branches: { create: branchIds.map((branchId) => ({ branchId })) } } },
    },
    include: { teacher: true },
  });
  await audit(admin, 'TEACHER_CREATED', 'teacher', user.teacher.id, `${displayName} (${username})`);
  refresh();
  redirect(`/admin/teachers/${user.teacher.id}?created=1`);
}

export async function updateTeacher(id, fd) {
  const admin = await A();
  const t = await prisma.teacher.findUnique({ where: { id }, include: { branches: true } });
  if (!t) return fail('Teacher not found.');
  const fullName = str(fd, 'fullName', 100);
  const displayName = str(fd, 'displayName', 100) || fullName;
  const username = str(fd, 'username', 60);
  const phone = str(fd, 'phone', 25) || null;
  const email = str(fd, 'email', 120).toLowerCase() || null;
  const photoPath = str(fd, 'photoPath', 300) || null;
  const active = fd.get('active') === 'on';
  const section = str(fd, 'section', 12) === 'SECONDARY' ? 'SECONDARY' : 'PRIMARY';
  const branchIds = [...new Set(fd.getAll('branchIds').map(String))];

  if (fullName.length < 2) return fail('Enter the teacher’s full name.');
  if (username.length < 2) return fail('Enter a login name for the teacher.');
  if (email && !isEmail(email)) return fail('Enter a valid email address or leave it empty.');
  if (phone && !isPhone(phone)) return fail('Enter a valid phone number or leave it empty.');
  if (!branchIds.length) return fail('A teacher must belong to at least one branch.');
  const valid = await prisma.branch.count({ where: { id: { in: branchIds } } });
  if (valid !== branchIds.length) return fail('One of the selected branches does not exist.');
  const clash = await prisma.user.findUnique({ where: { usernameKey: normKey(username) } });
  if (clash && clash.id !== t.userId) return fail(`The login name "${username}" is already taken.`);

  // Removing a branch also removes this teacher's class and subject links in that branch.
  const removed = t.branches.map((b) => b.branchId).filter((b) => !branchIds.includes(b));
  await prisma.$transaction([
    prisma.user.update({ where: { id: t.userId }, data: { username, usernameKey: normKey(username), active, tokenVersion: active ? undefined : { increment: 1 } } }),
    prisma.teacher.update({ where: { id }, data: { fullName, displayName, section, phone, email, photoPath } }),
    prisma.teacherBranch.deleteMany({ where: { teacherId: id, branchId: { notIn: branchIds } } }),
    prisma.teacherBranch.createMany({ data: branchIds.map((branchId) => ({ teacherId: id, branchId })), skipDuplicates: true }),
    ...(removed.length
      ? [
          prisma.teacherClass.deleteMany({ where: { teacherId: id, class: { branchId: { in: removed } } } }),
          prisma.teacherSubject.deleteMany({ where: { teacherId: id, class: { branchId: { in: removed } } } }),
        ]
      : []),
  ]);
  if (t.photoPath && t.photoPath !== photoPath) await removeObjects(t.photoPath);
  await audit(admin, 'TEACHER_UPDATED', 'teacher', id, `${displayName} (${username})`);
  refresh();
  return ok('Teacher details saved.');
}

// Classes a teacher is responsible for. A teacher takes EVERY subject of an
// assigned class, so no subject choice is needed. Form values: classIds.
export async function setTeacherAssignments(id, fd) {
  const admin = await A();
  const t = await prisma.teacher.findUnique({ where: { id }, include: { branches: true } });
  if (!t) return fail('Teacher not found.');
  if (t.section === 'SECONDARY') return fail('Secondary teachers are not assigned class by class. They can already work in every Secondary class (JSS 1 to SS 3) of their branches.');
  const allowed = new Set(t.branches.map((b) => b.branchId));
  const classIds = [...new Set(fd.getAll('classIds').map(String))];

  const classes = await prisma.schoolClass.findMany({ where: { id: { in: classIds } }, include: { level: true } });
  if (classes.length !== classIds.length) return fail('One of the selected classes does not exist.');
  if (classes.some(isSecondaryClass)) return fail('Secondary classes (JSS 1 to SS 3) cannot be assigned one by one. Set the teacher’s section to Secondary instead.');
  if (classes.some((c) => !allowed.has(c.branchId))) {
    return fail('A class was selected from a branch this teacher is not assigned to. Add the branch to the teacher first.');
  }
  await prisma.$transaction([
    prisma.teacherClass.deleteMany({ where: { teacherId: id, classId: { notIn: classIds } } }),
    prisma.teacherClass.createMany({ data: classIds.map((classId) => ({ teacherId: id, classId })), skipDuplicates: true }),
  ]);
  await audit(admin, 'TEACHER_ASSIGNED', 'teacher', id, `${classIds.length} class(es)`);
  refresh();
  return ok('Class assignments saved. The teacher takes every subject of these classes.');
}

export async function resetTeacherPassword(id, fd) {
  const admin = await A();
  const t = await prisma.teacher.findUnique({ where: { id } });
  if (!t) return fail('Teacher not found.');
  const password = String(fd.get('password') || '');
  if (password.length < 6) return fail('The password must be at least 6 characters.');
  await prisma.user.update({
    where: { id: t.userId },
    data: { passwordHash: await hashPassword(password), mustChangePassword: true, tokenVersion: { increment: 1 } },
  });
  await audit(admin, 'PASSWORD_RESET', 'teacher', id, t.displayName);
  return ok('Password reset. The teacher will be asked to choose a new one at next login.');
}

export async function deleteTeacher(id) {
  const admin = await A();
  const t = await prisma.teacher.findUnique({
    where: { id },
    include: { _count: { select: { submissions: true, materials: true, attendance: true } } },
  });
  if (!t) return fail('Teacher not found.');
  if (t._count.submissions > 0 || t._count.materials > 0 || t._count.attendance > 0) {
    return fail('This teacher has result submissions, uploaded materials or attendance on record. Deactivate the account instead of deleting it.');
  }
  await prisma.user.delete({ where: { id: t.userId } });
  await removeObjects(t.photoPath);
  await audit(admin, 'TEACHER_DELETED', 'teacher', id, t.displayName);
  refresh();
  redirect('/admin/teachers');
}

// ------------------------------------------------------------------- BRANCHES
export async function saveBranch(id, fd) {
  const admin = await A();
  const name = str(fd, 'name', 80);
  const address = str(fd, 'address', 300) || null;
  const phones = str(fd, 'phones', 200) || null;
  const active = fd.get('active') === 'on';
  if (name.length < 2) return fail('Enter a branch name.');
  const clash = await prisma.branch.findUnique({ where: { name } });
  if (clash && clash.id !== id) return fail(`A branch named "${name}" already exists.`);
  await prisma.branch.update({ where: { id }, data: { name, address, phones, active } });
  await audit(admin, 'BRANCH_UPDATED', 'branch', id, name);
  refresh();
  revalidatePath('/', 'layout');
  return ok('Branch details saved.');
}

// -------------------------------------------------------------------- LEVELS
export async function saveLevel(id, fd) {
  const admin = await A();
  const name = str(fd, 'name', 60);
  const description = str(fd, 'description', 1000) || null;
  const sortOrder = parseInt(str(fd, 'sortOrder', 5), 10) || 0;
  const active = fd.get('active') === 'on';
  if (name.length < 2) return fail('Enter a level name.');
  const clash = await prisma.level.findUnique({ where: { name } });
  if (clash && clash.id !== id) return fail(`A level named "${name}" already exists.`);
  if (id === 'new') {
    await prisma.level.create({ data: { name, description, sortOrder, active } });
    await audit(admin, 'LEVEL_CREATED', 'level', null, name);
  } else {
    await prisma.level.update({ where: { id }, data: { name, description, sortOrder, active } });
    await audit(admin, 'LEVEL_UPDATED', 'level', id, name);
  }
  refresh();
  revalidatePath('/', 'layout');
  return ok('Level saved.');
}

// ------------------------------------------------------------------- CLASSES
export async function saveClass(id, fd) {
  const admin = await A();
  const name = str(fd, 'name', 40);
  const levelId = str(fd, 'levelId', 40);
  const sortOrder = parseInt(str(fd, 'sortOrder', 5), 10) || 0;
  const active = id === 'new' ? true : fd.get('active') === 'on';
  if (name.length < 2) return fail('Enter a class name.');
  if (!(await prisma.level.findUnique({ where: { id: levelId } }))) return fail('Select a level.');

  if (id === 'new') {
    const branchId = str(fd, 'branchId', 40);
    if (!(await prisma.branch.findUnique({ where: { id: branchId } }))) return fail('Select a branch.');
    const clash = await prisma.schoolClass.findUnique({ where: { branchId_name: { branchId, name } } });
    if (clash) return fail(`This branch already has a class named "${name}".`);
    const c = await prisma.schoolClass.create({ data: { branchId, levelId, name, sortOrder, active } });
    await audit(admin, 'CLASS_CREATED', 'class', c.id, name);
    refresh();
    redirect(`/admin/classes/${c.id}`);
  }
  const cur = await prisma.schoolClass.findUnique({ where: { id } });
  if (!cur) return fail('Class not found.');
  const clash = await prisma.schoolClass.findUnique({ where: { branchId_name: { branchId: cur.branchId, name } } });
  if (clash && clash.id !== id) return fail(`This branch already has a class named "${name}".`);
  await prisma.schoolClass.update({ where: { id }, data: { name, levelId, sortOrder, active } });
  await audit(admin, 'CLASS_UPDATED', 'class', id, name);
  refresh();
  revalidatePath('/', 'layout');
  return ok('Class saved.');
}

export async function deleteClass(id) {
  const admin = await A();
  const c = await prisma.schoolClass.findUnique({
    where: { id },
    include: { _count: { select: { students: true, submissions: true, attendance: true, materials: true } } },
  });
  if (!c) return fail('Class not found.');
  if (c._count.students > 0) return fail('This class still has students. Move them to another class first.');
  if (c._count.submissions > 0 || c._count.attendance > 0 || c._count.materials > 0) {
    return fail('This class has results, attendance or materials on record. Deactivate it instead of deleting.');
  }
  await prisma.schoolClass.delete({ where: { id } });
  await audit(admin, 'CLASS_DELETED', 'class', id, c.name);
  refresh();
  redirect('/admin/classes');
}

export async function setClassTeachers(classId, fd) {
  const admin = await A();
  const cls = await prisma.schoolClass.findUnique({ where: { id: classId }, include: { level: true } });
  if (!cls) return fail('Class not found.');
  if (isSecondaryClass(cls)) return fail('Secondary classes are open to every Secondary teacher of the branch, so no assignment is needed.');
  const ids = [...new Set(fd.getAll('teacherIds').map(String))];
  // only Primary-section teachers authorised for THIS class's branch can be assigned
  const ok2 = await prisma.teacherBranch.count({ where: { branchId: cls.branchId, teacherId: { in: ids }, teacher: { section: 'PRIMARY' } } });
  if (ok2 !== ids.length) return fail('A selected teacher is not a Primary teacher authorised for this branch.');
  await prisma.$transaction([
    prisma.teacherClass.deleteMany({ where: { classId, teacherId: { notIn: ids } } }),
    prisma.teacherClass.createMany({ data: ids.map((teacherId) => ({ teacherId, classId })), skipDuplicates: true }),
    prisma.teacherSubject.deleteMany({ where: { classId, teacherId: { notIn: ids } } }),
  ]);
  await audit(admin, 'CLASS_TEACHERS_SET', 'class', classId, `${ids.length} teacher(s) assigned`);
  refresh();
  return ok('Teacher assignments saved.');
}

export async function setClassSubjects(classId, fd) {
  const admin = await A();
  const cls = await prisma.schoolClass.findUnique({ where: { id: classId } });
  if (!cls) return fail('Class not found.');
  const ids = [...new Set(fd.getAll('subjectIds').map(String))];
  const valid = await prisma.subject.count({ where: { id: { in: ids }, branchId: cls.branchId } });
  if (valid !== ids.length) return fail('A selected subject belongs to a different branch.');
  await prisma.$transaction([
    prisma.classSubject.deleteMany({ where: { classId, subjectId: { notIn: ids } } }),
    prisma.classSubject.createMany({ data: ids.map((subjectId) => ({ subjectId, classId })), skipDuplicates: true }),
    prisma.teacherSubject.deleteMany({ where: { classId, subjectId: { notIn: ids } } }),
  ]);
  await audit(admin, 'CLASS_SUBJECTS_SET', 'class', classId, `${ids.length} subject(s)`);
  refresh();
  return ok('Subjects saved.');
}

// Move students into this class by admission number. Only students of the SAME
// branch can be moved this way; moving a pupil to another branch is done on the
// student's own page.
export async function addStudentsToClass(classId, fd) {
  const admin = await A();
  const cls = await prisma.schoolClass.findUnique({ where: { id: classId } });
  if (!cls) return fail('Class not found.');
  const nums = str(fd, 'admissionNos', 3000).split(/[\s,;]+/).map(normAdmission).filter(Boolean);
  if (!nums.length) return fail('Enter at least one admission number.');
  const found = await prisma.student.findMany({ where: { admissionNo: { in: nums } }, select: { admissionNo: true, branchId: true } });
  const usable = found.filter((f) => f.branchId === cls.branchId).map((f) => f.admissionNo);
  // keep earlier terms' fees on the old class before moving
  const moving = await prisma.student.findMany({ where: { admissionNo: { in: usable }, classId: { not: classId } }, select: { id: true, classId: true } });
  if (moving.length) await ensureStudentFees(moving, await termsUpToCurrent());
  const otherBranch = found.filter((f) => f.branchId !== cls.branchId).map((f) => f.admissionNo);
  const missing = nums.filter((n) => !found.some((f) => f.admissionNo === n));
  await prisma.student.updateMany({ where: { admissionNo: { in: usable } }, data: { classId } });
  await audit(admin, 'STUDENTS_MOVED', 'class', classId, `${usable.length} student(s) moved in`);
  refresh();
  const notes = [];
  if (missing.length) notes.push(`Not found: ${missing.join(', ')}`);
  if (otherBranch.length) notes.push(`Different branch (open their profile to transfer): ${otherBranch.join(', ')}`);
  return ok(`${usable.length} student(s) moved into this class.${notes.length ? ' ' + notes.join('. ') : ''}`);
}

// Switch the portal ON or OFF for many pupils at once (for example at the start of a
// term). Optionally limited to one branch and/or one class.
export async function bulkPortalAccess(fd) {
  const admin = await A();
  const branchId = str(fd, 'branchId', 40);
  const classId = str(fd, 'classId', 40);
  const enabled = str(fd, 'enabled', 5) === 'on';
  if (!branchId && !classId) return fail('Choose a branch or a class first.');
  if (classId) {
    const c = await prisma.schoolClass.findUnique({ where: { id: classId } });
    if (!c) return fail('That class does not exist.');
    if (branchId && c.branchId !== branchId) return fail('That class does not belong to the selected branch.');
  }
  const r = await prisma.student.updateMany({
    where: { ...(branchId ? { branchId } : {}), ...(classId ? { classId } : {}) },
    data: { portalEnabled: enabled },
  });
  await audit(admin, enabled ? 'PORTAL_ON_BULK' : 'PORTAL_OFF_BULK', 'student', null, `${r.count} student(s)`);
  refresh();
  return ok(`Portal access is now ${enabled ? 'ON' : 'OFF'} for ${r.count} student${r.count === 1 ? '' : 's'}.`);
}