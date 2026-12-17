// Loads the verified Quran dataset lazily (Arabic first, translations on demand) and offers search.
import { SURAH_COUNT } from './meta.js';
const cache = {}; let manifestP = null;
async function j(f) { const r = await fetch(new URL('../../data/quran/' + f, import.meta.url)); if (!r.ok) throw new Error('quran data ' + f + ' ' + r.status); return r.json() }
export const loadArabic = () => cache.ar || (cache.ar = j('quran.ar.json').then(d => { if (d.surahs.length !== SURAH_COUNT) throw new Error('corrupt quran data'); return d }));
export const loadTrans = l => cache[l] || (cache[l] = j(`quran.${l}.json`));
export const loadManifest = () => manifestP || (manifestP = j('manifest.json'));
/** global ayah index 1..6236 <-> (s,a) */
export function indexer(ar) { const starts = []; let n = 0; for (const s of ar.surahs) { starts.push(n); n += s.n } return { total: n, starts, idx: (s, a) => starts[s - 1] + a, ref: i => { let s = ar.surahs.length; while (starts[s - 1] >= i) s--; return { s, a: i - starts[s - 1] } } } }
export const norm = t => t.normalize('NFKD').replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640\u200c-\u200f]/g, '').replace(/[ٱأإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ئ/g, 'ي').replace(/ؤ/g, 'و').replace(/ة/g, 'ه').replace(/ء/g, '').replace(/\s+/g, ' ').trim();
/** query: "2:255", "2 255", surah number/name, or free text (translation / Arabic). */
export async function search(q, lang, limit = 40) {
  q = q.trim(); if (!q) return { surahs: [], ayahs: [] };
  const ar = await loadArabic(), out = { surahs: [], ayahs: [] }, ql = q.toLowerCase();
  const m = q.match(/^(\d{1,3})\s*[:\s.]\s*(\d{1,3})$/);
  if (m) { const s = +m[1], a = +m[2]; if (s >= 1 && s <= 114 && a >= 1 && a <= ar.surahs[s - 1].n) out.ayahs.push({ s, a }); return out }
  if (/^\d{1,3}$/.test(q)) { const s = +q; if (s >= 1 && s <= 114) out.surahs.push(s); return out }
  const tr = await loadTrans(lang === 'fr' ? 'fr' : 'en'), nq = norm(q), isAr = /[\u0600-\u06FF]/.test(q);
  ar.surahs.forEach((s, i) => { if (s.tr.toLowerCase().includes(ql) || tr.names[i].toLowerCase().includes(ql) || norm(s.ar).includes(nq)) out.surahs.push(s.id) });
  if (q.length >= 3) for (const s of ar.surahs) for (let i = 0; i < s.n; i++) {
    if (out.ayahs.length >= limit) break;
    if (isAr ? norm(s.v[i]).includes(nq) : tr.v[s.id - 1][i].toLowerCase().includes(ql)) out.ayahs.push({ s: s.id, a: i + 1 });
  }
  return out;
}
