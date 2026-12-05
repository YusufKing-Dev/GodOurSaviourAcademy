// Shared by the report-sheet and receipt PDFs (runs in the browser).
export const NAVY = [6, 27, 89];
export const GOLD = [245, 196, 0];
export const GOLD_DK = [138, 106, 0];
export const INK = [30, 35, 50];
export const MUTED = [105, 112, 130];
export const TINT = [243, 246, 252];
export const LINE = [214, 220, 236];

// Reads an image and redraws it on a canvas so jsPDF always gets a PNG or JPEG
// (the school logo is a WebP). A failure just means "no image", never an error.
export async function imageData(src, { cover, jpeg } = {}) {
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


// Draws the school stamp (if one was uploaded) at x, y, no bigger than `size` points.
// The stamp is slightly transparent so writing underneath stays readable.
export function drawStamp(doc, stamp, x, y, size) {
  if (!stamp) return;
  try {
    const k = Math.min(size / stamp.w, size / stamp.h);
    doc.setGState(new doc.GState({ opacity: 0.88 }));
    doc.addImage(stamp.data, 'PNG', x + (size - stamp.w * k) / 2, y + (size - stamp.h * k) / 2, stamp.w * k, stamp.h * k);
    doc.setGState(new doc.GState({ opacity: 1 }));
  } catch { /* a stamp that cannot be drawn is simply left out */ }
}
