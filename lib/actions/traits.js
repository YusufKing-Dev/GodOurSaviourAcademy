'use server';

import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { assertTeacherClass } from '@/lib/branch';
import { getCurrent } from '@/lib/academic';
import { audit } from '@/lib/audit';
import { parseScale, DEFAULT_TRAIT_SCALE } from '@/lib/traits';
import { str, ok, fail } from '@/lib/utils';

const A = () => requireUser('ADMIN');

// Ratings (5 to 1) for every trait, plus the class teacher's remark, for the whole
// class and the CURRENT term. A teacher can only save for a class assigned to them
// in a branch they are authorised for; the administrator can save for any class.
// An empty choice means "not rated" and clears an earlier rating.
export async function saveClassTraits(scope, classId, fd) {
  const user = await requireUser(scope === 'admin' ? 'ADMIN' : 'TEACHER');
  const cls = scope === 'admin'
    ? await prisma.schoolClass.findUnique({ where: { id: classId } })
    : await assertTeacherClass(user, classId);
  if (!cls) return fail('You are not assigned to this class.');
  const { term } = await getCurrent();
  if (!term) return fail('The administrator has not set the current term yet.');

  // only pupils really in this class and branch
  const students = await prisma.student.findMany({
    where: { classId: cls.id, branchId: cls.branchId, user: { active: true } },
    select: { id: true },
  });
  const traits = await prisma.trait.findMany({ where: { active: true }, select: { id: true } });
  const studentIds = students.map((s) => s.id);
  const traitIds = traits.map((t) => t.id);

  const data = [];
  for (const s of students) {
    for (const t of traits) {
      const raw = str(fd, `r_${s.id}_${t.id}`, 2);
      if (!raw) continue;
      const n = Number(raw);
      if (!Number.isInteger(n) || n < 1 || n > 5) return fail('Ratings must be between 1 and 5.');
      data.push({ studentId: s.id, termId: term.id, traitId: t.id, rating: n });
    }
  }

  const ops = [];
  if (studentIds.length && traitIds.length) {
    ops.push(prisma.traitRating.deleteMany({ where: { termId: term.id, studentId: { in: studentIds }, traitId: { in: traitIds } } }));
    if (data.length) ops.push(prisma.traitRating.createMany({ data, skipDuplicates: true }));
  }
  for (const s of students) {
    const hasRem = fd.has('rem_' + s.id), hasDays = fd.has('dp_' + s.id);
    if (!hasRem && !hasDays) continue;
    const upd = {};
    if (hasRem) upd.classTeacherRemark = str(fd, 'rem_' + s.id, 300) || null;
    if (hasDays) {
      const raw = str(fd, 'dp_' + s.id, 4).trim();
      let days = null;
      if (raw !== '') {
        days = Number(raw);
        if (!Number.isInteger(days) || days < 0 || days > 366) return fail('Days present must be a whole number, for example 110.');
        if (term.daysOpen != null && days > term.daysOpen) return fail(`Days present cannot be more than the ${term.daysOpen} days the school is open this term.`);
      }
      upd.daysPresent = days;
    }
    ops.push(prisma.reportRemark.upsert({
      where: { studentId_termId: { studentId: s.id, termId: term.id } },
      create: { studentId: s.id, termId: term.id, ...upd },
      update: upd,
    }));
  }
  if (!ops.length) return fail('This class has no active students yet.');
  await prisma.$transaction(ops);
  await audit(user, 'TRAITS_SAVED', 'class', cls.id, `Traits and remarks saved for ${cls.name}`);
  revalidatePath('/teacher/classes/' + cls.id);
  revalidatePath('/admin/classes/' + cls.id);
  revalidatePath('/student/results');
  return ok('Ratings and remarks saved.');
}

// ------------------------------------------------------------ administrator: trait list
export async function saveTrait(id, fd) {
  const admin = await A();
  const name = str(fd, 'name', 60);
  const sortOrder = parseInt(str(fd, 'sortOrder', 5), 10) || 0;
  if (name.length < 2) return fail('Enter the trait name.');
  if (id === 'new') {
    const kind = str(fd, 'kind', 15);
    if (!['AFFECTIVE', 'PSYCHOMOTOR'].includes(kind)) return fail('Choose the kind of trait.');
    if (await prisma.trait.findUnique({ where: { kind_name: { kind, name } } })) return fail(`"${name}" already exists in this list.`);
    const t = await prisma.trait.create({ data: { kind, name, sortOrder, active: true } });
    await audit(admin, 'TRAIT_CREATED', 'trait', t.id, name);
    revalidatePath('/admin/traits');
    return ok('Trait added.', { reset: true });
  }
  const cur = await prisma.trait.findUnique({ where: { id } });
  if (!cur) return fail('Trait not found.');
  const clash = await prisma.trait.findUnique({ where: { kind_name: { kind: cur.kind, name } } });
  if (clash && clash.id !== id) return fail(`"${name}" already exists in this list.`);
  await prisma.trait.update({ where: { id }, data: { name, sortOrder, active: fd.get('active') === 'on' } });
  await audit(admin, 'TRAIT_UPDATED', 'trait', id, name);
  revalidatePath('/admin/traits');
  return ok('Trait saved.');
}

export async function deleteTrait(id) {
  const admin = await A();
  const t = await prisma.trait.findUnique({ where: { id }, include: { _count: { select: { ratings: true } } } });
  if (!t) return fail('Trait not found.');
  if (t._count.ratings > 0) return fail('This trait already has ratings on record. Untick “Show on result sheets” instead of deleting it, so old result sheets stay correct.');
  await prisma.trait.delete({ where: { id } });
  await audit(admin, 'TRAIT_DELETED', 'trait', id, t.name);
  revalidatePath('/admin/traits');
  return ok('Trait deleted.');
}

// The scale printed beside the traits. One line each: "5 | Excellent degree of observable trait".
export async function saveTraitScale(fd) {
  const admin = await A();
  const text = String(fd.get('scale') || '').trim().slice(0, 1000);
  const parsed = text ? parseScale(text) : null;
  const valid = text.split(/\r?\n/).filter((l) => /^\s*\d\s*\|/.test(l)).length;
  if (text && valid < 2) return fail('Write at least two lines in the form: 5 | Excellent degree of observable trait');
  const value = text ? text : DEFAULT_TRAIT_SCALE;
  await prisma.siteSetting.upsert({ where: { key: 'traitScale' }, update: { value }, create: { key: 'traitScale', value } });
  await audit(admin, 'TRAIT_SCALE_SAVED', 'settings', null, `${parsed ? parsed.length : 5} scale lines`);
  revalidatePath('/', 'layout');
  return ok('Rating scale saved.');
}
