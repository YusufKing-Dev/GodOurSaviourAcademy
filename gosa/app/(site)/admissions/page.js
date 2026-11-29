import { prisma } from '@/lib/db';
import { getSettings } from '@/lib/settings';
import { lines } from '@/lib/utils';
import ActionForm from '@/components/ActionForm';
import HoneyFields from '@/components/HoneyFields';
import AdmissionFields from '@/components/AdmissionFields';
import { submitApplication } from '@/lib/actions/public';

export const metadata = {
  title: 'Admissions',
  description: 'Admission information and enquiry form for God Our Saviour Academy.',
  alternates: { canonical: '/admissions' },
};

export default async function Admissions() {
  const s = await getSettings();
  const branches = await prisma.branch.findMany({
    where: { active: true },
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    include: {
      classes: { where: { active: true }, orderBy: { sortOrder: 'asc' }, include: { level: true } },
    },
  }).catch(() => []);

  // shape: branch -> levels -> class names
  const data = branches.map((b) => {
    const levels = [];
    for (const c of b.classes) {
      let lv = levels.find((l) => l.name === c.level.name);
      if (!lv) { lv = { name: c.level.name, order: c.level.sortOrder, classes: [] }; levels.push(lv); }
      lv.classes.push(c.name);
    }
    levels.sort((a, b2) => a.order - b2.order);
    return { id: b.id, name: b.name, address: b.address, levels };
  });
  const reqs = lines(s.admissionRequirements);

  return (
    <>
      <div className="page-head">
        <div className="container">
          <h1>Admissions</h1>
          <p className="lead">{s.admissionInfo}</p>
        </div>
      </div>
      <section className="section">
        <div className="container split" style={{ alignItems: 'start' }}>
          <div>
            <h2>Admission requirements</h2>
            <ul className="tick-list">{reqs.map((r) => (<li key={r}>{r}</li>))}</ul>
          </div>
          <div>
            <h2>Admission enquiry form</h2>
            <p className="muted">Fields marked with * are required.</p>
            <ActionForm action={submitApplication} submit="Submit enquiry" replaceOnSuccess className="form-grid two">
              <HoneyFields />
              <label className="field span2"><span className="lbl req">Student’s full name</span><input name="applicantName" required minLength={3} maxLength={120} autoComplete="off" /></label>
              <label className="field"><span className="lbl req">Date of birth</span><input name="dob" type="date" required /></label>
              <label className="field"><span className="lbl req">Gender</span>
                <select name="gender" required defaultValue=""><option value="" disabled>Select</option><option>Male</option><option>Female</option></select>
              </label>
              <AdmissionFields branches={data} />
              <label className="field span2"><span className="lbl req">Parent or guardian’s full name</span><input name="guardianName" required minLength={3} maxLength={120} autoComplete="name" /></label>
              <label className="field"><span className="lbl req">Parent or guardian’s phone number</span><input name="guardianPhone" type="tel" required inputMode="tel" autoComplete="tel" /></label>
              <label className="field"><span className="lbl">Parent or guardian’s email (optional)</span><input name="guardianEmail" type="email" autoComplete="email" /></label>
              <label className="field span2"><span className="lbl req">Residential address</span><textarea name="address" required minLength={5} maxLength={300} rows={3} autoComplete="street-address" /></label>
              <label className="field span2"><span className="lbl">Previous school (optional)</span><input name="previousSchool" maxLength={150} /></label>
              <label className="field span2"><span className="lbl">Additional information (optional)</span><textarea name="notes" rows={3} maxLength={1000} /></label>
            </ActionForm>
          </div>
        </div>
      </section>
    </>
  );
}
