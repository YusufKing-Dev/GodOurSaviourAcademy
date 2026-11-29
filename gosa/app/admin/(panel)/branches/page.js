import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import ActionForm from '@/components/ActionForm';
import { saveBranch, saveLevel } from '@/lib/actions/admin-people';

export const metadata = { title: 'Branches and levels', robots: { index: false, follow: false } };

export default async function BranchesPage() {
  await requireUser('ADMIN');
  const [branches, levels] = await Promise.all([
    prisma.branch.findMany({ orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }], include: { _count: { select: { students: true, classes: true } } } }),
    prisma.level.findMany({ orderBy: { sortOrder: 'asc' }, include: { _count: { select: { classes: true } } } }),
  ]);
  return (
    <>
      <div className="page-title"><h1>Branches and levels</h1><p>Edit branch details and the academic levels shown on the website.</p></div>

      {branches.map((b) => (
        <div className="panel" key={b.id}>
          <h2>{b.name}</h2>
          <p className="muted small">{b._count.students} students, {b._count.classes} classes. The branch name appears in the branch selector and on the website.</p>
          <ActionForm action={saveBranch.bind(null, b.id)} className="form-grid two">
            <label className="field"><span className="lbl req">Branch name</span><input name="name" required defaultValue={b.name} maxLength={80} /></label>
            <label className="field"><span className="lbl">Phone numbers</span><input name="phones" defaultValue={b.phones || ''} maxLength={200} /></label>
            <label className="field span2"><span className="lbl">Address</span><textarea name="address" rows={2} defaultValue={b.address || ''} maxLength={300} /></label>
            <label className="check span2"><input type="checkbox" name="active" defaultChecked={b.active} /> Branch is active (shown on the website and in forms)</label>
          </ActionForm>
        </div>
      ))}

      <div className="panel">
        <h2>Academic levels</h2>
        <p className="muted small">Levels group classes on the Academics page. The description is shown to visitors. Adult Education labels can be renamed here.</p>
        <div className="stack">
          {levels.map((l) => (
            <ActionForm key={l.id} action={saveLevel.bind(null, l.id)} submit="Save level" submitClass="btn btn-outline btn-small" className="form-grid two">
              <label className="field"><span className="lbl req">Level name</span><input name="name" required defaultValue={l.name} maxLength={60} /></label>
              <label className="field"><span className="lbl">Order</span><input name="sortOrder" type="number" defaultValue={l.sortOrder} /></label>
              <label className="field span2"><span className="lbl">Description for the website</span><textarea name="description" rows={2} defaultValue={l.description || ''} maxLength={1000} /></label>
              <label className="check span2"><input type="checkbox" name="active" defaultChecked={l.active} /> Show on the website ({l._count.classes} classes)</label>
            </ActionForm>
          ))}
        </div>
        <h3 style={{ marginTop: 24 }}>Add a level</h3>
        <ActionForm action={saveLevel.bind(null, 'new')} submit="Add level" className="form-grid two" resetOnSuccess>
          <label className="field"><span className="lbl req">Level name</span><input name="name" required maxLength={60} /></label>
          <label className="field"><span className="lbl">Order</span><input name="sortOrder" type="number" defaultValue={100} /></label>
          <label className="field span2"><span className="lbl">Description</span><textarea name="description" rows={2} maxLength={1000} /></label>
          <input type="hidden" name="active" value="on" />
        </ActionForm>
      </div>
    </>
  );
}
