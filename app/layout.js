import './globals.css';
import './extra.css';
import { Fraunces, Nunito_Sans } from 'next/font/google';
import Script from 'next/script';
import { getSettings } from '@/lib/settings';
import { siteUrl } from '@/lib/seo';

const fraunces = Fraunces({ subsets: ['latin'], variable: '--font-fraunces', display: 'swap' });
const nunito = Nunito_Sans({ subsets: ['latin'], variable: '--font-nunito', display: 'swap' });

export const dynamic = 'force-dynamic';

export async function generateMetadata() {
  const s = await getSettings();
  const desc = `${s.schoolName}: ${s.motto}. Creche, Kindergarten, Nursery, Primary, Junior and Senior Secondary education, Adult Education and vocational training.`;
  return {
    metadataBase: new URL(siteUrl()),
    title: {
      default: `${s.schoolName} | ${s.motto}`,
      template: `%s | ${s.schoolName}`,
    },
    description: desc,
    applicationName: s.schoolName,
    openGraph: {
      type: 'website', locale: 'en_NG', siteName: s.schoolName,
      images: [{ url: '/images/og.jpg', width: 1200, height: 630 }],
    },
    twitter: { card: 'summary_large_image' },
    icons: { icon: '/images/favicon.png', apple: '/images/apple-touch-icon.png' },
    robots: { index: true, follow: true },
    verification: process.env.GOOGLE_SITE_VERIFICATION ? { google: process.env.GOOGLE_SITE_VERIFICATION } : undefined,
  };
}

export default async function RootLayout({ children }) {
  const ga = /^G-[A-Z0-9]+$/i.test(process.env.NEXT_PUBLIC_GA_ID || '') ? process.env.NEXT_PUBLIC_GA_ID : null;
  return (
    <html lang="en" className={`${fraunces.variable} ${nunito.variable}`}>
      <body>
        {children}
        {ga && (
          <>
            <Script src={`https://www.googletagmanager.com/gtag/js?id=${ga}`} strategy="afterInteractive" />
            <Script id="ga" strategy="afterInteractive">
              {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${ga}');`}
            </Script>
          </>
        )}
      </body>
    </html>
  );
}