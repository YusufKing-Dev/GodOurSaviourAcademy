import { getSettings, phoneList, telHref } from '@/lib/settings';
import ActionForm from '@/components/ActionForm';
import HoneyFields from '@/components/HoneyFields';
import { submitContact } from '@/lib/actions/public';

export const metadata = {
  title: 'Contact us',
  description: 'Branch addresses, phone numbers and a contact form for God Our Saviour Academy.',
  alternates: { canonical: '/contact' },
};

import { getBranches } from '@/lib/branch';

export default async function Contact() {
  const s = await getSettings();
  const phones = phoneList(s);
  const branches = (await getBranches().catch(() => [])).filter((b) => b.active);

  return (
    <>
      <div className="page-head"><div className="container"><h1>Contact us</h1><p className="lead">We would be glad to hear from you.</p></div></div>
      <section className="section">
        <div className="container split" style={{ alignItems: 'start' }}>
          <div>
            <ul className="contact-list">
              {branches.map((b) => (
                <li key={b.id}>
                  <strong>{b.name}</strong>{b.address}
                  {b.address && (<><br /><a className="small" href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(b.address)}`} target="_blank" rel="noopener noreferrer">Get directions</a></>)}
                </li>
              ))}
              <li><strong>Phone</strong>{phones.map((p, i) => (<span key={p}>{i > 0 && ', '}<a href={telHref(p)}>{p}</a></span>))}</li>
              {s.email ? <li><strong>Email</strong><a href={`mailto:${s.email}`}>{s.email}</a></li> : null}
              {s.whatsapp ? <li><strong>WhatsApp</strong><a href={`https://wa.me/${s.whatsapp.replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer">Chat with the school</a></li> : null}
              {s.facebook ? <li><strong>Facebook</strong><a href={s.facebook} target="_blank" rel="noopener noreferrer">{s.facebook}</a></li> : null}
              {s.instagram ? <li><strong>Instagram</strong><a href={s.instagram} target="_blank" rel="noopener noreferrer">{s.instagram}</a></li> : null}
            </ul>
          </div>
          <div>
            <h2>Send us a message</h2>
            <ActionForm action={submitContact} submit="Send message" replaceOnSuccess className="form-grid">
              <HoneyFields />
              <label className="field"><span className="lbl req">Your name</span><input name="name" required minLength={2} maxLength={100} autoComplete="name" /></label>
              <label className="field"><span className="lbl req">Email</span><input name="email" type="email" required autoComplete="email" /></label>
              <label className="field"><span className="lbl">Phone (optional)</span><input name="phone" type="tel" inputMode="tel" autoComplete="tel" /></label>
              <label className="field"><span className="lbl">Subject (optional)</span><input name="subject" maxLength={150} /></label>
              <label className="field"><span className="lbl req">Message</span><textarea name="message" required minLength={10} maxLength={3000} rows={5} /></label>
            </ActionForm>
          </div>
        </div>
      </section>
      {branches.filter((b) => b.address).length > 0 && (
        <section className="section section-light">
          <div className="container grid g2">
            {branches.filter((b) => b.address).map((b) => (
              <div key={b.id}>
                <h3>{b.name}</h3>
                <iframe className="map" title={`Map of ${b.name}`} src={`https://www.google.com/maps?q=${encodeURIComponent(b.address)}&output=embed`} loading="lazy" referrerPolicy="no-referrer-when-downgrade" />
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
