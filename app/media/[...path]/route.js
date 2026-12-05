import { NextResponse } from 'next/server';
import { signedUrl } from '@/lib/storage';

// Public website images only. Anything outside the site/ folder (pupil photos,
// library PDFs) is refused here, so this route can never leak private files.
export const dynamic = 'force-dynamic';

export async function GET(_req, { params }) {
  const path = (params.path || []).join('/');
  if (!path.startsWith('site/') || path.includes('..') || path.length > 300) {
    return new NextResponse('Not found', { status: 404 });
  }
  let url = null;
  try { url = await signedUrl(path, 86400); } catch { url = null; }
  if (!url) return new NextResponse('Not found', { status: 404 });
  const res = NextResponse.redirect(url, 302);
  res.headers.set('Cache-Control', 'public, max-age=3600, s-maxage=3600');
  return res;
}
