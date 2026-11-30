'use client';

import { useState } from 'react';

const NAVY = [6, 27, 89];
const GOLD = [245, 196, 0];
const GOLD_DK = [138, 106, 0];
const INK = [30, 35, 50];
const MUTED = [105, 112, 130];
const TINT = [243, 246, 252];
const LINE = [214, 220, 236];

// Reads an image and redraws it on a canvas so jsPDF always gets a PNG or JPEG
// (the school logo is a WebP). A failure just means "no image", never an error.
async function imageData(src, { cover, jpeg } = {}) {
  let objUrl;
  try {
    const res = await fetch(src);
    if (!res.ok) return null;
    const blob = await res.blob();
    if (!/^image\//.test(blob.type)) return null;
    objUrl = URL.createObjectURL(blob);
    const img = await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = reject;
      i.src = objUrl;
    });
    let sx = 0, sy = 0, sw = img.naturalWidth, sh = img.naturalHeight, cw, ch;
    if (cover) {
      [cw, ch] = cover;
      const ta = cw / ch, ia = sw / sh;
      if (ia > ta) { const nw = sh * ta; sx = (sw - nw) / 2; sw = nw; }
      else { const nh = sw / ta; sy = (sh - nh) * 0.2; sh = nh; } // keep the top, where faces are
    } else {
      const k = Math.min(1, 480 / Math.max(sw, sh));
      cw = Math.round(sw * k); ch = Math.round(sh * k);
    }
    const canvas = document.createElement('canvas');
    canvas.width = cw; canvas.height = ch;
    const ctx = canvas.getContext('2d');
    if (jpeg) { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cw, ch); }
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, cw, ch);
    return { data: canvas.toDataURL(jpeg ? 'image/jpeg' : 'image/png', 0.9), w: cw, h: ch };
  } catch {
    return null;
  } finally {
    if (objUrl) URL.revokeObjectURL(objUrl);
  }
}

function gradeColors(g) {
  const x = String(g || '').toUpperCase();
  if (x === 'A' || x === 'B') return { fill: [220, 242, 228], text: [20, 110, 60] };
  if (x === 'F') return { fill: [253, 226, 226], text: [170, 30, 30] };
  if (x) return { fill: [255, 243, 205], text: [140, 95, 0] };
  return null;
}

async function buildPdf(d) {
  const { jsPDF } = await import('jspdf');
  const autoTable = (await import('jspdf-autotable')).default;
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const W = 595.28, H = 841.89, M = 36;
  doc.setProperties({ title: `Report sheet - ${d.student.name} - ${d.term} ${d.session}` });

  const [logo, photo] = await Promise.all([
    d.logo ? imageData(d.logo) : null,
    d.student.photoUrl ? imageData(d.student.photoUrl, { cover: [222, 264], jpeg: true }) : null,
  ]);

  const fit = (text, size, maxW, style = 'bold') => {
    doc.setFont('helvetica', style);
    let s = size;
    doc.setFontSize(s);
    while (doc.getTextWidth(text) > maxW && s > 8) { s -= 0.5; doc.setFontSize(s); }
    return s;
  };

  // ---------------------------------------------------------------- header
  let y = 34;
  const logoBox = 74;
  let textLeft = M;
  if (logo) {
    const k = Math.min(logoBox / logo.w, logoBox / logo.h);
    doc.addImage(logo.data, 'PNG', M, y, logo.w * k, logo.h * k);
    textLeft = M + logoBox + 12;
  }
  const avail = W - M - textLeft;
  const cx = textLeft + avail / 2;
  doc.setTextColor(...NAVY);
  fit(d.schoolName.toUpperCase(), 21, avail);
  doc.text(d.schoolName.toUpperCase(), cx, y + 22, { align: 'center' });
  let ty = y + 22;
  if (d.motto) {
    doc.setFont('helvetica', 'italic'); doc.setFontSize(10.5); doc.setTextColor(...GOLD_DK);
    ty += 16; doc.text(`"${d.motto}"`, cx, ty, { align: 'center' });
  }
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(...MUTED);
  const addr = doc.splitTextToSize(d.address || '', avail).slice(0, 2);
  addr.forEach((l) => { ty += 11.5; doc.text(l, cx, ty, { align: 'center' }); });
  const contact = [d.phones ? `Tel: ${d.phones}` : '', d.website].filter(Boolean).join('   |   ');
  if (contact) { ty += 11.5; doc.text(doc.splitTextToSize(contact, avail)[0], cx, ty, { align: 'center' }); }

  y = Math.max(y + (logo ? logoBox : 0), ty) + 12;
  doc.setFillColor(...GOLD); doc.rect(M, y, W - 2 * M, 3, 'F');
  doc.setFillColor(...NAVY); doc.rect(M, y + 4.5, W - 2 * M, 1, 'F');
  y += 18;

  // ------------------------------------------------------------ title band
  doc.setFillColor(...NAVY);
  doc.roundedRect(M, y, W - 2 * M, 28, 4, 4, 'F');
  doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.setTextColor(255, 255, 255);
  doc.text('TERMINAL REPORT SHEET', M + 14, y + 18);
  doc.setTextColor(...GOLD);
  doc.text(`${d.session}  |  ${d.term}`.toUpperCase(), W - M - 14, y + 18, { align: 'right' });
  y += 40;

  // ----------------------------------------------------- student details box
  const boxH = 106;
  doc.setFillColor(...TINT); doc.setDrawColor(...LINE); doc.setLineWidth(0.8);
  doc.roundedRect(M, y, W - 2 * M, boxH, 5, 5, 'FD');
  const photoW = 72, photoH = 86;
  const px = W - M - 12 - photoW, py = y + (boxH - photoH) / 2;
  if (photo) {
    doc.addImage(photo.data, 'JPEG', px, py, photoW, photoH);
  } else {
    doc.setFillColor(225, 231, 247); doc.rect(px, py, photoW, photoH, 'F');
    doc.setFont('helvetica', 'bold'); doc.setFontSize(24); doc.setTextColor(...NAVY);
    doc.text(d.student.initials || '-', px + photoW / 2, py + photoH / 2 + 8, { align: 'center' });
  }
  doc.setDrawColor(...NAVY); doc.setLineWidth(1); doc.rect(px, py, photoW, photoH);

  const leftW = px - M - 12 - 14;
  const field = (label, value, x, fy, w) => {
    doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5); doc.setTextColor(...MUTED);
    doc.text(label.toUpperCase(), x, fy);
    doc.setTextColor(...INK);
    fit(String(value || '-'), 11, w);
    doc.text(String(value || '-'), x, fy + 13);
  };
  const x1 = M + 14, x2 = M + 14 + leftW / 2 + 6;
  field('Name', d.student.name, x1, y + 20, leftW);
  field('Admission no', d.student.admissionNo, x1, y + 52, leftW / 2 - 6);
  field('Class', d.student.className, x2, y + 52, leftW / 2 - 6);
  field('Branch', d.student.branchName, x1, y + 84, leftW / 2 - 6);
  field('Gender', d.student.gender, x2, y + 84, leftW / 2 - 6);
  y += boxH + 14;

  // --------------------------------------------------------- results table
  const hasTR = d.rows.some((r) => r.teacherRemark);
  const head = ['Subject', `CA (${d.limits.maxCA})`, `Exam (${d.limits.maxExam})`, `Total (${d.limits.maxTotal})`, 'Grade', 'Remark'];
  if (hasTR) head.push('Teacher remark');
  const dash = (v) => (v === null || v === undefined || v === '' ? '-' : String(v));
  autoTable(doc, {
    startY: y,
    head: [head],
    body: d.rows.map((r) => {
      const row = [r.subject, dash(r.ca), dash(r.exam), dash(r.total), dash(r.grade), dash(r.remark)];
      if (hasTR) row.push(dash(r.teacherRemark));
      return row;
    }),
    theme: 'grid',
    styles: { font: 'helvetica', fontSize: 9, cellPadding: { top: 5, bottom: 5, left: 6, right: 6 }, textColor: INK, lineColor: LINE, lineWidth: 0.5, valign: 'middle' },
    headStyles: { fillColor: NAVY, textColor: 255, fontStyle: 'bold', halign: 'center', lineColor: NAVY },
    alternateRowStyles: { fillColor: TINT },
    columnStyles: {
      0: { halign: 'left', fontStyle: 'bold' },
      1: { halign: 'center', cellWidth: 46 },
      2: { halign: 'center', cellWidth: 50 },
      3: { halign: 'center', cellWidth: 52, fontStyle: 'bold' },
      4: { halign: 'center', cellWidth: 40 },
      5: { halign: 'center', cellWidth: hasTR ? 62 : 90 },
      ...(hasTR ? { 6: { halign: 'left', cellWidth: 100 } } : {}),
    },
    margin: { left: M, right: M, top: 40, bottom: 50 },
    didParseCell: (h) => {
      if (h.section === 'body' && h.column.index === 4) {
        const c = gradeColors(h.cell.raw);
        if (c) { h.cell.styles.fillColor = c.fill; h.cell.styles.textColor = c.text; h.cell.styles.fontStyle = 'bold'; }
      }
    },
  });
  y = doc.lastAutoTable.finalY + 16;

  const ensure = (h) => { if (y + h > H - 54) { doc.addPage(); y = 40; } };

  // --------------------------------------------------------- summary boxes
  ensure(52);
  const gap = 8, bw = (W - 2 * M - 3 * gap) / 4;
  const og = d.overall && d.overall.grade ? d.overall : null;
  const boxes = [
    { v: String(d.subjects), l: 'Subjects offered' },
    { v: String(d.totalMarks), l: `Total marks (of ${d.subjects * d.limits.maxTotal})` },
    { v: String(d.average), l: 'Average score' },
    { v: og ? og.grade : '-', l: og ? `Overall grade: ${og.remark}` : 'Overall grade', hl: true },
  ];
  boxes.forEach((b, i) => {
    const bx = M + i * (bw + gap);
    if (b.hl) { doc.setFillColor(...NAVY); doc.setDrawColor(...NAVY); } else { doc.setFillColor(...TINT); doc.setDrawColor(...LINE); }
    doc.setLineWidth(0.8);
    doc.roundedRect(bx, y, bw, 46, 5, 5, 'FD');
    doc.setFont('helvetica', 'bold'); doc.setFontSize(17);
    doc.setTextColor(...(b.hl ? GOLD : NAVY));
    doc.text(b.v, bx + bw / 2, y + 20, { align: 'center' });
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5);
    doc.setTextColor(...(b.hl ? [255, 255, 255] : MUTED));
    doc.text(doc.splitTextToSize(b.l, bw - 10)[0], bx + bw / 2, y + 35, { align: 'center' });
  });
  y += 46 + 16;

  // ------------------------------------------------------------ grading key
  if (d.bands && d.bands.length) {
    ensure(66);
    autoTable(doc, {
      startY: y,
      head: [['Grading key', ...d.bands.map((b) => b.grade)]],
      body: [['Score', ...d.bands.map((b) => `${b.min} - ${b.max}`)], ['Meaning', ...d.bands.map((b) => b.remark)]],
      theme: 'grid',
      styles: { fontSize: 7.5, cellPadding: 3.5, halign: 'center', textColor: INK, lineColor: LINE, lineWidth: 0.5 },
      headStyles: { fillColor: [232, 237, 250], textColor: NAVY, fontStyle: 'bold' },
      columnStyles: { 0: { halign: 'left', fontStyle: 'bold', cellWidth: 62 } },
      margin: { left: M, right: M, top: 40, bottom: 50 },
    });
    y = doc.lastAutoTable.finalY + 16;
  }

  // --------------------------------------------------- remarks and signatures
  const remarkBox = (label, text, x, w) => {
    doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.setTextColor(...NAVY);
    doc.text(label.toUpperCase(), x, y);
    doc.setFillColor(255, 255, 255); doc.setDrawColor(...LINE); doc.setLineWidth(0.8);
    doc.roundedRect(x, y + 5, w, 58, 4, 4, 'FD');
    if (text) {
      doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); doc.setTextColor(...INK);
      doc.text(doc.splitTextToSize(text, w - 16).slice(0, 4), x + 8, y + 20);
    }
    doc.setDrawColor(...MUTED); doc.setLineWidth(0.6);
    doc.line(x, y + 88, x + w * 0.72, y + 88);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(...MUTED);
    doc.text('Signature and date', x, y + 98);
  };
  ensure(110);
  const rw = (W - 2 * M - 14) / 2;
  remarkBox('Class teacher\u2019s remark', d.classTeacherRemark, M, rw);
  remarkBox('Principal\u2019s remark', d.principalRemark, M + rw + 14, rw);

  // ----------------------------------- on every page: border, watermark, footer
  const pages = doc.getNumberOfPages();
  const printed = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setDrawColor(...NAVY); doc.setLineWidth(1.3); doc.rect(18, 18, W - 36, H - 36);
    doc.setDrawColor(...GOLD); doc.setLineWidth(0.6); doc.rect(22, 22, W - 44, H - 44);
    if (logo) {
      try {
        doc.setGState(new doc.GState({ opacity: 0.06 }));
        const k = Math.min(300 / logo.w, 300 / logo.h);
        doc.addImage(logo.data, 'PNG', (W - logo.w * k) / 2, (H - logo.h * k) / 2, logo.w * k, logo.h * k);
        doc.setGState(new doc.GState({ opacity: 1 }));
      } catch { /* watermark is optional */ }
    }
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(...MUTED);
    doc.text(d.schoolName + (d.website ? `  |  ${d.website}` : ''), M, H - 32);
    doc.text(`Printed ${printed}`, W / 2, H - 32, { align: 'center' });
    doc.text(`Page ${i} of ${pages}`, W - M, H - 32, { align: 'right' });
  }
  return doc;
}

export default function ReportPdfButton({ data, label = 'Download PDF', className = 'btn btn-primary btn-small' }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function download() {
    setBusy(true);
    setError('');
    try {
      const doc = await buildPdf(data);
      const safe = (t) => String(t).replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-+|-+$/g, '');
      doc.save(`Report-${safe(data.student.admissionNo)}-${safe(data.term)}-${safe(data.session)}.pdf`);
    } catch (e) {
      console.error(e);
      setError('The PDF could not be created. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" className={className + ' no-print'} onClick={download} disabled={busy}>
        {busy ? 'Preparing PDF…' : label}
      </button>
      {error ? <span className="no-print" role="alert" style={{ marginLeft: 10, color: '#b42318' }}>{error}</span> : null}
    </>
  );
}