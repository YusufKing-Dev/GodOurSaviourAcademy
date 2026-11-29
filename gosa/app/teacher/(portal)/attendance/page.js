import Link from 'next/link';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { teacherClasses, assertTeacherClass } from '@/lib/branch';
import { getCurrent } from '@/lib/academic';
import ActionForm from '@/components/ActionForm';
import AttendanceRoster from '@/components/AttendanceRoster';
import { saveTeacherAttendance } from '@/lib/actions/attendance';
import { parseDay, todayLagos } from '@/lib/dates';
import { studentName, fmtDate } from '@/lib/utils';

export const metadata = { title: 'Attendance', robots: { index: false, follow: false } };

export default async function TeacherAttendance({ searchParams }) {
  const user = await requireUser('TEACHER');
  const classes = await teacherClasses(user);
  const { term } = await getCurrent();
  const classId = String(searchParams?.classId || '');
  const dateStr = parseDay(searchParams?.date) ? String(searchParams.date) : todayLagos();
  const cls = classId ? await assertTeacherClass(user, classId) : null;

  let roster = null, history = [];
  if (cls) {
    const students = await prisma.student.findMany({
      where: { classId: cls.id, branchId: cls.branchId, user: { active: true } },
      orderBy: [{ surname: 'asc' }, { firstName: 'asc' }],
    });
    const existing = await prisma.attendance.findMany({ where: { classId: cls.id, date: parseDay(dateStr) } });
    roster = {
      students: students.map((s) => ({ id: s.id, name: studentName(s), admissionNo: s.admissionNo })),
      initial: Object.fromEntries(existing.map((a) => [a.studentId, a.status])),
      saved: existing.length > 0,
    };
    // review history: one line per date (latest first)
    const rows = await prisma.attendance.groupBy({ by: ['date', 'status'], where: { classId: cls.id }, _count: { _all: true }, orderBy: { date: 'desc' }, take: 90 });
    const byDate = new Map();
    for (const r of rows) {
      const k = r.date.toISOString().slice(0, 10);
      byDate.set(k, { ...(byDate.get(k) || { PRESENT: 0, ABSENT: 0, LATE: 0 }), [r.status]: r._count._all });
    }
    history = [...byDate.entries()].slice(0, 20);
  }

  return (
    <>
      <div className="page-title"><h1>Attendance</h1><p>Mark each pupil Present, Absent or Late for the classes assigned to you.</p></div>
      {!term && <div className="notice warn">The administrator has not set the current term yet, so attendance cannot be saved.</div>}
      <div className="panel">
        <form method="get" className="toolbar">
          <label className="field"><span className="lbl">Class</span>
            <select name="classId" defaultValue={classId} required>
              <option value="" disabled>Select a class</option>
              {classes.map((c) => (<option key={c.id} value={c.id}>{c.branch.name}: {c.name}</option>))}
            </select>
          </label>
          <label className="field"><span className="lbl">Date</span><input type="date" name="date" defaultValue={dateStr} max={todayLagos()} required /></label>
          <button className="btn btn-outline" type="submit">Open</button>
        </form>
        {classes.length === 0 && <div className="empty"><strong>No classes assigned yet</strong>Ask the administrator to assign you to a class.</div>}
      </div>

      {cls && roster && (
        <div className="panel">
          <h2>{cls.branch.name}: {cls.name}, {fmtDate(parseDay(dateStr))}</h2>
          {roster.saved && <p className="muted small">Attendance was already saved for this date. Saving again corrects it. It will not create duplicates.</p>}
          {roster.students.length === 0 ? <div className="empty"><strong>No students in this class yet</strong></div> : (
            <ActionForm key={cls.id + dateStr} action={saveTeacherAttendance.bind(null, cls.id, dateStr)} submit="Save attendance">
              <AttendanceRoster students={roster.students} initial={roster.initial} />
            </ActionForm>
          )}
        </div>
      )}

      {cls && history.length > 0 && (
        <div className="panel">
          <h2>Attendance history for {cls.name}</h2>
          <div className="table-wrap"><table className="rtable">
            <thead><tr><th>Date</th><th>Present</th><th>Absent</th><th>Late</th><th></th></tr></thead>
            <tbody>{history.map(([d, c]) => (
              <tr key={d}><td data-label="Date">{fmtDate(d)}</td><td data-label="Present">{c.PRESENT}</td><td data-label="Absent">{c.ABSENT}</td><td data-label="Late">{c.LATE}</td>
                <td><Link className="btn btn-small btn-outline" href={`/teacher/attendance?classId=${cls.id}&date=${d}`}>Open</Link></td></tr>
            ))}</tbody>
          </table></div>
        </div>
      )}
    </>
  );
}
