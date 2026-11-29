import Link from 'next/link';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { adminScope, byBranch } from '@/lib/branch';
import { getCurrent } from '@/lib/academic';
import ActionForm from '@/components/ActionForm';
import AttendanceRoster from '@/components/AttendanceRoster';
import { saveAdminAttendance } from '@/lib/actions/attendance';
import { parseDay, todayLagos } from '@/lib/dates';
import { studentName, fmtDate, ATTENDANCE_LABEL, TERM_NAMES } from '@/lib/utils';

export const metadata = { title: 'Attendance', robots: { index: false, follow: false } };
const PILL = { PRESENT: 'green', ABSENT: 'red', LATE: 'yellow' };

export default async function AttendanceAdmin({ searchParams }) {
  await requireUser('ADMIN');
  const scope = await adminScope();
  const { term: curTerm } = await getCurrent();
  const sp = searchParams || {};
  const classId = String(sp.classId || '');
  const dateStr = parseDay(sp.date) ? String(sp.date) : '';
  const studentId = String(sp.studentId || '');
  const termId = sp.termId === undefined ? curTerm?.id || '' : String(sp.termId);

  const [classes, terms] = await Promise.all([
    prisma.schoolClass.findMany({ where: { ...byBranch(scope), active: true }, orderBy: [{ branch: { sortOrder: 'asc' } }, { sortOrder: 'asc' }], include: { branch: true } }),
    prisma.term.findMany({ include: { session: true }, orderBy: [{ session: { name: 'desc' } }, { number: 'asc' }] }),
  ]);
  const picked = classes.find((c) => c.id === classId);

  // roster for marking or correcting one day
  let roster = null;
  if (picked && dateStr) {
    const students = await prisma.student.findMany({
      where: { classId: picked.id, branchId: picked.branchId, user: { active: true } },
      orderBy: [{ surname: 'asc' }, { firstName: 'asc' }],
    });
    const existing = await prisma.attendance.findMany({ where: { classId: picked.id, date: parseDay(dateStr) } });
    roster = {
      students: students.map((s) => ({ id: s.id, name: studentName(s), admissionNo: s.admissionNo })),
      initial: Object.fromEntries(existing.map((a) => [a.studentId, a.status])),
    };
  }

  // records list (filters apply)
  const where = {
    ...byBranch(scope),
    ...(classId ? { classId } : {}),
    ...(studentId ? { studentId } : {}),
    ...(dateStr ? { date: parseDay(dateStr) } : {}),
    ...(termId ? { termId } : {}),
  };
  const [summary, records] = await Promise.all([
    prisma.attendance.groupBy({ by: ['status'], where, _count: { _all: true } }),
    prisma.attendance.findMany({
      where, orderBy: [{ date: 'desc' }, { student: { surname: 'asc' } }], take: 200,
      include: { student: true, class: true, branch: true, term: { include: { session: true } } },
    }),
  ]);
  const count = (k) => summary.find((s) => s.status === k)?._count._all || 0;
  const qs = new URLSearchParams({ ...(classId ? { classId } : {}), ...(dateStr ? { date: dateStr } : {}), ...(studentId ? { studentId } : {}), termId }).toString();

  return (
    <>
      <div className="page-title"><h1>Attendance</h1><p>{scope.branch ? `${scope.branch.name} only. ` : 'All branches. '}Attendance is saved with the branch, class, session and term. Past records are never deleted.</p></div>

      <div className="panel">
        <form method="get" className="toolbar">
          <label className="field"><span className="lbl">Class</span>
            <select name="classId" defaultValue={classId}><option value="">All classes</option>{classes.map((c) => (<option key={c.id} value={c.id}>{scope.branchId ? c.name : `${c.branch.name}: ${c.name}`}</option>))}</select>
          </label>
          <label className="field"><span className="lbl">Date</span><input type="date" name="date" defaultValue={dateStr} max={todayLagos()} /></label>
          <label className="field"><span className="lbl">Session and term</span>
            <select name="termId" defaultValue={termId}><option value="">All terms</option>{terms.map((t) => (<option key={t.id} value={t.id}>{t.session.name}, {TERM_NAMES[t.number]}{t.id === curTerm?.id ? ' (current)' : ''}</option>))}</select>
          </label>
          {studentId && <input type="hidden" name="studentId" value={studentId} />}
          <button className="btn btn-outline" type="submit">Show</button>
          <Link href="/admin/attendance" className="btn btn-ghost">Clear</Link>
        </form>
      </div>

      {picked && dateStr && roster && (
        <div className="panel">
          <h2>{picked.branch.name}: {picked.name}, {fmtDate(parseDay(dateStr))}</h2>
          <p className="muted small">As administrator you can record or correct attendance for any class.</p>
          {roster.students.length === 0 ? <div className="empty"><strong>No active students in this class</strong></div> : (
            <ActionForm key={picked.id + dateStr} action={saveAdminAttendance.bind(null, picked.id, dateStr)} submit="Save attendance">
              <AttendanceRoster students={roster.students} initial={roster.initial} />
            </ActionForm>
          )}
        </div>
      )}
      {!dateStr && classId && <div className="notice warn">Choose a date to record or correct attendance for that class.</div>}

      <div className="panel">
        <div className="panel-head"><h2>Summary</h2><a className="btn btn-outline btn-small" href={`/admin/attendance/export?${qs}`}>Download CSV</a></div>
        <div className="row"><span className="pill green">Present {count('PRESENT')}</span><span className="pill red">Absent {count('ABSENT')}</span><span className="pill yellow">Late {count('LATE')}</span></div>
        {records.length === 0 ? <div className="empty"><strong>No attendance records match</strong></div> : (
          <div className="table-wrap" style={{ marginTop: 14 }}><table className="rtable">
            <thead><tr><th>Date</th><th>Pupil</th><th>Branch</th><th>Class</th><th>Status</th><th>Session and term</th><th>Recorded by</th></tr></thead>
            <tbody>{records.map((r) => (
              <tr key={r.id}>
                <td data-label="Date">{fmtDate(r.date)}</td>
                <td data-label="Pupil"><Link href={`/admin/attendance?studentId=${r.studentId}&termId=`}>{studentName(r.student)}</Link></td>
                <td data-label="Branch">{r.branch.name}</td><td data-label="Class">{r.class.name}</td>
                <td data-label="Status"><span className={'pill ' + PILL[r.status]}>{ATTENDANCE_LABEL[r.status]}</span></td>
                <td data-label="Session and term">{r.term.session.name}, {TERM_NAMES[r.term.number]}</td>
                <td data-label="Recorded by">{r.recordedBy || '-'}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
        {records.length === 200 && <p className="muted small">Showing the latest 200 records. Download the CSV for everything that matches.</p>}
      </div>
    </>
  );
}
