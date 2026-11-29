import Link from 'next/link';
import { prisma } from '@/lib/db';
import { requireUser } from '@/lib/auth';
import { teacherClasses } from '@/lib/branch';

export const metadata = { title: 'My Classes', robots: { index: false, follow: false } };

export default async function MyClasses() {
  const user = await requireUser('TEACHER');
  const classes = await teacherClasses(user);
  const counts = classes.length ? await prisma.student.groupBy({ by: ['classId'], where: { classId: { in: classes.map((c) => c.id) }, user: { active: true } }, _count: { _all: true } }) : [];
  const n = (id) => counts.find((c) => c.classId === id)?._count._all || 0;
  return (
    <>
      <div className="page-title"><h1>My classes</h1><p>Only the classes assigned to you by the administrator are shown.</p></div>
      {classes.length === 0 ? (
        <div className="panel empty"><strong>No classes assigned yet</strong>Ask the school administrator to assign you to a class.</div>
      ) : (
        <div className="grid g3">
          {classes.map((c) => (
            <Link key={c.id} href={`/teacher/classes/${c.id}`} className="card news-card">
              <h3>{c.name}</h3>
              <p className="muted" style={{ margin: 0 }}>{c.branch.name}<br />{n(c.id)} student{n(c.id) === 1 ? '' : 's'}</p>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
