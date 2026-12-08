import ActionForm from '@/components/ActionForm';
import PhotoField from '@/components/PhotoField';
import BranchClassSelect from '@/components/BranchClassSelect';
import { toInputDate } from '@/lib/utils';

// branches: [{ id, name, classes: [{ id, name }] }]
export default function StudentForm({ action, student, branches, defaultBranchId = '', submit = 'Save student' }) {
  const s = student || {};
  return (
    <ActionForm action={action} submit={submit} className="form-grid two">
      <label className="field span2"><span className="lbl req">Admission number</span>
        <input name="admissionNo" required defaultValue={s.admissionNo || ''} autoCapitalize="characters" placeholder="GOSA/BA/001" />
        <span className="help">Typed by the school: GOSA/BA/000 for Branch A or GOSA/BB/000 for Branch B. It is the pupil’s login username and must be unique across the whole school.</span>
      </label>
      <BranchClassSelect branches={branches} branchId={s.branchId || defaultBranchId} classId={s.classId || ''} />
      <label className="field"><span className="lbl req">Surname</span><input name="surname" required defaultValue={s.surname || ''} maxLength={60} /></label>
      <label className="field"><span className="lbl req">First name</span><input name="firstName" required defaultValue={s.firstName || ''} maxLength={60} /></label>
      <label className="field"><span className="lbl">Other names</span><input name="otherNames" defaultValue={s.otherNames || ''} maxLength={80} /></label>
      <label className="field"><span className="lbl req">Gender</span>
        <select name="gender" required defaultValue={s.gender || ''}><option value="" disabled>Select</option><option>Male</option><option>Female</option></select>
      </label>
      <label className="field"><span className="lbl">Date of birth</span><input name="dob" type="date" defaultValue={toInputDate(s.dob)} /></label>
      <label className="field"><span className="lbl">Admission date</span><input name="admissionDate" type="date" defaultValue={toInputDate(s.admissionDate)} /></label>
      <label className="field"><span className="lbl">Parent or guardian name</span><input name="guardianName" defaultValue={s.guardianName || ''} maxLength={120} /></label>
      <label className="field"><span className="lbl">Parent or guardian phone</span><input name="guardianPhone" type="tel" inputMode="tel" defaultValue={s.guardianPhone || ''} maxLength={25} /></label>
      <label className="field span2"><span className="lbl">Parent or guardian email (if available)</span><input name="guardianEmail" type="email" defaultValue={s.guardianEmail || ''} maxLength={120} /></label>
      <label className="field span2"><span className="lbl">Home address</span><input name="address" defaultValue={s.address || ''} maxLength={300} /></label>
      <div className="span2">
        <PhotoField kind="students" defaultPath={s.photoPath || ''} currentSrc={s.id ? `/api/photo/student/${s.id}` : ''} />
      </div>
      {!student && (
        <label className="field span2"><span className="lbl">First password (optional)</span>
          <input name="password" maxLength={60} placeholder="Leave empty to use the surname" />
          <span className="help">By default the pupil’s password is their surname. Capital letters do not matter when logging in.</span>
        </label>
      )}
      <label className="check span2"><input type="checkbox" name="portalEnabled" defaultChecked={student ? s.portalEnabled : true} /> Portal access ON (the pupil can log in and see published results)</label>
    </ActionForm>
  );
}