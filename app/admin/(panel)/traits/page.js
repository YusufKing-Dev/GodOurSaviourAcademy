import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { getSettings } from '@/lib/settings';
import ActionForm from '@/components/ActionForm';
import ActionButton from '@/components/ActionButton';
import { saveTrait, deleteTrait, saveTraitScale } from '@/lib/actions/traits';
import { TRAIT_KINDS } from '@/lib/traits';

export const metadata = { title: 'Report traits', robots: { index: false, follow: false } };

export default async function TraitsAdmin() {
  await requireUser('ADMIN');
  const [traits, s] = await Promise.all([
    prisma.trait.findMany({ orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }], include: { _count: { select: { ratings: true } } } }),
    getSettings(),
  ]);
  return (
    <>
      <div className="page-title"><h1>Report traits</h1><p>The affective and psychomotor traits printed on every result sheet. Class teachers rate each pupil from 5 to 1 each term. The same list is used by both branches.</p></div>

      {Object.entries(TRAIT_KINDS).map(([kind, title]) => (
        <div className="panel" key={kind}>
          <h2>{title}</h2>
          <div className="stack">
            {traits.filter((t) => t.kind === kind).map((t) => (
              <div key={t.id} className="card">
                <ActionForm action={saveTrait.bind(null, t.id)} submit="Save" submitClass="btn btn-outline btn-small" className="toolbar">
                  <label className="field"><span className="lbl">Name</span><input name="name" required defaultValue={t.name} maxLength={60} /></label>
                  <label className="field"><span className="lbl">Order</span><input name="sortOrder" type="number" defaultValue={t.sortOrder} style={{ width: 90 }} /></label>
                  <label className="check"><input type="checkbox" name="active" defaultChecked={t.active} /> Show on result sheets</label>
                </ActionForm>
                <div className="row" style={{ marginTop: 8 }}>
                  <span className="muted small">{t._count.ratings} rating{t._count.ratings === 1 ? '' : 's'} on record</span>
                  <ActionButton action={deleteTrait.bind(null, t.id)} className="btn btn-small btn-danger" confirm={`Delete “${t.name}”?`}>Delete</ActionButton>
                </div>
              </div>
            ))}
            {traits.filter((t) => t.kind === kind).length === 0 && <p className="muted">None yet.</p>}
          </div>
          <h3 style={{ marginTop: 20 }}>Add a trait</h3>
          <ActionForm action={saveTrait.bind(null, 'new')} submit="Add trait" className="toolbar" resetOnSuccess>
            <input type="hidden" name="kind" value={kind} />
            <label className="field"><span className="lbl req">Name</span><input name="name" required maxLength={60} /></label>
            <label className="field"><span className="lbl">Order</span><input name="sortOrder" type="number" defaultValue={100} style={{ width: 90 }} /></label>
          </ActionForm>
        </div>
      ))}

      <div className="panel">
        <h2>Rating scale</h2>
        <p className="muted small">Printed beside the traits on every result sheet. One line each, written as: <code>5 | Excellent degree of observable trait</code></p>
        <ActionForm action={saveTraitScale} submit="Save scale" className="stack">
          <label className="field"><span className="lbl">Scale</span><textarea name="scale" rows={6} defaultValue={s.traitScale} /></label>
        </ActionForm>
      </div>
    </>
  );
}
