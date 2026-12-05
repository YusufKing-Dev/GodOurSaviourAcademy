'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';
import { prepareMaterialUpload, createMaterial, updateMaterial } from '@/lib/actions/library';

const MAX_MB = Number(process.env.NEXT_PUBLIC_MAX_PDF_MB) || 20;

// Upload / edit one learning material. The PDF goes straight from the browser to
// storage with a one-time permission from the server (so big files work on
// Vercel), then the server re-checks the real file before saving the record.
// targets: [{ classId, label, subjects: [{ id, name }] }]
export default function MaterialForm({ scope, targets, material, onDone }) {
  const editing = !!material;
  const [classId, setClassId] = useState(material?.classId || (targets.length === 1 ? targets[0].classId : ''));
  const [subjectId, setSubjectId] = useState(material?.subjectId || '');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const [nonce, setNonce] = useState(0);
  const router = useRouter();
  const target = targets.find((t) => t.classId === classId);

  async function onSubmit(e) {
    e.preventDefault();
    if (busy) return;
    const form = e.currentTarget;
    const fd = new FormData(form);
    const file = form.elements.file?.files?.[0];
    setMsg(null);

    if (!editing && !file) return setMsg({ ok: false, error: 'Choose a PDF file.' });
    if (file) {
      if (!/\.pdf$/i.test(file.name) || (file.type && file.type !== 'application/pdf')) return setMsg({ ok: false, error: 'Only PDF files are accepted.' });
      if (file.size > MAX_MB * 1024 * 1024) return setMsg({ ok: false, error: `The file is too large. The limit is ${MAX_MB} MB.` });
    }
    setBusy(true);
    try {
      fd.delete('file');
      fd.set('classId', classId); fd.set('subjectId', subjectId);
      if (file) {
        const prep = await prepareMaterialUpload(scope, classId, subjectId, file.size);
        if (!prep.ok) { setBusy(false); return setMsg(prep); }
        const supa = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false } });
        const { error } = await supa.storage.from(process.env.NEXT_PUBLIC_SUPABASE_BUCKET || 'gosa-files').uploadToSignedUrl(prep.path, prep.token, file, { contentType: 'application/pdf' });
        if (error) { setBusy(false); return setMsg({ ok: false, error: 'The upload failed: ' + error.message }); }
        fd.set('filePath', prep.path); fd.set('fileName', file.name);
      }
      const r = editing ? await updateMaterial(scope, material.id, fd) : await createMaterial(scope, fd);
      setMsg(r);
      if (r.ok) {
        if (!editing) { setNonce((n) => n + 1); setSubjectId(''); }
        router.refresh();
        if (onDone) onDone();
      }
    } catch (err) {
      setMsg({ ok: false, error: 'Something went wrong. Please check your connection and try again.' });
    }
    setBusy(false);
  }

  return (
    <form onSubmit={onSubmit} key={nonce} className={busy ? 'is-pending' : ''}>
      {msg && !msg.ok && <div className="notice err" role="alert">{msg.error}</div>}
      {msg && msg.ok && <div className="notice ok" role="status">{msg.message}</div>}
      <div className="form-grid two">
        {!editing && (
          <>
            <label className="field"><span className="lbl req">Class</span>
              <select value={classId} onChange={(e) => { setClassId(e.target.value); setSubjectId(''); }} required>
                <option value="" disabled>Select a class</option>
                {targets.map((t) => (<option key={t.classId} value={t.classId}>{t.label}</option>))}
              </select>
            </label>
            <label className="field"><span className="lbl req">Subject</span>
              <select value={subjectId} onChange={(e) => setSubjectId(e.target.value)} required disabled={!target}>
                <option value="" disabled>{target ? 'Select a subject' : 'Choose a class first'}</option>
                {(target?.subjects || []).map((s) => (<option key={s.id} value={s.id}>{s.name}</option>))}
              </select>
            </label>
          </>
        )}
        <label className="field span2"><span className="lbl req">Title</span><input name="title" required minLength={3} maxLength={150} defaultValue={material?.title || ''} /></label>
        <label className="field span2"><span className="lbl">Description</span><textarea name="description" rows={3} maxLength={1000} defaultValue={material?.description || ''} /></label>
        <label className="field span2"><span className={'lbl' + (editing ? '' : ' req')}>{editing ? 'Replace the PDF (optional)' : 'PDF file'}</span>
          <input name="file" type="file" accept="application/pdf,.pdf" />
          <span className="help">PDF only, up to {MAX_MB} MB.</span>
        </label>
        <label className="check span2"><input type="checkbox" name="published" defaultChecked={editing ? material.published : true} /> Published (pupils in this class can see it)</label>
        <button type="submit" className="btn btn-primary" disabled={busy} style={{ justifySelf: 'start' }}>{busy ? 'Uploading…' : editing ? 'Save changes' : 'Upload material'}</button>
      </div>
    </form>
  );
}
