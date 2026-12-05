import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import StudentForm from '@/components/StudentForm';
import ActionForm from '@/components/ActionForm';
import ActionButton from '@/components/ActionButton';
import PortalToggle from '@/components/PortalToggle';
import PaymentForm from '@/components/PaymentForm';
import BalanceTable from '@/components/BalanceTable';
import CancelPayment from '@/components/CancelPayment';
import { balanceFor, naira } from '@/lib/payments';
import ReportPdfButton from '@/components/ReportPdfButton';
import { buildReports, studentTerms } from '@/lib/reportData';
import { updateStudent, setPortalAccess, resetStudentPassword, setStudentActive, deleteStudent } from '@/lib/actions/admin-people';
import { studentName, fmtDate, fmtDateTime, ATTENDANCE_LABEL } from '@/lib/utils';

export const metadata = { title: 'Student', robots: { index: false, follow: false } };

export default async function StudentPage({ params, searchParams }) {
  await requireUser('ADMIN');
  const st = await prisma.student.findUnique({
    where: { id: params.id },
    include: { class: true, branch: true, user: true, _count: { select: { results: true, attendance: true } } },
  });
  if (!st) notFound();
  const [bal, pays] = await Promise.all([
    balanceFor({ id: st.id, classId: st.classId }),
    prisma.payment.findMany({ where: { studentId: st.id }, orderBy: { createdAt: 'desc' }, take: 50 }),
  ]);
  const [branches, att, results] = await Promise.all([
    prisma.branch.findMany({
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      include: { classes: { orderBy: { sortOrder: 'asc' }, select: { id: true, name: true, active: true } } },
    }),
    prisma.attendance.groupBy({ by: ['status'], where: { studentId: st.id }, _count: { _all: true } }),
    prisma.result.findMany({
      where: { studentId: st.id },
      include: { submission: { include: { subject: true, term: { include: { session: true } } } } },
      orderBy: { submission: { createdAt: 'desc' } }, take: 30,
    }),
  ]);
  const name = studentName(st);
  const termList = await studentTerms(st.id);
  const sheets = [];
  for (const t of termList) {
    const rep = (await buildReports({ studentIds: [st.id], termId: t.termId })).get(st.id);
    if (rep) sheets.push({ key: t.termId, report: rep });
  }
  const ac = (k) => att.find((a) => a.status === k)?._count._all || 0;

  return (
    <>
      <div className="page-title"><h1>{name}</h1><p><Link href="/admin/students">All students</Link></p></div>

      {searchParams?.created === '1' && (
        <div className="creds" role="status">
          <strong>Student registered.</strong> Give these login details to the pupil or parent:<br />
          Username (admission number): <code>{st.admissionNo}</code><br />
          Password: <code>{st.surname}</code> (or the first password you set).
        </div>
      )}

      <div className="panel">
        <div className="profile-head">
          {st.photoPath ? <img src={`/api/photo/student/${st.id}`} alt={`Photo of ${name}`} className="avatar" /> : <div className="avatar ph" aria-hidden="true">{st.firstName[0]}{st.surname[0]}</div>}
          <div>
            <div className="row"><span className="pill blue">{st.class.name}</span><span className="pill grey">{st.branch.name}</span>{!st.user.active && <span className="pill red">Deactivated</span>}</div>
            <p className="muted small" style={{ margin: '8px 0 0' }}>Admission number {st.admissionNo}. Last login: {st.user.lastLoginAt ? fmtDateTime(st.user.lastLoginAt) : 'never'}.</p>
          </div>
        </div>
        <dl className="dl" style={{ marginTop: 18 }}>
          <div><dt>Gender</dt><dd>{st.gender}</dd></div>
          <div><dt>Date of birth</dt><dd>{st.dob ? fmtDate(st.dob) : '-'}</dd></div>
          <div><dt>Admission date</dt><dd>{st.admissionDate ? fmtDate(st.admissionDate) : '-'}</dd></div>
          <div><dt>Parent or guardian</dt><dd>{st.guardianName || '-'}{st.guardianPhone ? `, ${st.guardianPhone}` : ''}</dd></div>
          <div><dt>Portal access</dt><dd><PortalToggle action={setPortalAccess.bind(null, st.id)} enabled={st.portalEnabled} name={name} /></dd></div>
        </dl>
      </div>

      <div className="panel">
        <h2>Attendance summary</h2>
        {st._count.attendance === 0 ? <p className="muted">No attendance recorded yet.</p> : (
          <div className="row">
            <span className="pill green">{ATTENDANCE_LABEL.PRESENT} {ac('PRESENT')}</span>
            <span className="pill red">{ATTENDANCE_LABEL.ABSENT} {ac('ABSENT')}</span>
            <span className="pill yellow">{ATTENDANCE_LABEL.LATE} {ac('LATE')}</span>
            <Link className="btn btn-outline btn-small" href={`/admin/attendance?studentId=${st.id}`}>Full history</Link>
          </div>
        )}
      </div>

      {sheets.length > 0 && (
        <div className="panel">
          <h2>Report sheets</h2>
          <p className="muted small">Approved results only. Each button downloads a PDF report sheet for that term.</p>
          <div className="row">
            {sheets.map((s) => (
              <ReportPdfButton key={s.key} data={s.report} label={`${s.report.session}, ${s.report.term}`} className="btn btn-outline btn-small" />
            ))}
          </div>
        </div>
      )}

      <div className="panel">
        <h2>Academic results</h2>
        {results.length === 0 ? <p className="muted">No results recorded yet.</p> : (
          <div className="table-wrap"><table className="rtable">
            <thead><tr><th>Session</th><th>Term</th><th>Subject</th><th>Total</th><th>Grade</th><th>Status</th></tr></thead>
            <tbody>{results.map((r) => (
              <tr key={r.id}>
                <td data-label="Session">{r.submission.term.session.name}</td>
                <td data-label="Term">{r.submission.term.number}</td>
                <td data-label="Subject">{r.submission.subject.name}</td>
                <td data-label="Total">{r.total ?? '-'}</td>
                <td data-label="Grade">{r.grade ?? '-'}</td>
                <td data-label="Status">{r.submission.published ? 'Published' : r.submission.status.toLowerCase()}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </div>

      <div className="panel">
        <h2>Fees and payments</h2>
        <BalanceTable b={bal} />
        {bal && bal.hasFees && bal.total > 0 && <div style={{ marginTop: 16 }}><h3>Record a payment</h3><PaymentForm studentId={st.id} /></div>}
        {pays.length > 0 && (
          <div className="table-wrap" style={{ marginTop: 16 }}><table className="rtable">
            <thead><tr><th>Receipt</th><th>Date</th><th>Amount</th><th>Method</th><th>Status</th><th></th></tr></thead>
            <tbody>{pays.map((p) => (
              <tr key={p.id}>
                <td data-label="Receipt"><Link href={`/admin/payments/${p.id}`}>{p.receiptNo}</Link></td>
                <td data-label="Date">{fmtDate(p.paidAt)}</td><td data-label="Amount">{naira(p.amount)}</td><td data-label="Method">{p.method}</td>
                <td data-label="Status">{p.status === 'ACTIVE' ? <span className="pill green">Active</span> : <span className="pill red">Cancelled</span>}</td>
                <td>{p.status === 'ACTIVE' && <CancelPayment id={p.id} />}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </div>

      <div className="panel">
        <h2>Login and account</h2>
        <ActionForm action={resetStudentPassword.bind(null, st.id)} submit="Reset password" submitClass="btn btn-outline btn-small" className="toolbar" confirm="Reset this student's password?">
          <label className="field"><span className="lbl">New password</span><input name="password" placeholder={`Leave empty to use the surname (${st.surname})`} maxLength={60} /></label>
        </ActionForm>
        <div className="row">
          {st.user.active
            ? <ActionButton action={setStudentActive.bind(null, st.id, false)} confirm={`Deactivate ${name}? They will not be able to log in.`}>Deactivate student</ActionButton>
            : <ActionButton action={setStudentActive.bind(null, st.id, true)}>Reactivate student</ActionButton>}
          <ActionButton action={deleteStudent.bind(null, st.id)} className="btn btn-small btn-danger" confirm={`Delete ${name} permanently? This cannot be undone.`}>Delete student</ActionButton>
        </div>
        {(st._count.results > 0 || st._count.attendance > 0) && <p className="muted small" style={{ marginTop: 10 }}>This student has results or attendance on record, so they can be deactivated but not deleted.</p>}
      </div>

      <div className="panel">
        <h2>Edit details</h2>
        <p className="muted small">Changing the branch or class transfers the pupil. Earlier attendance and results stay in the branch where they were recorded.</p>
        <StudentForm action={updateStudent.bind(null, st.id)} student={st} branches={branches} />
      </div>
    </>
  );
}