import Link from 'next/link';
import PublicHeader from '@/components/PublicHeader';
import { getSettings, phoneList, telHref } from '@/lib/settings';
import { getBranches } from '@/lib/branch';
import { absUrl } from '@/lib/seo';

const abs = (u) => (u && u.startsWith('http') ? u : absUrl(u || '/'));

export default async function SiteLayout({ children }) {
  const s = await getSettings();
  let branches = [];
  try { branches = (await getBranches()).filter((b) => b.active); } catch { branches = []; }
  const phones = phoneList(s);
  const ld = {
    '@context': 'https://schema.org',
    '@type': ['School', 'EducationalOrganization'],
    name: s.schoolName,
    url: absUrl('/'),
    logo: abs(s.logo),
    image: abs(s.heroImage),
    slogan: s.motto,
    foundingDate: '2016-06-11',
    telephone: s.hotline,
    email: s.email || undefined,
    address: branches.map((b) => ({ '@type': 'PostalAddress', streetAddress: b.address, addressRegion: 'Kwara State', addressCountry: 'NG' })),
    sameAs: [s.facebook, s.instagram].filter(Boolean),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\\u003c') }} />
      <PublicHeader logo={s.logo} name={s.schoolName} />
      <div id="content">{children}</div>
      <footer className="site-footer">
        <div className="container foot-grid">
          <div>
            <div className="foot-brand">
              <img src={s.logo} alt={`${s.schoolName} logo`} className="foot-logo" width="72" height="72" />
              <strong>{s.schoolName}</strong>
            </div>
            <p className="foot-motto">{s.motto}</p>
            <p className="small">Creche, Kindergarten, Nursery, Primary, Junior and Senior Secondary, Adult Education and vocational training.</p>
          </div>
          <div>
            <h3>Explore</h3>
            <ul className="foot-list">
              <li><Link href="/">Home</Link></li>
              <li><Link href="/about">About us</Link></li>
              <li><Link href="/academics">Academics</Link></li>
              <li><Link href="/vocational">Vocational training</Link></li>
              <li><Link href="/admissions">Admissions</Link></li>
              <li><Link href="/announcements">News and announcements</Link></li>
              <li><Link href="/gallery">Gallery</Link></li>
              <li><Link href="/contact">Contact</Link></li>
              <li><Link href="/login">Teacher and student login</Link></li>
            </ul>
          </div>
          <div>
            <h3>Contact us</h3>
            <ul className="foot-list">
              {branches.map((b) => (b.address ? <li key={b.id}><strong>{b.name}:</strong> {b.address}</li> : null))}
              {phones.map((p) => (<li key={p}><a href={telHref(p)}>{p}</a></li>))}
              {s.email ? <li><a href={`mailto:${s.email}`}>{s.email}</a></li> : null}
            </ul>
          </div>
        </div>
        <div className="container foot-base">
          <span>© {new Date().getFullYear()} {s.schoolName}. All rights reserved.</span>
          <span className="credit">
            Made by <a href="https://hireyusuftech.online" target="_blank" rel="noopener noreferrer">YusufTech</a>
          </span>
        </div>
      </footer>
    </>
  );
}
