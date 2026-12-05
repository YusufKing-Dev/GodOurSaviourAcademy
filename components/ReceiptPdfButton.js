'use client';

import { useState } from 'react';
import { NAVY, GOLD, GOLD_DK, INK, MUTED, TINT, LINE, imageData, drawStamp } from '@/lib/pdfKit';

const money = (n) => 'NGN ' + Number(n || 0).toLocaleString('en-NG');
const longDate = (iso) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

// Official receipt, A5. Cancelled receipts are clearly marked and keep their number.
async function buildReceiptPdf(d) {
  const { jsPDF } = await import('jspdf');
  const autoTable = (await import('jspdf-autotable')).default;
  const doc = new jsPDF({ unit: 'pt', format: 'a5' });
  const W = 419.53, H = 595.28, M = 30;
  doc.setProperties({ title: `Receipt ${d.receiptNo}` });
  const [logo, stamp] = await Promise.all([d.logo ? imageData(d.logo) : null, d.stamp ? imageData(d.stamp) : null]);

  // border
  doc.setDrawColor(...NAVY); doc.setLineWidth(1.2); doc.rect(12, 12, W - 24, H - 24);
  doc.setDrawColor(...GOLD); doc.setLineWidth(0.6); doc.rect(15.5, 15.5, W - 31, H - 31);

  // header
  let y = 30;
  let textLeft = M;
  if (logo) {
    const k = Math.min(56 / logo.w, 56 / logo.h);
    doc.addImage(logo.data, 'PNG', M, y, logo.w * k, logo.h * k);
    textLeft = M + 56 + 10;
  }
  const avail = W - M - textLeft, cx = textLeft + avail / 2;
  doc.setFont('helvetica', 'bold'); let fs = 15; doc.setFontSize(fs);
  while (doc.getTextWidth(d.schoolName.toUpperCase()) > avail && fs > 8) { fs -= 0.5; doc.setFontSize(fs); }
  doc.setTextColor(...NAVY); doc.text(d.schoolName.toUpperCase(), cx, y + 16, { align: 'center' });
  let ty = y + 16;
  if (d.motto) { doc.setFont('helvetica', 'italic'); doc.setFontSize(9); doc.setTextColor(...GOLD_DK); ty += 12; doc.text(`"${d.motto}"`, cx, ty, { align: 'center' }); }
  doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(...MUTED);
  doc.splitTextToSize(d.address || '', avail).slice(0, 2).forEach((l) => { ty += 9.5; doc.text(l, cx, ty, { align: 'center' }); });
  if (d.phones) { ty += 9.5; doc.text(doc.splitTextToSize(`Tel: ${d.phones}`, avail)[0], cx, ty, { align: 'center' }); }
  y = Math.max(y + (logo ? 56 : 0), ty) + 10;
  doc.setFillColor(...GOLD); doc.rect(M, y, W - 2 * M, 2.5, 'F');
  doc.setFillColor(...NAVY); doc.rect(M, y + 3.5, W - 2 * M, 0.8, 'F');
  y += 14;

  // title band
  doc.setFillColor(...NAVY); doc.roundedRect(M, y, W - 2 * M, 24, 3, 3, 'F');
  doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.setTextColor(255, 255, 255);
  doc.text('OFFICIAL RECEIPT', M + 10, y + 16);
  doc.setTextColor(...GOLD); doc.text(d.receiptNo, W - M - 10, y + 16, { align: 'right' });
  y += 36;

  // details
  const field = (label, value, x, fy, w) => {
    doc.setFont('helvetica', 'bold'); doc.setFontSize(6.5); doc.setTextColor(...MUTED); doc.text(label.toUpperCase(), x, fy);
    doc.setTextColor(...INK); let s = 10; doc.setFont('helvetica', 'bold'); doc.setFontSize(s);
    const t = String(value || '-');
    while (doc.getTextWidth(t) > w && s > 6.5) { s -= 0.5; doc.setFontSize(s); }
    doc.text(t, x, fy + 11);
  };
  const half = (W - 2 * M - 10) / 2, x2 = M + half + 10;
  field('Received from', d.student.name, M, y, W - 2 * M); y += 28;
  field('Admission number', d.student.admissionNo, M, y, half); field('Class', d.student.className, x2, y, half); y += 28;
  field('Branch', d.student.branchName, M, y, half); field('Date received', longDate(d.paidAt), x2, y, half); y += 28;
  field('Payment method', d.method, M, y, half); field('Reference', d.reference || '-', x2, y, half); y += 32;

  // what it paid for
  autoTable(doc, {
    startY: y,
    head: [['Payment for', 'Amount']],
    body: [...d.lines.map((l) => [`School fees: ${l.label}`, money(l.amount)]), ['Total received', money(d.amount)]],
    theme: 'grid',
    styles: { font: 'helvetica', fontSize: 9, cellPadding: 5, textColor: INK, lineColor: LINE, lineWidth: 0.5 },
    headStyles: { fillColor: NAVY, textColor: 255 },
    columnStyles: { 1: { halign: 'right', cellWidth: 100 } },
    didParseCell: (h) => { if (h.section === 'body' && h.row.index === d.lines.length) { h.cell.styles.fontStyle = 'bold'; h.cell.styles.fillColor = TINT; } },
    margin: { left: M, right: M },
  });
  y = doc.lastAutoTable.finalY + 14;

  doc.setFillColor(...TINT); doc.setDrawColor(...LINE); doc.roundedRect(M, y, W - 2 * M, 26, 4, 4, 'FD');
  doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(...NAVY);
  doc.text('Balance outstanding after this payment', M + 10, y + 16);
  doc.text(d.balanceAfter > 0 ? money(d.balanceAfter) : 'Nil', W - M - 10, y + 16, { align: 'right' });
  y += 40;
  if (d.note) { doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(...MUTED); doc.text(doc.splitTextToSize(`Note: ${d.note}`, W - 2 * M).slice(0, 2), M, y); y += 22; }

  // signature + stamp
  const sy = Math.max(y + 16, H - 120);
  doc.setDrawColor(...MUTED); doc.setLineWidth(0.6); doc.line(M, sy + 30, M + 150, sy + 30);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); doc.setTextColor(...MUTED);
  doc.text(d.recordedBy ? `Received by: ${d.recordedBy}` : 'Received by', M, sy + 41);
  drawStamp(doc, stamp, W - M - 90, sy - 14, 84);
  doc.setFontSize(6.5);
  doc.text('This receipt was generated by the school system and is valid with the school stamp.', W / 2, H - 26, { align: 'center' });

  // cancelled marking
  if (d.cancelled) {
    doc.setGState(new doc.GState({ opacity: 0.16 }));
    doc.setFont('helvetica', 'bold'); doc.setFontSize(64); doc.setTextColor(180, 35, 24);
    doc.text('CANCELLED', W / 2, H / 2 + 40, { align: 'center', angle: 30 });
    doc.setGState(new doc.GState({ opacity: 1 }));
    doc.setFontSize(8); doc.setTextColor(180, 35, 24);
    doc.text(doc.splitTextToSize(`This receipt has been cancelled. Reason: ${d.cancelReason}`, W - 2 * M).slice(0, 2), M, H - 44);
  }
  return doc;
}

export default function ReceiptPdfButton({ data, label = 'Download receipt', className = 'btn btn-small btn-primary' }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function download() {
    setBusy(true); setError('');
    try {
      const doc = await buildReceiptPdf(data);
      doc.save(`Receipt-${data.receiptNo.replace(/[^a-zA-Z0-9]+/g, '-')}.pdf`);
    } catch (e) {
      console.error(e);
      setError('The receipt could not be created. Please try again.');
    } finally { setBusy(false); }
  }
  return (
    <>
      <button type="button" className={className + ' no-print'} onClick={download} disabled={busy}>{busy ? 'Preparing…' : label}</button>
      {error ? <span role="alert" style={{ marginLeft: 8, color: '#b42318' }}>{error}</span> : null}
    </>
  );
}
