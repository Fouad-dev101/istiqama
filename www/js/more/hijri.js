// Hijri (Umm al-Qura via Intl) with a manual day offset for moon-sighting differences. Pure functions.
import { civil, key, parseKey, addDays, daysBetween } from '../salah/engine.js';
const fmt = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { timeZone: 'UTC', year: 'numeric', month: 'numeric', day: 'numeric' });
const cache = new Map();
/** Hijri date of the civil date key `k` (already in the user's tz), shifted by `off` days. */
export function hijriOf(k, off = 0) {
  const kk = off ? addDays(k, off) : k; let v = cache.get(kk);
  if (!v) { const { y, m, d } = parseKey(kk), p = {}; for (const x of fmt.formatToParts(new Date(Date.UTC(y, m - 1, d, 12)))) p[x.type] = x.value; v = { y: +p.year, m: +p.month, d: +p.day }; cache.set(kk, v) }
  return v;
}
const ord = h => h.y * 354.367 + (h.m - 1) * 29.53 + h.d;
/** Civil date key of a Hijri date (searches near an approximate position), shifted back by `off`. */
export function hijriToKey(hy, hm, hd, off = 0) {
  let g = addDays('2025-06-27', Math.round((hy - 1447) * 354.367 + (hm - 1) * 29.53 + hd - 1));
  const target = hy * 354.367 + (hm - 1) * 29.53 + hd;
  for (let i = 0; i < 12; i++) { const h = hijriOf(g), d = Math.round(target - ord(h)); if (!d) break; g = addDays(g, Math.sign(d) * Math.min(Math.abs(d), 20)) }
  for (let i = 0; i < 6; i++) { const h = hijriOf(g); if (h.y === hy && h.m === hm && h.d === hd) return addDays(g, -off); g = addDays(g, ord(h) < target ? 1 : -1) }
  return null;
}
export function monthLength(hy, hm) { const a = hijriToKey(hy, hm, 1), b = hm === 12 ? hijriToKey(hy + 1, 1, 1) : hijriToKey(hy, hm + 1, 1); return daysBetween(a, b) }
export const OCCASIONS = [[1, 1, 'newYear'], [10, 1, 'ashura'], [1, 9, 'ramadanStart'], [1, 10, 'eidFitr'], [9, 12, 'arafah'], [10, 12, 'eidAdha']].map(([m, d, id]) => ({ m, d, id }));
export function occasionOn(h) { return OCCASIONS.find(o => o.m === h.m && o.d === h.d && !(o.id === 'ramadanStart' && false)) }
// occasions are listed as [hijriMonth, hijriDay]; fix ordering above
export function occasionFor(h) { const t = { '1-1': 'newYear', '1-10': 'ashura', '9-1': 'ramadanStart', '10-1': 'eidFitr', '12-9': 'arafah', '12-10': 'eidAdha' }; return t[h.m + '-' + h.d] || null }
/** Next 1 Ramadan on or after `todayKey` (or the current Ramadan if we are inside it). */
export function ramadanInfo(todayKey, off = 0) {
  const h = hijriOf(todayKey, off);
  if (h.m === 9) { const start = hijriToKey(h.y, 9, 1, off); return { inRamadan: true, day: h.d, start, year: h.y, length: monthLength(h.y, 9) } }
  const y = h.m < 9 ? h.y : h.y + 1, start = hijriToKey(y, 9, 1, off);
  return { inRamadan: false, start, year: y, daysUntil: daysBetween(todayKey, start), length: monthLength(y, 9) };
}
export const gregToHijri = (k, off = 0) => hijriOf(k, off);
