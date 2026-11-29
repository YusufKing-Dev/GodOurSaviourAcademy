'use server';

import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { assertTeacherSubject } from '@/lib/branch';
import { audit } from '@/lib/audit';
import { createPdfUpload, libraryPath, verifyPdf, removeObjects, MAX_PDF_MB } from '@/lib/storage';
import { str, ok, fail } from '@/lib/utils';

// Who may use the library: any administrator, or a teacher for the exact
// branch + class + subject the administrator assigned to them.
async function actor(scope) {
  return scope === 'admin' ? { admin: true, user: await requireUser('ADMIN') } : { admin: false, user: await requireUser('TEACHER') };
}

async function target(a, classId, subjectId) {
  if (!classId || !subjectId) return null;
  if (a.admin) {
    const [cls, sub, link] = await Promise.all([
      prisma.schoolClass.findUnique({ where: { id: classId } }),
      prisma.subject.findUnique({ where: { id: subjectId } }),
      prisma.classSubject.findUnique({ where: { classId_subjectId: { classId, subjectId } } }),
    ]);
    return cls && sub && link ? { class: cls, subject: sub } : null;
  }
  return assertTeacherSubject(a.user, classId, subjectId);
}

// Step 1: the browser asks for permission to upload ONE pdf. Nothing is stored yet.
export async function prepareMaterialUpload(scope, classId, subjectId, size) {
  const a = await actor(scope);
  const t = await target(a, classId, subjectId);
  if (!t) return fail('You are not allowed to upload to this branch, class and subject.');
  if (!Number.isFinite(size) || size <= 0) return fail('Choose a PDF file first.');
  if (size > MAX_PDF_MB() * 1024 * 1024) return fail(`The file is too large. The limit is ${MAX_PDF_MB()} MB.`);
  try {
    const path = libraryPath(t.class.branchId, t.class.id, t.subject.id);
    const up = await createPdfUpload(path);
    return ok('Ready.', { path: up.path, token: up.token });
  } catch (e) {
    return fail(e.message);
  }
}

// Step 2: the browser has uploaded. The server re-checks the real file before saving the record.
export async function createMaterial(scope, fd) {
  const a = await actor(scope);
  const classId = str(fd, 'classId', 40), subjectId = str(fd, 'subjectId', 40);
  const title = str(fd, 'title', 150);
  const description = str(fd, 'description', 1000) || null;
  const filePath = str(fd, 'filePath', 300);
  const fileName = str(fd, 'fileName', 200) || 'material.pdf';
  const published = fd.get('published') === 'on';
  const t = await target(a, classId, subjectId);
  if (!t) { await removeObjects(filePath); return fail('You are not allowed to upload to this branch, class and subject.'); }
  if (title.length < 3) { await removeObjects(filePath); return fail('Enter a title for the material.'); }
  // the stored path must be inside this exact class/subject folder
  if (!filePath.startsWith(`library/${t.class.branchId}/${t.class.id}/${t.subject.id}/`)) return fail('Invalid file.');
  const v = await verifyPdf(filePath);
  if (!v.ok) { await removeObjects(filePath); return fail(v.error); }

  const m = await prisma.learningMaterial.create({
    data: {
      branchId: t.class.branchId, classId, subjectId, title, description, filePath, fileName, fileSize: v.size, published,
      teacherId: a.admin ? null : a.user.teacher.id, uploadedBy: a.user.teacher?.displayName || a.user.username,
    },
  });
  await audit(a.user, 'MATERIAL_UPLOADED', 'material', m.id, `${t.class.name} ${t.subject.name}: ${title}`);
  revalidatePath('/teacher/library'); revalidatePath('/admin/library'); revalidatePath('/student/library');
  return ok('Material uploaded.');
}

async function loadOwned(a, id) {
  const m = await prisma.learningMaterial.findUnique({ where: { id }, include: { class: true, subject: true } });
  if (!m) return null;
  if (a.admin) return m;
  // teachers: only their own uploads, and only while still assigned to that class and subject
  if (m.teacherId !== a.user.teacher.id) return null;
  return (await assertTeacherSubject(a.user, m.classId, m.subjectId)) ? m : null;
}

export async function updateMaterial(scope, id, fd) {
  const a = await actor(scope);
  const m = await loadOwned(a, id);
  if (!m) return fail('Material not found.');
  const title = str(fd, 'title', 150);
  if (title.length < 3) return fail('Enter a title for the material.');
  const data = { title, description: str(fd, 'description', 1000) || null, published: fd.get('published') === 'on' };

  // optional replacement PDF (already uploaded by the browser)
  const newPath = str(fd, 'filePath', 300);
  if (newPath) {
    if (!newPath.startsWith(`library/${m.branchId}/${m.classId}/${m.subjectId}/`)) return fail('Invalid file.');
    const v = await verifyPdf(newPath);
    if (!v.ok) { await removeObjects(newPath); return fail(v.error); }
    data.filePath = newPath; data.fileName = str(fd, 'fileName', 200) || m.fileName; data.fileSize = v.size;
  }
  await prisma.learningMaterial.update({ where: { id }, data });
  if (newPath) await removeObjects(m.filePath);
  await audit(a.user, 'MATERIAL_UPDATED', 'material', id, title);
  revalidatePath('/teacher/library'); revalidatePath('/admin/library'); revalidatePath('/student/library');
  return ok('Material saved.');
}

export async function setMaterialPublished(scope, id, published) {
  const a = await actor(scope);
  const m = await loadOwned(a, id);
  if (!m) return fail('Material not found.');
  await prisma.learningMaterial.update({ where: { id }, data: { published: !!published } });
  revalidatePath('/teacher/library'); revalidatePath('/admin/library'); revalidatePath('/student/library');
  return ok(published ? 'Published. Pupils in this class can see it.' : 'Unpublished. Pupils can no longer see it.');
}

export async function deleteMaterial(scope, id) {
  const a = await actor(scope);
  const m = await loadOwned(a, id);
  if (!m) return fail('Material not found.');
  await prisma.learningMaterial.delete({ where: { id } });
  await removeObjects(m.filePath);
  await audit(a.user, 'MATERIAL_DELETED', 'material', id, m.title);
  revalidatePath('/teacher/library'); revalidatePath('/admin/library'); revalidatePath('/student/library');
  return ok('Material deleted.');
}
