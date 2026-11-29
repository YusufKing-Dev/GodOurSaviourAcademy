'use client';

import { useState } from 'react';
import { uploadPersonPhoto } from '@/lib/actions/uploads';

// Shrinks big phone photos before upload.
async function shrink(file, maxSide = 900) {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bmp.width * scale); canvas.height = Math.round(bmp.height * scale);
  canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return (await new Promise((res) => canvas.toBlob(res, 'image/jpeg', 0.85))) || file;
}

// Passport photograph for a pupil or teacher. Stored privately; `currentSrc` is the
// permission-checked /api/photo link of the saved photo (if any).
export default function PhotoField({ name = 'photoPath', kind, defaultPath = '', currentSrc = '', label = 'Passport photograph' }) {
  const [path, setPath] = useState(defaultPath || '');
  const [preview, setPreview] = useState(defaultPath ? currentSrc : '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  async function onFile(e) {
    const f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!f) return;
    setErr(''); setBusy(true);
    try {
      const blob = await shrink(f);
      const fd = new FormData();
      fd.set('file', new File([blob], 'photo.jpg', { type: blob.type }));
      fd.set('kind', kind);
      const r = await uploadPersonPhoto(fd);
      if (r && r.ok) { setPath(r.path); setPreview(URL.createObjectURL(blob)); }
      else setErr((r && r.error) || 'Upload failed.');
    } catch {
      setErr('Could not upload that photograph. Try a smaller JPG or PNG.');
    }
    setBusy(false);
  }

  return (
    <div className="field imgfield">
      <span className="lbl">{label}</span>
      <div className="imgprev round">{preview ? <img src={preview} alt="" /> : <span>No photo</span>}</div>
      <input type="hidden" name={name} value={path} readOnly />
      <div className="row">
        <label className="btn btn-small btn-outline">
          {busy ? 'Uploading…' : path ? 'Change photo' : 'Choose photo'}
          <input type="file" accept="image/png,image/jpeg,image/webp" onChange={onFile} hidden disabled={busy} />
        </label>
        {path && !busy && <button type="button" className="btn btn-small btn-ghost" onClick={() => { setPath(''); setPreview(''); }}>Remove</button>}
      </div>
      {err && <span className="inline-err" role="alert">{err}</span>}
    </div>
  );
}
