import Link from 'next/link';
import { prisma } from '@/lib/db';
import { getSettings } from '@/lib/settings';

export const metadata = {
  title: 'Academics',
  description: 'Creche, Kindergarten, Nursery, Primary, Junior and Senior Secondary and Adult Education at God Our Saviour Academy.',
  alternates: { canonical: '/academics' },
};

export default async function Academics() {
  const s = await getSettings();
  const levels = await prisma.level.findMany({
    where: { active: true },
    orderBy: { sortOrder: 'asc' },
    include: { classes: { where: { active: true }, orderBy: { sortOrder: 'asc' }, select: { name: true } } },
  }).catch(() => []);

  return (
    <>
      <div className="page-head">
        <div className="container">
          <h1>Academics</h1>
          <p className="lead">{s.schoolName} offers learning at every stage, from Creche to Senior Secondary, and Adult Education.</p>
        </div>
      </div>
      <section className="section">
        <div className="container">
          <div className="chips" style={{ marginTop: 0, marginBottom: 28 }} aria-label="Jump to a level">
            {levels.map((l) => (<a key={l.id} href={`#${l.id}`} className="chip">{l.name}</a>))}
          </div>
          <div className="stack-lg">
            {levels.map((l, i) => {
              // the same class names exist in both branches: show each name once
              const names = [...new Set(l.classes.map((c) => c.name))];
              return (
                <article key={l.id} id={l.id} className={'card level-row c' + (i % 3)}>
                  <div>
                    <h2>{l.name}</h2>
                    {l.description ? <p>{l.description}</p> : null}
                  </div>
                  {names.length > 0 && (
                    <ul className="activity-list" aria-label={`Classes in ${l.name}`}>
                      {names.map((n) => (<li key={n}>{n}</li>))}
                    </ul>
                  )}
                </article>
              );
            })}
          </div>
          <p style={{ marginTop: 32 }}><Link href="/admissions" className="btn btn-primary">Admission enquiry</Link></p>
        </div>
      </section>
    </>
  );
}
