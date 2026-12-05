import Link from 'next/link';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { teacherClasses } from '@/lib/branch';
import { SubmissionPill } from '@/components/Status';
import { TERM_NAMES, fmtDateTime } from '@/lib/utils';

export const metadata = { title: 'My Submissions', robots: { index: false, follow: false } };

export default async function Submissions() {
  const user = await requireUser('TEACHER');
  // sheets for every subject of the classes assigned to this teacher
  const myClasses = await teacherClasses(user);
  const pairs = myClasses.length
    ? await prisma.classSubject.findMany({ where: { classId: { in: myClasses.map((c) => c.id) } }, select: { classId: true, subjectId: true } })
    : [];
  const subs = await prisma.resultSubmission.findMany({
    where: { OR: pairs.length ? pairs.map((p) => ({ classId: p.classId, subjectId: p.subjectId })) : [{ id: 'none' }] },
    include: { class: { include: { branch: true } }, subject: true, term: { include: { session: true } } },
    orderBy: { updatedAt: 'desc' },
    take: 200,
  });
  return (
    <>
      <div className="page-title"><h1>My submissions</h1><p>The status of every result sheet for your classes.</p></div>
      <div className="panel">
        {subs.length === 0 ? (
          <div className="empty"><strong>Nothing submitted yet</strong>Start entering results from the Enter results page.</div>
        ) : (
          <div className="table-wrap">
            <table className="rtable">
              <thead><tr><th>Class</th><th>Subject</th><th>Session and term</th><th>Status</th><th>Updated</th><th></th></tr></thead>
              <tbody>
                {subs.map((s) => (
                  <tr key={s.id}>
                    <td data-label="Class">{s.class.branch.name}: {s.class.name}</td>
                    <td data-label="Subject">{s.subject.name}</td>
                    <td data-label="Session and term">{s.term.session.name}, {TERM_NAMES[s.term.number]}</td>
                    <td data-label="Status" className="wide"><SubmissionPill status={s.status} published={s.published} />{s.status === 'REJECTED' && s.rejectionReason && <div className="small" style={{ color: 'var(--danger)', marginTop: 6 }}>Reason: {s.rejectionReason}</div>}</td>
                    <td data-label="Updated">{fmtDateTime(s.updatedAt)}</td>
                    <td>{s.term.isCurrent ? <Link className="btn btn-small btn-outline" href={`/teacher/results/${s.classId}/${s.subjectId}`}>Open</Link> : <span className="muted small">Past term</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}