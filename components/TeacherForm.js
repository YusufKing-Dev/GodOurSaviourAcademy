import ActionForm from '@/components/ActionForm';
import PhotoField from '@/components/PhotoField';

export default function TeacherForm({ action, teacher, branches, submit = 'Save teacher' }) {
  const t = teacher;
  const mine = new Set((t?.branches || []).map((b) => b.branchId));
  return (
    <ActionForm action={action} submit={submit} className="form-grid two">
      <label className="field"><span className="lbl req">Full name</span><input name="fullName" required defaultValue={t?.fullName || ''} maxLength={100} /></label>
      <label className="field"><span className="lbl">Display name</span><input name="displayName" defaultValue={t?.displayName || ''} maxLength={100} placeholder="Shown on dashboards, e.g. Mrs. Bello" /></label>
      <label className="field"><span className="lbl req">Login name</span>
        <input name="username" required defaultValue={t?.user?.username || ''} maxLength={60} autoCapitalize="none" placeholder="Mrs. Bello" />
        <span className="help">The teacher types this to log in. It must be unique. If two teachers share a name, add a number, for example “Mrs. Bello 2”.</span>
      </label>
      {!t && (
        <label className="field"><span className="lbl req">Password</span><input name="password" required minLength={6} maxLength={60} /><span className="help">At least 6 characters. The teacher is asked to choose a new one at first login.</span></label>
      )}
      <label className="field"><span className="lbl">Phone</span><input name="phone" type="tel" defaultValue={t?.phone || ''} inputMode="tel" /></label>
      <label className="field"><span className="lbl">Email</span><input name="email" type="email" defaultValue={t?.email || ''} /></label>
      <div className="field span2">
        <span className="lbl req">Section</span>
        <div className="checks">
          <label className="check"><input type="radio" name="section" value="PRIMARY" defaultChecked={(t?.section || 'PRIMARY') === 'PRIMARY'} /> Primary (Creche, KG, Nursery, Primary, Adult Education), classes are assigned one by one</label>
          <label className="check"><input type="radio" name="section" value="SECONDARY" defaultChecked={t?.section === 'SECONDARY'} /> Secondary (JSS 1 to SS 3), automatically works in every Secondary class</label>
        </div>
        <span className="help">A Secondary teacher needs no class assignment: every Secondary class of the branches ticked below is open to them, with all its subjects.</span>
      </div>
      <div className="field span2">
        <span className="lbl req">Branches this teacher may work in</span>
        <div className="checks">
          {branches.map((b) => (
            <label key={b.id} className="check"><input type="checkbox" name="branchIds" value={b.id} defaultChecked={t ? mine.has(b.id) : branches.length === 1} /> {b.name}</label>
          ))}
        </div>
        <span className="help">Tick more than one branch only if this teacher really teaches in both. One account is enough.</span>
      </div>
      <div className="span2"><PhotoField kind="teachers" label="Photograph (optional)" defaultPath={t?.photoPath || ''} currentSrc={t?.id ? `/api/photo/teacher/${t.id}` : ''} /></div>
      {t && <label className="check span2"><input type="checkbox" name="active" defaultChecked={t.user.active} /> Account active (untick to deactivate)</label>}
    </ActionForm>
  );
}