import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';

export async function generateMetadata({ params }) {
  const p = await prisma.vocationalProgramme.findFirst({ where: { id: params.id, published: true } }).catch(() => null);
  return p ? { title: p.title, description: p.summary } : { title: 'Programme not found' };
}

export default async function Programme({ params }) {
  const p = await prisma.vocationalProgramme.findFirst({ where: { id: params.id, published: true } }).catch(() => null);
  if (!p) notFound();
  const paras = String(p.description || '').split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean);
  return (
    <>
      <div className="page-head">
        <div className="container">
          <p className="small"><Link href="/vocational">← All programmes</Link></p>
          <h1>{p.title}</h1>
          <p className="lead">{p.summary}</p>
        </div>
      </div>
      <section className="section">
        <div className="container split">
          <div className="prose">
            {paras.length ? paras.map((x, i) => <p key={i}>{x}</p>) : <p>{p.summary}</p>}
            <p><Link href="/contact" className="btn btn-primary">Ask about this programme</Link></p>
          </div>
          {p.imageUrl ? <img src={p.imageUrl} alt={p.title} className="photo" width="1100" height="620" /> : null}
        </div>
      </section>
    </>
  );
}
