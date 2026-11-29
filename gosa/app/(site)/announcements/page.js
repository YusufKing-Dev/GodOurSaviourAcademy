import Link from 'next/link';
import { prisma } from '@/lib/db';
import { fmtDate } from '@/lib/utils';

export const metadata = {
  title: 'News and announcements',
  description: 'News, events and announcements from God Our Saviour Academy.',
  alternates: { canonical: '/announcements' },
};

export default async function Announcements() {
  const news = await prisma.announcement.findMany({
    where: { published: true, publishedAt: { lte: new Date() } },
    orderBy: { publishedAt: 'desc' },
    take: 60,
    include: { branch: true },
  }).catch(() => []);

  return (
    <>
      <div className="page-head"><div className="container"><h1>News and announcements</h1><p className="lead">News and notices from the school.</p></div></div>
      <section className="section">
        <div className="container">
          {news.length === 0 ? (
            <div className="empty"><strong>No announcements yet</strong>New announcements will appear here as soon as the school publishes them.</div>
          ) : (
            <div className="grid g3">
              {news.map((a) => (
                <Link key={a.id} href={`/announcements/${a.id}`} className="card news-card">
                  {a.imageUrl && <img src={a.imageUrl} alt="" loading="lazy" />}
                  <div className="news-meta">{a.category && <span className="tag">{a.category}</span>}{a.branch && <span className="tag">{a.branch.name}</span>}{fmtDate(a.publishedAt)}</div>
                  <h3>{a.title}</h3>
                  <p className="muted">{a.content.length > 160 ? a.content.slice(0, 160).trim() + '…' : a.content}</p>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
