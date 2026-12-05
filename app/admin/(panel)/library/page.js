import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { adminScope, byBranch } from '@/lib/branch';
import MaterialForm from '@/components/MaterialForm';
import MaterialList from '@/components/MaterialList';
import Link from 'next/link';

export const metadata = { title: 'E-Library', robots: { index: false, follow: false } };

export default async function LibraryAdmin({ searchParams }) {
  await requireUser('ADMIN');
  const scope = await adminScope();
  const classId = String(searchParams?.classId || '');
  const subjectId = String(searchParams?.subjectId || '');
  const [classes, materials] = await Promise.all([
    prisma.schoolClass.findMany({
      where: { ...byBranch(scope), active: true },
      orderBy: [{ branch: { sortOrder: 'asc' } }, { sortOrder: 'asc' }],
      include: { branch: true, classSubjects: { include: { subject: true }, orderBy: { subject: { name: 'asc' } } } },
    }),
    prisma.learningMaterial.findMany({
      where: { ...byBranch(scope), ...(classId ? { classId } : {}), ...(subjectId ? { subjectId } : {}) },
      orderBy: { createdAt: 'desc' }, take: 200,
      include: { class: { include: { branch: true } }, subject: true },
    }),
  ]);
  const targets = classes.map((c) => ({
    classId: c.id, label: `${c.branch.name}: ${c.name}`,
    subjects: c.classSubjects.filter((cs) => cs.subject.active).map((cs) => ({ id: cs.subject.id, name: cs.subject.name })),
  }));
  const subjects = [...new Map(classes.flatMap((c) => c.classSubjects.map((cs) => [cs.subject.id, cs.subject]))).values()];

  return (
    <>
      <div className="page-title"><h1>E-Library</h1><p>{scope.branch ? `${scope.branch.name} only. ` : 'All branches. '}Materials are organised as Branch, Class, Subject. Only pupils of that branch and class can open them.</p></div>
      <div className="panel">
        <h2>Upload a material</h2>
        {targets.every((t) => t.subjects.length === 0)
          ? <div className="notice warn">Assign subjects to a class first (Classes, then open a class).</div>
          : <MaterialForm scope="admin" targets={targets} />}
      </div>
      <div className="panel">
        <h2>All materials</h2>
        <form method="get" className="toolbar">
          <label className="field"><span className="lbl">Class</span>
            <select name="classId" defaultValue={classId}><option value="">All classes</option>{classes.map((c) => (<option key={c.id} value={c.id}>{scope.branchId ? c.name : `${c.branch.name}: ${c.name}`}</option>))}</select>
          </label>
          <label className="field"><span className="lbl">Subject</span>
            <select name="subjectId" defaultValue={subjectId}><option value="">All subjects</option>{subjects.map((s) => (<option key={s.id} value={s.id}>{s.name}</option>))}</select>
          </label>
          <button className="btn btn-outline" type="submit">Filter</button>
          <Link href="/admin/library" className="btn btn-ghost">Clear</Link>
        </form>
        <MaterialList scope="admin" materials={materials} targets={targets} />
      </div>
    </>
  );
}
