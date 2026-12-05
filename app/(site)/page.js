import Link from 'next/link';
import { prisma } from '@/lib/db';
import { getSettings, whyItems, phoneList, telHref } from '@/lib/settings';
import { getBranches } from '@/lib/branch';
import { lines, fmtDate } from '@/lib/utils';
import GallerySlideshow from '@/components/GallerySlideshow';

export const metadata = {
  title: { absolute: 'God Our Saviour Academy | Power of Wisdom' },
  alternates: { canonical: '/' },
};

export default async function Home() {
  const s = await getSettings();
  const [gallery, news, levels, programmes, branches] = await Promise.all([
    prisma.galleryImage.findMany({ where: { active: true }, orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }] }).catch(() => []),
    prisma.announcement.findMany({
      where: { published: true, publishedAt: { lte: new Date() } },
      orderBy: { publishedAt: 'desc' }, take: 3,
    }).catch(() => []),
    prisma.level.findMany({ where: { active: true }, orderBy: { sortOrder: 'asc' } }).catch(() => []),
    prisma.vocationalProgramme.findMany({ where: { published: true }, orderBy: { sortOrder: 'asc' }, take: 3 }).catch(() => []),
    getBranches().catch(() => []),
  ]);
  const phones = phoneList(s);
  const why = whyItems(s);

  return (
    <>
      <section className="hero-full" style={{ backgroundImage: `url(${s.heroImage})` }}>
        <div className="hero-overlay">
          <div className="container hero-copy">
            <p className="motto motto-light">{s.motto}</p>
            <h1>{s.heroTitle}</h1>
            <p className="lead">{s.heroText}</p>
            <div className="hero-actions">
              <Link href="/admissions" className="btn btn-yellow">Apply for Admission</Link>
              <Link href="/about" className="btn btn-light">Learn More</Link>
            </div>
          </div>
        </div>
        <img src={s.heroImage} alt={s.heroImageAlt || 'The school building'} className="sr" width="1600" height="900" fetchPriority="high" />
      </section>

      <section className="section" id="welcome">
        <div className="container split">
          <div>
            <h2>Welcome to {s.schoolName}</h2>
            <p>{s.welcome}</p>
            <p>{s.aboutIntro}</p>
            <Link href="/about" className="btn btn-outline">Read our story</Link>
          </div>
          <div className="mv">
            <div className="card mv-card"><h3>Our Mission</h3><p>{s.mission}</p></div>
            <div className="card mv-card gold"><h3>Our Vision</h3><p>{s.vision}</p></div>
          </div>
        </div>
      </section>

      <section className="section section-light" id="levels">
        <div className="container">
          <div className="section-head">
            <h2>Academic levels</h2>
            <p className="lead">From Creche to Senior Secondary, with Adult Education for older learners.</p>
          </div>
          <div className="grid g4">
            {levels.map((l, i) => (
              <Link key={l.id} href={`/academics#${l.id}`} className={'card level-tile c' + (i % 3)}>
                <h3>{l.name}</h3>
                {l.description ? <p className="small muted">{l.description.length > 110 ? l.description.slice(0, 107) + '…' : l.description}</p> : null}
                <span className="more">Explore →</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {programmes.length > 0 && (
        <section className="section" id="vocational">
          <div className="container">
            <div className="section-head">
              <h2>Vocational training</h2>
              <p className="lead">Practical skills that open doors beyond the classroom.</p>
            </div>
            <div className="grid g3">
              {programmes.map((p) => (
                <Link key={p.id} href={`/vocational/${p.id}`} className="card prog-card">
                  {p.imageUrl ? <img src={p.imageUrl} alt="" loading="lazy" className="prog-img" /> : <div className="prog-img prog-ph" aria-hidden="true" />}
                  <h3>{p.title}</h3>
                  <p className="muted">{p.summary}</p>
                  <span className="more">Learn more →</span>
                </Link>
              ))}
            </div>
            <p style={{ marginTop: 20 }}><Link href="/vocational" className="btn btn-outline">All programmes</Link></p>
          </div>
        </section>
      )}

      <section className="section section-light" id="why">
        <div className="container">
          <div className="section-head"><h2>Why choose {s.schoolName}</h2></div>
          <div className="why">
            {why.map((w) => (
              <div key={w.title} className="why-item"><h3>{w.title}</h3><p>{w.text}</p></div>
            ))}
          </div>
        </div>
      </section>

      {news.length > 0 && (
        <section className="section" id="news">
          <div className="container">
            <div className="section-head"><h2>News and announcements</h2></div>
            <div className="grid g3">
              {news.map((n) => (
                <Link key={n.id} href={`/announcements/${n.id}`} className="card news-card">
                  <p className="news-meta">{fmtDate(n.publishedAt)}{n.category ? ` · ${n.category}` : ''}</p>
                  <h3>{n.title}</h3>
                  <p className="muted">{lines(n.content)[0]?.slice(0, 130)}{(lines(n.content)[0] || '').length > 130 ? '…' : ''}</p>
                </Link>
              ))}
            </div>
            <p style={{ marginTop: 20 }}><Link href="/announcements" className="btn btn-outline">All announcements</Link></p>
          </div>
        </section>
      )}

      {gallery.length > 0 && (
        <section className="slide-section" id="gallery">
          <div className="container">
            <div className="section-head"><h2>Gallery</h2></div>
            <GallerySlideshow images={gallery.map((g) => ({ url: g.url, caption: g.caption }))} name={s.schoolName} />
            <p style={{ textAlign: 'center', marginTop: 16 }}><Link href="/gallery" className="btn btn-outline btn-small">Open the gallery</Link></p>
          </div>
        </section>
      )}

      <section className="section section-light" id="visit">
        <div className="container">
          <div className="section-head"><h2>Find us</h2></div>
          <div className="grid g2">
            {branches.filter((b) => b.active).map((b) => (
              <div key={b.id} className="card">
                <h3>{b.name}</h3>
                <p>{b.address}</p>
                {b.address && (
                  <a className="btn btn-outline btn-small" target="_blank" rel="noopener noreferrer"
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(b.address)}`}>Open in Google Maps</a>
                )}
              </div>
            ))}
          </div>
          <p style={{ marginTop: 20 }}>
            {phones.map((p, i) => (<span key={p}>{i > 0 ? ' · ' : ''}<a href={telHref(p)}>{p}</a></span>))}
          </p>
        </div>
      </section>

      <section className="cta-band">
        <div className="container">
          <h2>Ready to join {s.schoolName}?</h2>
          <p>Send an admission enquiry and the school office will get in touch with you.</p>
          <div className="hero-actions">
            <Link href="/admissions" className="btn btn-yellow">Admission enquiry</Link>
            <Link href="/contact" className="btn btn-light">Contact us</Link>
          </div>
        </div>
      </section>

      <section className="section section-light" id="proprietors">
        <div className="container split">
          <img src={s.proprietorsPhoto} alt={`${s.proprietorName} and ${s.proprietressName}`} className="photo portrait" loading="lazy" width="640" height="854" />
          <div>
            <h2>Meet our proprietors</h2>
            <div className="prop-list">
              <div><strong>{s.proprietorName}</strong><span>{s.proprietorTitle}</span></div>
              <div><strong>{s.proprietressName}</strong><span>{s.proprietressTitle}</span></div>
            </div>
            {s.proprietorsMessage ? <p style={{ marginTop: 16 }}>{s.proprietorsMessage}</p> : null}
          </div>
        </div>
      </section>
    </>
  );
}
