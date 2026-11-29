import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { adminScope, byBranch } from '@/lib/branch';
import ActionForm from '@/components/ActionForm';
import ActionButton from '@/components/ActionButton';
import { createSubject, renameSubject, deleteSubject, setSubjectActive } from '@/lib/actions/admin-academic';

export const metadata = { title: 'Subjects', robots: { index: false, follow: false } };

export default async function Subjects() {
  await requireUser('ADMIN');
  const scope = await adminScope();
  const subjects = await prisma.subject.findMany({
    where: byBranch(scope), orderBy: [{ branch: { sortOrder: 'asc' } }, { name: 'asc' }],
    include: { branch: true, _count: { select: { classSubjects: true } } },
  });
  return (
    <>
      <div className="page-title"><h1>Subjects</h1><p>{scope.branch ? `${scope.branch.name} only.` : 'All branches.'} Each branch has its own subject list. Add subjects here, then switch them on for each class.</p></div>
      <div className="panel"><h2>Add a subject</h2>
        <ActionForm action={createSubject} submit="Add subject" className="toolbar" resetOnSuccess>
          <label className="field"><span className="lbl req">Branch</span>
            <select name="branchId" required defaultValue={scope.branchId || ''}><option value="" disabled>Select a branch</option>{scope.branches.map((b) => (<option key={b.id} value={b.id}>{b.name}</option>))}</select>
          </label>
          <label className="field"><span className="lbl req">Subject name</span><input name="name" required maxLength={80} /></label>
        </ActionForm>
      </div>
      <div className="panel"><h2>{subjects.length} subject{subjects.length === 1 ? '' : 's'}</h2>
        {subjects.length === 0 ? <div className="empty"><strong>No subjects yet</strong>Add the subjects your school teaches. None are added for you.</div> : (
          <div className="table-wrap"><table className="rtable">
            <thead><tr><th>Subject</th><th>Branch</th><th>Used in</th><th>Rename</th><th></th></tr></thead>
            <tbody>{subjects.map((s) => (
              <tr key={s.id}>
                <td data-label="Subject"><strong>{s.name}</strong>{!s.active && <span className="pill grey" style={{ marginLeft: 8 }}>Inactive</span>}</td>
                <td data-label="Branch">{s.branch.name}</td>
                <td data-label="Used in">{s._count.classSubjects} class{s._count.classSubjects === 1 ? '' : 'es'}</td>
                <td data-label="Rename" className="wide"><ActionForm action={renameSubject.bind(null, s.id)} submit="Rename" submitClass="btn btn-small btn-outline" className="row"><input name="name" defaultValue={s.name} maxLength={80} aria-label={`New name for ${s.name}`} /></ActionForm></td>
                <td className="row">
                  <ActionButton action={setSubjectActive.bind(null, s.id, !s.active)}>{s.active ? 'Deactivate' : 'Activate'}</ActionButton>
                  <ActionButton action={deleteSubject.bind(null, s.id)} className="btn btn-small btn-danger" confirm={`Delete ${s.name}?`}>Delete</ActionButton>
                </td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
    </>
  );
}
