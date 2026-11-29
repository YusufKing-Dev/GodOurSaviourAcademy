import Link from 'next/link';
import { prisma } from '@/lib/db';

export const metadata = {
  title: 'Vocational training',
  description: 'Vocational training at God Our Saviour Academy, including tailoring, solar design and installation, and animal husbandry.',
  alternates: { canonical: '/vocational' },
};

export default async function Vocational() {
  const items = await prisma.vocationalProgramme.findMany({ where: { published: true }, orderBy: { sortOrder: 'asc' } }).catch(() => []);
  return (
    <>
      <div className="page-head">
        <div className="container">
          <h1>Vocational training</h1>
          <p className="lead">Practical skills for learners and adults who want to build a trade.</p>
        </div>
      </div>
      <section className="section">
        <div className="container">
          {items.length === 0 ? (
            <p className="empty">Programmes will be listed here soon.</p>
          ) : (
            <div className="grid g3">
              {items.map((p) => (
                <Link key={p.id} href={`/vocational/${p.id}`} className="card prog-card">
                  {p.imageUrl ? <img src={p.imageUrl} alt="" loading="lazy" className="prog-img" /> : <div className="prog-img prog-ph" aria-hidden="true" />}
                  <h3>{p.title}</h3>
                  <p className="muted">{p.summary}</p>
                  <span className="more">Learn more →</span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
