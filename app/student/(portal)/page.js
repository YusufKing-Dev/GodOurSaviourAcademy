import Link from 'next/link';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { getCurrent } from '@/lib/academic';
import { studentName, fmtDate, ATTENDANCE_LABEL } from '@/lib/utils';
import { balanceFor, naira } from '@/lib/payments';

export const metadata = { title: 'Student Dashboard', robots: { index: false, follow: false } };

export default async function StudentHome() {
  const user = await requireUser('STUDENT');
  const st = user.student; // always the logged-in pupil, never taken from the address
  const { session, term, termName } = await getCurrent();
  const bal = await balanceFor({ id: st.id, classId: st.classId });
  const [news, available, att, materials] = await Promise.all([
    // announcements for everyone, or for this pupil's own branch
    prisma.announcement.findMany({
      where: { published: true, publishedAt: { lte: new Date() }, OR: [{ branchId: null }, { branchId: st.branchId }] },
      orderBy: { publishedAt: 'desc' }, take: 5,
    }),
    term ? prisma.result.count({ where: { studentId: st.id, total: { not: null }, submission: { termId: term.id, published: true, status: 'APPROVED' } } }) : 0,
    term ? prisma.attendance.groupBy({ by: ['status'], where: { studentId: st.id, termId: term.id }, _count: { _all: true } }) : [],
    prisma.learningMaterial.findMany({
      where: { branchId: st.branchId, classId: st.classId, published: true },
      orderBy: { createdAt: 'desc' }, take: 4, include: { subject: true },
    }),
  ]);
  const name = studentName(st);
  const ac = (k) => att.find((a) => a.status === k)?._count._all || 0;

  return (
    <>
      <div className="panel">
        <div className="profile-head">
          {st.photoPath ? <img src={`/api/photo/student/${st.id}`} alt={`Photo of ${name}`} className="avatar" /> : <div className="avatar ph" aria-hidden="true">{st.firstName[0]}{st.surname[0]}</div>}
          <div>
            <h1 style={{ fontSize: '1.5rem', marginBottom: 4 }}>Welcome, {st.firstName}</h1>
            <p className="muted" style={{ margin: 0 }}>{name}</p>
          </div>
        </div>
        <dl className="dl" style={{ marginTop: 18 }}>
          <div><dt>Admission number</dt><dd>{st.admissionNo}</dd></div>
          <div><dt>Branch</dt><dd>{st.branch.name}</dd></div>
          <div><dt>Class</dt><dd>{st.class.name}</dd></div>
          <div><dt>Academic session</dt><dd>{session ? session.name : 'Not set yet'}</dd></div>
          <div><dt>Current term</dt><dd>{termName || 'Not set yet'}</dd></div>
        </dl>
      </div>

      <div className="panel">
        <h2>School fees</h2>
        {!bal || !bal.hasFees ? (
          <p className="muted">No school fee has been set for your class yet.</p>
        ) : bal.total <= 0 ? (
          <div className="notice ok" role="status" style={{ margin: 0 }}><strong>No outstanding payments</strong></div>
        ) : (
          <>
            <div className="notice warn" role="status" style={{ margin: 0 }}>Outstanding payment: <strong>{naira(bal.total)}</strong>{bal.arrears > 0 ? ` (includes ${naira(bal.arrears)} from earlier terms)` : ''}</div>
            <ul className="activity-feed" style={{ marginTop: 10 }}>
              {bal.rows.filter((r) => r.balance > 0).map((r) => (<li key={r.termId}>{r.label}: <strong>{naira(r.balance)}</strong> <span className="muted small">(paid {naira(r.paid)} of {naira(r.fee)})</span></li>))}
            </ul>
          </>
        )}
        <p style={{ marginTop: 14 }}><Link href="/student/payments" className="btn btn-outline btn-small">Fees and receipts</Link></p>
      </div>

      <div className="grid g2">
        <div className="panel">
          <h2>Attendance this term</h2>
          {att.length === 0 ? <p className="muted">No attendance has been recorded for this term yet.</p> : (
            <div className="row"><span className="pill green">{ATTENDANCE_LABEL.PRESENT} {ac('PRESENT')}</span><span className="pill red">{ATTENDANCE_LABEL.ABSENT} {ac('ABSENT')}</span><span className="pill yellow">{ATTENDANCE_LABEL.LATE} {ac('LATE')}</span></div>
          )}
          <p style={{ marginTop: 14 }}><Link href="/student/attendance" className="btn btn-outline btn-small">View attendance</Link></p>
        </div>
        <div className="panel">
          <h2>My results</h2>
          <p>{available > 0 ? `${available} subject result${available > 1 ? 's are' : ' is'} available for ${session?.name}, ${termName}.` : 'Results appear here after the school approves and publishes them.'}</p>
          <Link href="/student/results" className="btn btn-primary btn-small">Check my results</Link>
        </div>
      </div>

      <div className="panel">
        <div className="panel-head"><h2>Latest learning materials</h2><Link href="/student/library" className="btn btn-outline btn-small">Open E-Library</Link></div>
        {materials.length === 0 ? <p className="muted">No materials have been published for your class yet.</p> : (
          <ul className="activity-feed">{materials.map((m) => (<li key={m.id}><strong>{m.title}</strong> · {m.subject.name}<span className="muted small"> {fmtDate(m.createdAt)}</span></li>))}</ul>
        )}
      </div>

      <div className="panel">
        <h2>Announcements</h2>
        {news.length === 0 ? (
          <div className="empty"><strong>Nothing new</strong>School announcements will show here.</div>
        ) : (
          <ul className="history">
            {news.map((a) => (
              <li key={a.id}><strong>{a.title}</strong><br /><span className="muted small">{fmtDate(a.publishedAt)}</span><br />{a.content.length > 220 ? a.content.slice(0, 220).trim() + '…' : a.content}</li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
