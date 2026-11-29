// All files live in ONE private Supabase Storage bucket (SUPABASE_BUCKET).
// Folders inside it keep things organised:
//   site/...                     public website images (served through /media/...)
//   students/<id>/...            pupil passport photographs        (private)
//   teachers/<id>/...            teacher photographs                (private)
//   library/<branchId>/<classId>/<subjectId>/...   E-Library PDFs   (private)
// The browser never gets the service-role key. Private files are only ever
// reached through short-lived signed links created AFTER a server-side check.
import { randomUUID } from 'crypto';
import { createClient } from '@supabase/supabase-js';

export const BUCKET = () => process.env.SUPABASE_BUCKET || 'gosa-files';
export const MAX_PDF_MB = () => Math.max(1, Number(process.env.MAX_PDF_MB) || 20);
export const MAX_IMAGE_MB = 4;

const IMAGE_TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

let client;
export function storage() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error('File storage is not set up yet. Add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in the environment variables.');
  }
  if (!client) client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return client.storage.from(BUCKET());
}

const safeSegment = (s) => String(s || '').replace(/[^a-zA-Z0-9_-]/g, '');

// Checks the real bytes of an image, not just what the browser claims.
export function sniffImage(buf) {
  if (buf.length > 12 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length > 12 && buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.length > 12 && buf.slice(0, 4).toString('latin1') === 'RIFF' && buf.slice(8, 12).toString('latin1') === 'WEBP') return 'image/webp';
  return null;
}

export const isPdfBuffer = (buf) => buf.length > 8 && buf.slice(0, 5).toString('latin1') === '%PDF-';

// Uploads an image after checking its size and real file type. Returns the storage path.
export async function putImage(file, folder) {
  if (!file || typeof file === 'string' || !file.size) throw new Error('Choose an image first.');
  if (file.size > MAX_IMAGE_MB * 1024 * 1024) throw new Error(`The image is too large. Please choose one under ${MAX_IMAGE_MB} MB.`);
  const buf = Buffer.from(await file.arrayBuffer());
  const type = sniffImage(buf);
  if (!type || !IMAGE_TYPES[type]) throw new Error('Please choose a JPG, PNG or WebP image.');
  const path = `${folder.split('/').map(safeSegment).filter(Boolean).join('/')}/${Date.now()}-${randomUUID()}.${IMAGE_TYPES[type]}`;
  const { error } = await storage().upload(path, buf, { contentType: type, upsert: false, cacheControl: '31536000' });
  if (error) throw new Error('Upload failed: ' + error.message);
  return path;
}

// Public website images: stored under site/ and shown through /media/site/...
export async function uploadSiteImage(file, folder = 'general') {
  const path = await putImage(file, `site/${safeSegment(folder) || 'general'}`);
  return '/media/' + path;
}

export async function removeObjects(paths) {
  const list = (Array.isArray(paths) ? paths : [paths]).filter(Boolean);
  if (!list.length) return;
  try { await storage().remove(list); } catch (e) { console.error('storage remove failed', e); }
}

export async function signedUrl(path, seconds = 120, download) {
  const opts = download ? { download: download === true ? true : download } : undefined;
  const { data, error } = await storage().createSignedUrl(path, seconds, opts);
  if (error || !data?.signedUrl) return null;
  return data.signedUrl;
}

// Library PDF path. The folder encodes branch/class/subject for tidiness only;
// authorisation always comes from the database record, never from the path.
export const libraryPath = (branchId, classId, subjectId) =>
  `library/${safeSegment(branchId)}/${safeSegment(classId)}/${safeSegment(subjectId)}/${Date.now()}-${randomUUID()}.pdf`;

// Step 1 of a direct browser upload: returns a one-time signed upload token.
export async function createPdfUpload(path) {
  const { data, error } = await storage().createSignedUploadUrl(path);
  if (error || !data) throw new Error('Could not start the upload: ' + (error?.message || 'unknown error'));
  return { path: data.path || path, token: data.token };
}

// Step 2: after the browser has uploaded, re-check the real file on the server.
export async function verifyPdf(path) {
  const { data, error } = await storage().download(path);
  if (error || !data) return { ok: false, error: 'The uploaded file could not be found. Please try again.' };
  const buf = Buffer.from(await data.arrayBuffer());
  const max = MAX_PDF_MB() * 1024 * 1024;
  if (buf.length > max) return { ok: false, error: `The file is too large. The limit is ${MAX_PDF_MB()} MB.`, size: buf.length };
  if (!isPdfBuffer(buf)) return { ok: false, error: 'That file is not a real PDF document.', size: buf.length };
  return { ok: true, size: buf.length };
}
