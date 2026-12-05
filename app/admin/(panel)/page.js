import Link from 'next/link';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { getCurrent } from '@/lib/academic';
import { adminScope, byBranch, byClassBranch } from '@/lib/branch';
import ActionForm from '@/components/ActionForm';
import { setCurrentPeriod } from '@/lib/actions/admin-academic';
import { AppPill } from '@/components/Status';
import { fmtDate, fmtDateTime, TERM_NAMES } from '@/lib/utils';
import { todayLagos } from '@/lib/dates';

export const metadata = { title: 'Admin Dashboard', robots: { index: false, follow: false } };

export default async function AdminHome() {
  await requireUser('ADMIN');
  const scope = await adminScope();
  const { session, term, termName } = await getCurrent();
  const b = byBranch(scope);
  const cb = byClassBranch(scope);
  const today = new Date(todayLagos() + 'T00:00:00.000Z');

  const [students, teachers, classes, subjects, pendingApps, pending, approved, published, on, off, sessions, recentApps, perBranch, att, activity] = await Promise.all([
    prisma.student.count({ where: b }),
    scope.branchId ? prisma.teacherBranch.count({ where: { branchId: scope.branchId } }) : prisma.teacher.count(),
    prisma.schoolClass.count({ where: b }),
    prisma.subject.count({ where: b }),
    prisma.application.count({ where: { status: 'PENDING', ...b } }),
    prisma.resultSubmission.count({ where: { status: 'PENDING', ...cb } }),
    prisma.resultSubmission.count({ where: { status: 'APPROVED', ...cb } }),
    prisma.resultSubmission.count({ where: { published: true, ...cb } }),
    prisma.student.count({ where: { portalEnabled: true, ...b } }),
    prisma.student.count({ where: { portalEnabled: false, ...b } }),
    prisma.academicSession.findMany({ orderBy: { name: 'desc' } }),
    prisma.application.findMany({ where: b, orderBy: { createdAt: 'desc' }, take: 5, include: { branch: true } }),
    prisma.branch.findMany({
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      include: { _count: { select: { students: true, teachers: true, classes: true, subjects: true } } },
    }),
    prisma.attendance.groupBy({ by: ['status'], where: { date: today, ...b }, _count: { _all: true } }),
    prisma.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take: 8 }),
  ]);
  const attCount = (st) => att.find((a) => a.status === st)?._count._all || 0;

  return (
    <>
      <div className="page-title">
        <h1>Dashboard</h1>
        <p>
          {scope.branch ? `Showing ${scope.branch.name} only. ` : 'Showing all branches combined. '}
          {session ? `Session ${session.name}, ${termName}.` : 'Set the current session and term below.'}
        </p>
      </div>

      <div className="stats">
        <Link href="/admin/students" className="stat"><strong>{students}</strong><span>Students</span></Link>
        <Link href="/admin/teachers" className="stat"><strong>{teachers}</strong><span>Teachers</span></Link>
        <Link href="/admin/classes" className="stat"><strong>{classes}</strong><span>Classes</span></Link>
        <Link href="/admin/subjects" className="stat"><strong>{subjects}</strong><span>Subjects</span></Link>
        <Link href="/admin/applications" className={'stat' + (pendingApps ? ' hot' : '')}><strong>{pendingApps}</strong><span>Pending applications</span></Link>
        <Link href="/admin/results?status=PENDING" className={'stat' + (pending ? ' hot' : '')}><strong>{pending}</strong><span>Pending results</span></Link>
        <Link href="/admin/results?status=APPROVED" className="stat"><strong>{approved}</strong><span>Approved results</span></Link>
        <Link href="/admin/results" className="stat"><strong>{published}</strong><span>Published results</span></Link>
        <Link href="/admin/students?access=off" className="stat"><strong>{off}</strong><span>Portal OFF ({on} ON)</span></Link>
      </div>

      <div className="panel">
        <div className="panel-head"><h2>Branches</h2></div>
        <div className="table-wrap"><table className="rtable">
          <thead><tr><th>Branch</th><th>Students</th><th>Teachers</th><th>Classes</th><th>Subjects</th></tr></thead>
          <tbody>{perBranch.map((br) => (
            <tr key={br.id}>
              <td data-label="Branch"><strong>{br.name}</strong></td>
              <td data-label="Students">{br._count.students}</td>
              <td data-label="Teachers">{br._count.teachers}</td>
              <td data-label="Classes">{br._count.classes}</td>
              <td data-label="Subjects">{br._count.subjects}</td>
            </tr>
          ))}</tbody>
        </table></div>
      </div>

      <div className="panel">
        <div className="panel-head"><h2>Attendance today</h2><Link className="btn btn-outline btn-small" href="/admin/attendance">Open attendance</Link></div>
        {att.length === 0 ? <p className="muted">No attendance has been recorded today.</p> : (
          <div className="row">
            <span className="pill green">Present {attCount('PRESENT')}</span>
            <span className="pill red">Absent {attCount('ABSENT')}</span>
            <span className="pill yellow">Late {attCount('LATE')}</span>
          </div>
        )}
      </div>

      <div className="panel">
        <h2>Current session and term</h2>
        <p className="muted small">This controls the whole system for both branches. Teachers enter results and attendance for this term.</p>
        {sessions.length === 0 ? (
          <div className="notice warn">No session exists yet. <Link href="/admin/sessions">Create the first session</Link>.</div>
        ) : (
          <ActionForm action={setCurrentPeriod} submit="Set as current" className="toolbar">
            <label className="field"><span className="lbl">Session</span>
              <select name="sessionId" defaultValue={session?.id}>{sessions.map((x) => (<option key={x.id} value={x.id}>{x.name}</option>))}</select>
            </label>
            <label className="field"><span className="lbl">Term</span>
              <select name="termNumber" defaultValue={term?.number || 1}>{[1, 2, 3].map((n) => (<option key={n} value={n}>{TERM_NAMES[n]}</option>))}</select>
            </label>
          </ActionForm>
        )}
      </div>

      <div className="panel">
        <h2>Quick actions</h2>
        <div className="row">
          <Link className="btn btn-primary btn-small" href="/admin/students/new">Register a student</Link>
          <Link className="btn btn-primary btn-small" href="/admin/teachers/new">Add a teacher</Link>
          <Link className="btn btn-outline btn-small" href="/admin/results?status=PENDING">Review results</Link>
          <Link className="btn btn-outline btn-small" href="/admin/announcements/new">New announcement</Link>
          <Link className="btn btn-outline btn-small" href="/admin/applications">Applications</Link>
        </div>
      </div>

      <div className="panel">
        <div className="panel-head"><h2>Latest admission applications</h2><Link className="btn btn-outline btn-small" href="/admin/applications">View all</Link></div>
        {recentApps.length === 0 ? <div className="empty"><strong>No applications yet</strong>Applications from the website appear here.</div> : (
          <div className="table-wrap"><table className="rtable">
            <thead><tr><th>Applicant</th><th>Branch</th><th>Class</th><th>Received</th><th>Status</th><th></th></tr></thead>
            <tbody>{recentApps.map((a) => (
              <tr key={a.id}><td data-label="Applicant"><strong>{a.applicantName}</strong></td><td data-label="Branch">{a.branch?.name || '-'}</td><td data-label="Class">{a.classApplying}</td><td data-label="Received">{fmtDate(a.createdAt)}</td><td data-label="Status"><AppPill status={a.status} /></td><td><Link className="btn btn-small btn-outline" href={`/admin/applications/${a.id}`}>Open</Link></td></tr>
            ))}</tbody>
          </table></div>
        )}
      </div>

      <div className="panel">
        <div className="panel-head"><h2>Recent activity</h2><Link className="btn btn-outline btn-small" href="/admin/audit">Full log</Link></div>
        {activity.length === 0 ? <p className="muted">Nothing has happened yet.</p> : (
          <ul className="activity-feed">{activity.map((a) => (
            <li key={a.id}><strong>{a.actorName}</strong> {a.action.replace(/_/g, ' ').toLowerCase()}{a.details ? `: ${a.details}` : ''}<span className="muted small"> {fmtDateTime(a.createdAt)}</span></li>
          ))}</ul>
        )}
      </div>
    </>
  );
}
