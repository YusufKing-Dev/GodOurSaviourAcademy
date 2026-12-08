import Link from 'next/link';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { adminScope, byBranch, isSecondaryClass } from '@/lib/branch';
import ActionForm from '@/components/ActionForm';
import { saveClass } from '@/lib/actions/admin-people';

export const metadata = { title: 'Classes', robots: { index: false, follow: false } };

export default async function Classes() {
  await requireUser('ADMIN');
  const scope = await adminScope();
  const [branches, levels, classes, secTeachers] = await Promise.all([
    prisma.branch.findMany({ where: scope.branchId ? { id: scope.branchId } : {}, orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }] }),
    prisma.level.findMany({ orderBy: { sortOrder: 'asc' } }),
    prisma.schoolClass.findMany({
      where: byBranch(scope), orderBy: { sortOrder: 'asc' },
      include: { level: true, assignments: { include: { teacher: true } }, _count: { select: { students: true, classSubjects: true } } },
    }),
    prisma.teacher.findMany({ where: { section: 'SECONDARY', user: { active: true } }, select: { branches: { select: { branchId: true } } } }),
  ]);
  const secCount = (branchId) => secTeachers.filter((t) => t.branches.some((x) => x.branchId === branchId)).length;
  return (
    <>
      <div className="page-title"><h1>Classes</h1><p>{scope.branch ? `${scope.branch.name} only.` : 'All branches.'} Each branch keeps its own classes. There are no class arms.</p></div>
      {branches.map((b) => (
        <div className="panel" key={b.id}>
          <h2>{b.name}</h2>
          {levels.map((lv) => {
            const list = classes.filter((c) => c.branchId === b.id && c.levelId === lv.id);
            if (!list.length) return null;
            return (
              <div key={lv.id} style={{ marginBottom: 18 }}>
                <h3>{lv.name}</h3>
                <div className="table-wrap"><table className="rtable">
                  <thead><tr><th>Class</th><th>Teachers</th><th>Students</th><th>Subjects</th><th>Status</th><th></th></tr></thead>
                  <tbody>{list.map((c) => (
                    <tr key={c.id}>
                      <td data-label="Class"><strong>{c.name}</strong></td>
                      <td data-label="Teachers">{isSecondaryClass(c)
                        ? <span>All Secondary teachers ({secCount(c.branchId)})</span>
                        : (() => { const list = c.assignments.filter((a) => a.teacher.section === 'PRIMARY'); return list.length ? list.map((a) => a.teacher.displayName).join(', ') : <span className="muted">Unassigned</span>; })()}</td>
                      <td data-label="Students">{c._count.students}</td>
                      <td data-label="Subjects">{c._count.classSubjects}</td>
                      <td data-label="Status">{c.active ? <span className="pill green">Active</span> : <span className="pill grey">Inactive</span>}</td>
                      <td><Link className="btn btn-small btn-outline" href={`/admin/classes/${c.id}`}>Manage</Link></td>
                    </tr>
                  ))}</tbody>
                </table></div>
              </div>
            );
          })}
          {classes.filter((c) => c.branchId === b.id).length === 0 && <div className="empty"><strong>No classes in this branch yet</strong></div>}
        </div>
      ))}
      <div className="panel">
        <h2>Add a class</h2>
        <ActionForm action={saveClass.bind(null, 'new')} submit="Add class" className="form-grid two">
          <label className="field"><span className="lbl req">Branch</span>
            <select name="branchId" required defaultValue={scope.branchId || ''}><option value="" disabled>Select a branch</option>{scope.branches.map((b) => (<option key={b.id} value={b.id}>{b.name}</option>))}</select>
          </label>
          <label className="field"><span className="lbl req">Level</span>
            <select name="levelId" required defaultValue=""><option value="" disabled>Select a level</option>{levels.map((l) => (<option key={l.id} value={l.id}>{l.name}</option>))}</select>
          </label>
          <label className="field"><span className="lbl req">Class name</span><input name="name" required maxLength={40} placeholder="e.g. Primary 6" /></label>
          <label className="field"><span className="lbl">Order in lists</span><input name="sortOrder" type="number" defaultValue={100} /><span className="help">Smaller numbers come first.</span></label>
        </ActionForm>
      </div>
    </>
  );
}