import Link from 'next/link';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { getCurrent } from '@/lib/academic';
import { teacherClasses, teacherBranchIds } from '@/lib/branch';
import { fmtDate, fmtDateTime } from '@/lib/utils';

export const metadata = { title: 'Teacher Dashboard', robots: { index: false, follow: false } };

export default async function TeacherHome() {
  const user = await requireUser('TEACHER');
  const t = user.teacher;
  const { session, term, termName } = await getCurrent();
  const [classes, branchIds] = await Promise.all([teacherClasses(user), teacherBranchIds(user)]);
  // a teacher takes every subject of the classes assigned to them
  const mySubjects = classes.length
    ? await prisma.classSubject.findMany({ where: { classId: { in: classes.map((c) => c.id) }, subject: { active: true } }, include: { subject: true } })
    : [];
  const classIds = classes.map((c) => c.id);
  const [branches, studentCount, subs, news, uploads, attLog] = await Promise.all([
    prisma.branch.findMany({ where: { id: { in: branchIds } }, orderBy: { sortOrder: 'asc' } }),
    classIds.length ? prisma.student.count({ where: { classId: { in: classIds }, user: { active: true } } }) : 0,
    term && classIds.length ? prisma.resultSubmission.findMany({ where: { termId: term.id, classId: { in: classIds } }, select: { status: true } }) : [],
    // announcements for both branches or for a branch this teacher works in
    prisma.announcement.findMany({
      where: { published: true, publishedAt: { lte: new Date() }, OR: [{ branchId: null }, { branchId: { in: branchIds } }] },
      orderBy: { publishedAt: 'desc' }, take: 3, include: { branch: true },
    }),
    prisma.learningMaterial.findMany({ where: { teacherId: t.id }, orderBy: { createdAt: 'desc' }, take: 4, include: { class: true, subject: true } }),
    prisma.attendance.findMany({ where: { recordedById: user.id }, orderBy: { updatedAt: 'desc' }, take: 40, include: { class: true } }),
  ]);
  const count = (s) => subs.filter((x) => x.status === s).length;
  // recent attendance sessions = distinct class + date
  const seen = new Set();
  const recentAtt = [];
  for (const a of attLog) { const k = a.classId + a.date.toISOString(); if (!seen.has(k)) { seen.add(k); recentAtt.push(a); } if (recentAtt.length >= 4) break; }

  return (
    <>
      <div className="page-title">
        <h1>Welcome, {t.displayName}</h1>
        <p>{branches.map((b) => b.name).join(' and ') || 'No branch assigned yet'}{session ? ` · ${session.name}, ${termName}` : ' · The administrator has not set the current session yet.'}</p>
      </div>
      <div className="stats">
        <div className="stat"><strong>{classes.length}</strong><span>Assigned classes</span></div>
        <div className="stat"><strong>{mySubjects.length}</strong><span>Assigned subjects</span></div>
        <div className="stat"><strong>{studentCount}</strong><span>Students in my classes</span></div>
        <div className="stat"><strong>{count('DRAFT') + count('REJECTED')}</strong><span>Drafts and rejected</span></div>
        <div className="stat"><strong>{count('PENDING')}</strong><span>Pending approval</span></div>
      </div>

      <div className="panel">
        <div className="panel-head"><h2>My classes</h2><div className="row"><Link href="/teacher/attendance" className="btn btn-primary btn-small">Take attendance</Link><Link href="/teacher/library" className="btn btn-outline btn-small">Upload material</Link></div></div>
        {classes.length === 0 ? (
          <div className="empty"><strong>No classes assigned yet</strong>Ask the school administrator to assign you to a class.</div>
        ) : (
          <div className="grid g3">
            {classes.map((c) => (
              <Link key={c.id} href={`/teacher/classes/${c.id}`} className="card news-card">
                <h3>{c.name}</h3>
                <p className="muted" style={{ margin: 0 }}>{c.branch.name}<br />{mySubjects.filter((s) => s.classId === c.id).map((s) => s.subject.name).join(', ') || 'No subjects assigned'}</p>
              </Link>
            ))}
          </div>
        )}
      </div>

      <div className="panel">
        <h2>Recent attendance</h2>
        {recentAtt.length === 0 ? <p className="muted">You have not recorded attendance yet.</p> : (
          <ul className="activity-feed">{recentAtt.map((a) => (<li key={a.id}>{a.class.name}, {fmtDate(a.date)}<span className="muted small"> saved {fmtDateTime(a.updatedAt)}</span></li>))}</ul>
        )}
      </div>

      <div className="panel">
        <h2>My recent uploads</h2>
        {uploads.length === 0 ? <p className="muted">No materials uploaded yet.</p> : (
          <ul className="activity-feed">{uploads.map((m) => (<li key={m.id}><strong>{m.title}</strong> · {m.class.name}, {m.subject.name}<span className="muted small"> {fmtDate(m.createdAt)} · {m.published ? 'Published' : 'Not published'}</span></li>))}</ul>
        )}
      </div>

      <div className="panel">
        <h2>Announcements</h2>
        {news.length === 0 ? <div className="empty"><strong>Nothing new</strong>School announcements will show here.</div> : (
          <ul className="history">
            {news.map((a) => (<li key={a.id}><strong>{a.title}</strong>{a.branch ? ` (${a.branch.name})` : ''}<br /><span className="muted small">{fmtDate(a.publishedAt)}</span><br />{a.content.length > 200 ? a.content.slice(0, 200).trim() + '…' : a.content}</li>))}
          </ul>
        )}
      </div>
    </>
  );
}