import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { teacherClasses } from '@/lib/branch';
import MaterialForm from '@/components/MaterialForm';
import MaterialList from '@/components/MaterialList';

export const metadata = { title: 'Learning materials', robots: { index: false, follow: false } };

export default async function TeacherLibrary() {
  const user = await requireUser('TEACHER');
  const classes = await teacherClasses(user);
  const mine = await prisma.teacherSubject.findMany({
    where: { teacherId: user.teacher.id, classId: { in: classes.map((c) => c.id) }, subject: { active: true } },
    include: { subject: true },
  });
  // the upload form only offers the branch + class + subject combinations assigned to this teacher
  const targets = classes
    .map((c) => ({ classId: c.id, label: `${c.branch.name}: ${c.name}`, subjects: mine.filter((m) => m.classId === c.id).map((m) => ({ id: m.subjectId, name: m.subject.name })) }))
    .filter((t) => t.subjects.length > 0);
  const materials = await prisma.learningMaterial.findMany({
    where: { teacherId: user.teacher.id }, orderBy: { createdAt: 'desc' }, take: 200,
    include: { class: { include: { branch: true } }, subject: true },
  });
  return (
    <>
      <div className="page-title"><h1>Learning materials</h1><p>Upload PDF notes for your classes. Pupils in that branch and class can open them as soon as they are published.</p></div>
      <div className="panel">
        <h2>Upload a material</h2>
        {targets.length === 0
          ? <div className="empty"><strong>No subjects assigned to you yet</strong>Ask the administrator to assign your classes and subjects.</div>
          : <MaterialForm scope="teacher" targets={targets} />}
      </div>
      <div className="panel">
        <h2>My uploads</h2>
        <MaterialList scope="teacher" materials={materials} targets={targets} />
      </div>
    </>
  );
}
