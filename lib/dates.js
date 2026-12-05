// "2026-11-28" -> a Date at UTC midnight (the attendance date column is a plain DATE)
export function parseDay(v) {
  const s = String(v || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const d = new Date(s + 'T00:00:00.000Z');
  return Number.isNaN(d.getTime()) ? null : d;
}
// Today's date in Nigerian time (UTC+1, no daylight saving)
export const todayLagos = () => new Date(Date.now() + 3600000).toISOString().slice(0, 10);
