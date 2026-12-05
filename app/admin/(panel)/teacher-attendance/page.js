import Link from 'next/link';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { adminScope } from '@/lib/branch';
import ActionForm from '@/components/ActionForm';
import { saveTeacherAttendanceAdmin } from '@/lib/actions/teacher-attendance';
import { parseDay, todayLagos } from '@/lib/dates';
import { fmtDate, ATTENDANCE_LABEL } from '@/lib/utils';

export const metadata = { title: 'Teacher attendance', robots: { index: false, follow: false } };
const PILL = { PRESENT: 'green', ABSENT: 'red', LATE: 'yellow' };

export default async function TeacherAttendanceAdmin({ searchParams }) {
  await requireUser('ADMIN');
  const scope = await adminScope();
  const sp = searchParams || {};
  const branchId = scope.branchId || (scope.branches.some((b) => b.id === sp.branchId) ? sp.branchId : scope.branches[0]?.id || '');
  const branch = scope.branches.find((b) => b.id === branchId);
  const dateStr = parseDay(sp.date) ? String(sp.date) : todayLagos();
  const day = parseDay(dateStr);

  const teachers = branchId
    ? await prisma.teacher.findMany({
        where: { user: { active: true }, branches: { some: { branchId } } },
        orderBy: { displayName: 'asc' },
      })
    : [];
  const existing = branchId ? await prisma.teacherAttendance.findMany({ where: { branchId, date: day } }) : [];
  const of = (id) => existing.find((e) => e.teacherId === id);

  // history with filters
  const from = parseDay(sp.from), to = parseDay(sp.to);
  const teacherId = String(sp.teacherId || '');
  const hist = await prisma.teacherAttendance.findMany({
    where: {
      ...(scope.branchId ? { branchId: scope.branchId } : {}),
      ...(teacherId ? { teacherId } : {}),
      ...(from || to ? { date: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } } : {}),
    },
    orderBy: [{ date: 'desc' }, { teacher: { displayName: 'asc' } }], take: 300,
    include: { teacher: true, branch: true },
  });
  const allTeachers = await prisma.teacher.findMany({ orderBy: { displayName: 'asc' }, select: { id: true, displayName: true } });
  const count = (k) => hist.filter((h) => h.status === k).length;
  const qs = new URLSearchParams({ ...(teacherId ? { teacherId } : {}), ...(sp.from ? { from: sp.from } : {}), ...(sp.to ? { to: sp.to } : {}) }).toString();

  return (
    <>
      <div className="page-title"><h1>Teacher attendance</h1><p>Recorded by the administrator only. Choose the day, then mark each teacher and the time they arrived.</p></div>

      <div className="panel">
        <form method="get" className="toolbar">
          {!scope.branchId && (
            <label className="field"><span className="lbl">Branch</span>
              <select name="branchId" defaultValue={branchId}>{scope.branches.map((b) => (<option key={b.id} value={b.id}>{b.name}</option>))}</select>
            </label>
          )}
          <label className="field"><span className="lbl">Date</span><input type="date" name="date" defaultValue={dateStr} max={todayLagos()} /></label>
          <button className="btn btn-outline" type="submit">Open</button>
        </form>
      </div>

      <div className="panel">
        <h2>{branch ? branch.name : 'Branch'}, {fmtDate(day)}</h2>
        {teachers.length === 0 ? (
          <div className="empty"><strong>No active teachers in this branch</strong><Link href="/admin/teachers/new">Add a teacher</Link> and choose this branch.</div>
        ) : (
          <ActionForm key={branchId + dateStr} action={saveTeacherAttendanceAdmin.bind(null, branchId, dateStr)} submit="Save teacher attendance">
            <p className="muted small">Choose “Not recorded” to leave a teacher out (or to clear an earlier entry). The arrival time is needed for Present and Late.</p>
            <div className="table-wrap">
              <table className="rtable">
                <thead><tr><th>Teacher</th><th>Attendance</th><th>Arrival time</th><th>Note</th></tr></thead>
                <tbody>
                  {teachers.map((t) => {
                    const e = of(t.id);
                    return (
                      <tr key={t.id}>
                        <td data-label="Teacher"><strong>{t.displayName}</strong></td>
                        <td data-label="Attendance">
                          <select name={'st_' + t.id} defaultValue={e?.status || ''} aria-label={`Attendance for ${t.displayName}`}>
                            <option value="">Not recorded</option>
                            <option value="PRESENT">Present</option>
                            <option value="LATE">Late</option>
                            <option value="ABSENT">Absent</option>
                          </select>
                        </td>
                        <td data-label="Arrival time"><input type="time" name={'tm_' + t.id} defaultValue={e?.arrivalTime || ''} aria-label={`Arrival time for ${t.displayName}`} /></td>
                        <td data-label="Note"><input name={'nt_' + t.id} defaultValue={e?.note || ''} maxLength={200} placeholder="Optional" aria-label={`Note for ${t.displayName}`} /></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </ActionForm>
        )}
      </div>

      <div className="panel">
        <div className="panel-head"><h2>History</h2><a className="btn btn-outline btn-small" href={`/admin/teacher-attendance/export?${qs}`}>Download CSV</a></div>
        <form method="get" className="toolbar">
          <label className="field"><span className="lbl">Teacher</span>
            <select name="teacherId" defaultValue={teacherId}><option value="">All teachers</option>{allTeachers.map((t) => (<option key={t.id} value={t.id}>{t.displayName}</option>))}</select>
          </label>
          <label className="field"><span className="lbl">From</span><input type="date" name="from" defaultValue={sp.from || ''} /></label>
          <label className="field"><span className="lbl">To</span><input type="date" name="to" defaultValue={sp.to || ''} /></label>
          <button className="btn btn-outline" type="submit">Show</button>
          <Link href="/admin/teacher-attendance" className="btn btn-ghost">Clear</Link>
        </form>
        <div className="row"><span className="pill green">Present {count('PRESENT')}</span><span className="pill yellow">Late {count('LATE')}</span><span className="pill red">Absent {count('ABSENT')}</span></div>
        {hist.length === 0 ? <div className="empty"><strong>No records</strong></div> : (
          <div className="table-wrap" style={{ marginTop: 14 }}><table className="rtable">
            <thead><tr><th>Date</th><th>Teacher</th><th>Branch</th><th>Status</th><th>Arrived</th><th>Note</th></tr></thead>
            <tbody>{hist.map((h) => (
              <tr key={h.id}>
                <td data-label="Date">{fmtDate(h.date)}</td><td data-label="Teacher">{h.teacher.displayName}</td><td data-label="Branch">{h.branch.name}</td>
                <td data-label="Status"><span className={'pill ' + PILL[h.status]}>{ATTENDANCE_LABEL[h.status]}</span></td>
                <td data-label="Arrived">{h.arrivalTime || '-'}</td><td data-label="Note">{h.note || '-'}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
        {hist.length === 300 && <p className="muted small">Showing the latest 300 records. Download the CSV for everything that matches.</p>}
      </div>
    </>
  );
}
