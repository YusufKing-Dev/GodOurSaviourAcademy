import { requireUser } from '@/lib/auth';
import { studentName, fmtDate } from '@/lib/utils';

export const metadata = { title: 'My Profile', robots: { index: false, follow: false } };

export default async function StudentProfile() {
  const user = await requireUser('STUDENT');
  const st = user.student;
  const name = studentName(st);
  return (
    <>
      <div className="page-title"><h1>My profile</h1><p>Your details are kept by the school office. Ask the office if something needs to be corrected.</p></div>
      <div className="panel">
        <div className="profile-head">
          {st.photoPath ? <img src={`/api/photo/student/${st.id}`} alt={`Photo of ${name}`} className="avatar" /> : <div className="avatar ph" aria-hidden="true">{st.firstName[0]}{st.surname[0]}</div>}
          <div><h2 style={{ margin: 0 }}>{name}</h2><p className="muted" style={{ margin: '4px 0 0' }}>{st.admissionNo}</p></div>
        </div>
        <dl className="dl" style={{ marginTop: 18 }}>
          <div><dt>Branch</dt><dd>{st.branch.name}</dd></div>
          <div><dt>Class</dt><dd>{st.class.name}</dd></div>
          <div><dt>Gender</dt><dd>{st.gender}</dd></div>
          <div><dt>Date of birth</dt><dd>{st.dob ? fmtDate(st.dob) : '-'}</dd></div>
          <div><dt>Admission date</dt><dd>{st.admissionDate ? fmtDate(st.admissionDate) : '-'}</dd></div>
          <div><dt>Parent or guardian</dt><dd>{st.guardianName || '-'}</dd></div>
        </dl>
      </div>
    </>
  );
}
