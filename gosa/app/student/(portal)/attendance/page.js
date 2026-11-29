import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { getCurrent } from '@/lib/academic';
import { parseDay } from '@/lib/dates';
import { fmtDate, ATTENDANCE_LABEL, TERM_NAMES } from '@/lib/utils';
import Link from 'next/link';

export const metadata = { title: 'My Attendance', robots: { index: false, follow: false } };
const PILL = { PRESENT: 'green', ABSENT: 'red', LATE: 'yellow' };

export default async function StudentAttendance({ searchParams }) {
  const user = await requireUser('STUDENT');
  const st = user.student; // read-only, and only this pupil's own records
  const { term: curTerm } = await getCurrent();
  const termId = searchParams?.termId === undefined ? curTerm?.id || '' : String(searchParams.termId);
  const from = parseDay(searchParams?.from), to = parseDay(searchParams?.to);

  const terms = await prisma.term.findMany({ include: { session: true }, orderBy: [{ session: { name: 'desc' } }, { number: 'asc' }] });
  const where = { studentId: st.id, ...(termId ? { termId } : {}), ...(from || to ? { date: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } } : {}) };
  const [summary, records] = await Promise.all([
    prisma.attendance.groupBy({ by: ['status'], where, _count: { _all: true } }),
    prisma.attendance.findMany({ where, orderBy: { date: 'desc' }, take: 300, include: { class: true, term: { include: { session: true } } } }),
  ]);
  const c = (k) => summary.find((s) => s.status === k)?._count._all || 0;
  const total = c('PRESENT') + c('ABSENT') + c('LATE');

  return (
    <>
      <div className="page-title"><h1>My attendance</h1><p>Your attendance record. You can view it but not change it.</p></div>
      <div className="panel">
        <form method="get" className="toolbar">
          <label className="field"><span className="lbl">Session and term</span>
            <select name="termId" defaultValue={termId}><option value="">All terms</option>{terms.map((t) => (<option key={t.id} value={t.id}>{t.session.name}, {TERM_NAMES[t.number]}{t.id === curTerm?.id ? ' (current)' : ''}</option>))}</select>
          </label>
          <label className="field"><span className="lbl">From</span><input type="date" name="from" defaultValue={searchParams?.from || ''} /></label>
          <label className="field"><span className="lbl">To</span><input type="date" name="to" defaultValue={searchParams?.to || ''} /></label>
          <button className="btn btn-outline" type="submit">Show</button>
          <Link href="/student/attendance" className="btn btn-ghost">Reset</Link>
        </form>
        <div className="row">
          <span className="pill green">{ATTENDANCE_LABEL.PRESENT} {c('PRESENT')}</span>
          <span className="pill red">{ATTENDANCE_LABEL.ABSENT} {c('ABSENT')}</span>
          <span className="pill yellow">{ATTENDANCE_LABEL.LATE} {c('LATE')}</span>
          {total > 0 && <span className="muted small">{Math.round(((c('PRESENT') + c('LATE')) / total) * 100)}% of days attended</span>}
        </div>
        {records.length === 0 ? <div className="empty"><strong>No attendance records</strong>Nothing has been recorded for this period.</div> : (
          <div className="table-wrap" style={{ marginTop: 14 }}><table className="rtable">
            <thead><tr><th>Date</th><th>Class</th><th>Status</th><th>Session and term</th></tr></thead>
            <tbody>{records.map((r) => (
              <tr key={r.id}><td data-label="Date">{fmtDate(r.date)}</td><td data-label="Class">{r.class.name}</td><td data-label="Status"><span className={'pill ' + PILL[r.status]}>{ATTENDANCE_LABEL[r.status]}</span></td><td data-label="Session and term">{r.term.session.name}, {TERM_NAMES[r.term.number]}</td></tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
    </>
  );
}
