import Link from 'next/link';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { parseDay } from '@/lib/dates';
import { fmtDate, ATTENDANCE_LABEL } from '@/lib/utils';

export const metadata = { title: 'My attendance', robots: { index: false, follow: false } };
const PILL = { PRESENT: 'green', ABSENT: 'red', LATE: 'yellow' };

// Read only. The administrator records teacher attendance.
export default async function MyAttendance({ searchParams }) {
  const user = await requireUser('TEACHER');
  const from = parseDay(searchParams?.from), to = parseDay(searchParams?.to);
  const where = { teacherId: user.teacher.id, ...(from || to ? { date: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } } : {}) };
  const rows = await prisma.teacherAttendance.findMany({ where, orderBy: { date: 'desc' }, take: 300, include: { branch: true } });
  const c = (k) => rows.filter((r) => r.status === k).length;
  return (
    <>
      <div className="page-title"><h1>My attendance</h1><p>Your attendance as recorded by the school administrator. You can view it but not change it.</p></div>
      <div className="panel">
        <form method="get" className="toolbar">
          <label className="field"><span className="lbl">From</span><input type="date" name="from" defaultValue={searchParams?.from || ''} /></label>
          <label className="field"><span className="lbl">To</span><input type="date" name="to" defaultValue={searchParams?.to || ''} /></label>
          <button className="btn btn-outline" type="submit">Show</button>
          <Link href="/teacher/my-attendance" className="btn btn-ghost">Reset</Link>
        </form>
        <div className="row"><span className="pill green">{ATTENDANCE_LABEL.PRESENT} {c('PRESENT')}</span><span className="pill yellow">{ATTENDANCE_LABEL.LATE} {c('LATE')}</span><span className="pill red">{ATTENDANCE_LABEL.ABSENT} {c('ABSENT')}</span></div>
        {rows.length === 0 ? <div className="empty"><strong>No attendance recorded</strong>Nothing has been recorded for this period.</div> : (
          <div className="table-wrap" style={{ marginTop: 14 }}><table className="rtable">
            <thead><tr><th>Date</th><th>Branch</th><th>Status</th><th>Arrived</th><th>Note</th></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.id}><td data-label="Date">{fmtDate(r.date)}</td><td data-label="Branch">{r.branch.name}</td><td data-label="Status"><span className={'pill ' + PILL[r.status]}>{ATTENDANCE_LABEL[r.status]}</span></td><td data-label="Arrived">{r.arrivalTime || '-'}</td><td data-label="Note">{r.note || '-'}</td></tr>
            ))}</tbody>
          </table></div>
        )}
      </div>
    </>
  );
}
