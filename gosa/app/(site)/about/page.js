import Link from 'next/link';
import { getSettings } from '@/lib/settings';

export const metadata = {
  title: 'About us',
  description: 'The history, mission, vision and approach of God Our Saviour Academy. Established on 11th June, 2016.',
  alternates: { canonical: '/about' },
};

export default async function About() {
  const s = await getSettings();
  const paras = String(s.history).split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);

  return (
    <>
      <div className="page-head">
        <div className="container">
          <h1>About {s.schoolName}</h1>
          <p className="lead">{s.motto}. Established on 11th June, 2016.</p>
        </div>
      </div>

      <section className="section">
        <div className="container split">
          <div className="prose">
            <h2>Our history</h2>
            {paras.map((p, i) => (<p key={i}>{p}</p>))}
          </div>
          <img src={s.aboutImage} alt="Learners reading in a school library" className="photo" loading="lazy" width="1100" height="620" />
        </div>
      </section>

      <section className="section section-light">
        <div className="container grid g2">
          <div className="card mv-card"><h2>Our mission</h2><p>{s.mission}</p></div>
          <div className="card mv-card gold"><h2>Our vision</h2><p>{s.vision}</p></div>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div className="motto-banner">
            <span className="small">Our motto</span>
            <strong>{s.motto}</strong>
          </div>
          <div className="grid g2" style={{ marginTop: 24 }}>
            <div className="card"><h3>Educational philosophy</h3><p>{s.philosophy}</p></div>
            <div className="card"><h3>Academic approach</h3><p>{s.approach}</p></div>
          </div>
        </div>
      </section>

      <section className="section section-light">
        <div className="container split">
          <img src={s.proprietorsPhoto} alt={`${s.proprietorName} and ${s.proprietressName}`} className="photo portrait" loading="lazy" width="640" height="854" />
          <div>
            <h2>Meet the proprietors</h2>
            <div className="prop-list">
              <div><strong>{s.proprietorName}</strong><span>{s.proprietorTitle}</span></div>
              <div><strong>{s.proprietressName}</strong><span>{s.proprietressTitle}</span></div>
            </div>
            {s.proprietorsMessage ? <p style={{ marginTop: 16 }}>{s.proprietorsMessage}</p> : null}
            <p style={{ marginTop: 20 }}><Link href="/admissions" className="btn btn-primary">Admission enquiry</Link></p>
          </div>
        </div>
      </section>
    </>
  );
}
