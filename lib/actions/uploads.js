'use server';

import { requireUser } from '@/lib/auth';
import { uploadSiteImage, putImage } from '@/lib/storage';
import { ok, fail } from '@/lib/utils';

// Public website images (gallery, banners, programmes). Administrator only.
export async function uploadImageAction(formData) {
  await requireUser('ADMIN');
  const file = formData.get('file');
  if (!file || typeof file === 'string' || !file.size) return fail('Choose an image first.');
  try {
    const url = await uploadSiteImage(file, String(formData.get('folder') || 'general'));
    return ok('Image uploaded.', { url });
  } catch (e) {
    return fail(e.message || 'Upload failed.');
  }
}

// Passport photographs of pupils and teachers go to the PRIVATE part of the bucket.
// They are shown only through /api/photo, after a permission check.
export async function uploadPersonPhoto(formData) {
  await requireUser('ADMIN');
  const kind = formData.get('kind') === 'teachers' ? 'teachers' : 'students';
  const file = formData.get('file');
  if (!file || typeof file === 'string' || !file.size) return fail('Choose a photograph first.');
  try {
    const path = await putImage(file, kind);
    return ok('Photograph uploaded. Remember to save the form.', { path });
  } catch (e) {
    return fail(e.message || 'Upload failed.');
  }
}
