// Data model, defaults, validation (for stored AND imported data) and legacy (v0.1.x) conversion.
import { PRAYERS, METHODS, deviceTz } from '../salah/engine.js';
export const SCHEMA = 2;
export const RECITERS = [['Alafasy_128kbps', 'Mishary Alafasy'], ['Abdul_Basit_Murattal_192kbps', 'Abdul Basit (Murattal)'], ['Husary_128kbps', 'Mahmoud Khalil Al-Husary'], ['Minshawy_Murattal_128kbps', 'Mohamed Siddiq Al-Minshawi (Murattal)'], ['Abu_Bakr_Ash-Shaatree_128kbps', 'Abu Bakr Ash-Shaatree']];
const RECITER_IDS = RECITERS.map(r => r[0]);
// Order of the first 12 matches the v0.1 city list so legacy indexes still map correctly.
export const CITIES = [
  ['Al Hoceima', 35.2517, -3.9372, 'Africa/Casablanca'], ['Rabat', 34.0209, -6.8416, 'Africa/Casablanca'], ['Casablanca', 33.5731, -7.5898, 'Africa/Casablanca'],
  ['Fes', 34.0331, -5.0003, 'Africa/Casablanca'], ['Marrakech', 31.6295, -7.9811, 'Africa/Casablanca'], ['Paris', 48.8566, 2.3522, 'Europe/Paris'],
  ['London', 51.5074, -0.1278, 'Europe/London'], ['Cairo', 30.0444, 31.2357, 'Africa/Cairo'], ['Makkah', 21.3891, 39.8579, 'Asia/Riyadh'],
  ['Istanbul', 41.0082, 28.9784, 'Europe/Istanbul'], ['New York', 40.7128, -74.006, 'America/New_York'], ['Jakarta', -6.2088, 106.8456, 'Asia/Jakarta'],
  ['Tangier', 35.7595, -5.834, 'Africa/Casablanca'], ['Nador', 35.1681, -2.9335, 'Africa/Casablanca'], ['Madinah', 24.4686, 39.6142, 'Asia/Riyadh'],
  ['Dubai', 25.2048, 55.2708, 'Asia/Dubai'], ['Algiers', 36.7538, 3.0588, 'Africa/Algiers'], ['Tunis', 36.8065, 10.1815, 'Africa/Tunis'],
  ['Madrid', 40.4168, -3.7038, 'Europe/Madrid'], ['Brussels', 50.8503, 4.3517, 'Europe/Brussels'], ['Amsterdam', 52.3676, 4.9041, 'Europe/Amsterdam'],
  ['Berlin', 52.52, 13.405, 'Europe/Berlin'], ['Toronto', 43.6532, -79.3832, 'America/Toronto'], ['Montreal', 45.5017, -73.5673, 'America/Toronto'],
  ['Kuala Lumpur', 3.139, 101.6869, 'Asia/Kuala_Lumpur'], ['Karachi', 24.8607, 67.0011, 'Asia/Karachi'], ['Riyadh', 24.7136, 46.6753, 'Asia/Riyadh']
];
export const TASBIH_PRESETS = [
  { id: 'subhanallah', ar: 'سُبْحَانَ ٱللَّٰهِ', tr: 'SubhanAllah', target: 33 }, { id: 'alhamdulillah', ar: 'ٱلْحَمْدُ لِلَّٰهِ', tr: 'Alhamdulillah', target: 33 },
  { id: 'allahuakbar', ar: 'ٱللَّٰهُ أَكْبَرُ', tr: 'Allahu Akbar', target: 33 }, { id: 'lailaha', ar: 'لَا إِلَٰهَ إِلَّا ٱللَّٰهُ', tr: 'La ilaha illa Allah', target: 100 },
  { id: 'istighfar', ar: 'أَسْتَغْفِرُ ٱللَّٰهَ', tr: 'Astaghfirullah', target: 100 }
];
export function defaults() {
  const L = (typeof navigator !== 'undefined' && navigator.language || 'en').slice(0, 2), c = CITIES[0];
  return {
    meta: { schema: SCHEMA, lastOpen: 0, created: 0, migratedFrom: '' },
    profile: { name: '', onboarded: false },
    loc: { ci: 0, name: c[0], lat: c[1], lng: c[2], tz: c[3] },
    set: {
      lang: L === 'ar' || L === 'fr' ? L : 'en', theme: 'auto', method: 'MWL', asr: 1, adj: [0, 0, 0, 0, 0], hijriOffset: 0,
      rem: { on: false, atTime: true, lead: 10, per: [1, 1, 1, 1, 1], mode: 'sound' },
      wake: '06:00', dash: { verse: true, worship: true, goals: true }, arabicFont: 1, reader: { mode: 'both', size: 30, lh: 2.1, night: false, trans: 'en', reciter: 'Alafasy_128kbps', repeat: 'off', speed: 1 }, qiblaOK: false
    },
    days: {}, goals: [], journal: {}, qada: [0, 0, 0, 0, 0],
    quran: { last: null, bookmarks: [], notes: {}, favs: [], duaFavs: [], khatmah: null },
    tasbih: { counters: [], active: null },
    ramadan: { fast: {}, taraweeh: {}, goals: [] },
    lock: { on: false, salt: '', hash: '' }
  };
}
const isO = x => x && typeof x === 'object' && !Array.isArray(x);
export const DRE = /^\d{4}-\d{2}-\d{2}$/, TRE = /^\d{2}:\d{2}$/;
const str = (x, n) => typeof x === 'string' ? x.slice(0, n) : '';
const num = (x, a, b, f) => { x = Number(x); return isFinite(x) && x >= a && x <= b ? x : f };
const clp = (x, a, b, f) => { x = Number(x); return isFinite(x) ? Math.min(b, Math.max(a, x)) : f };
const pick = (x, list, f) => list.includes(x) ? x : f;
const bool = (x, f) => typeof x === 'boolean' ? x : f;
const idOf = x => { x = Number(x); return isFinite(x) && x > 0 ? x : 0 };
export const STATUS = ['ontime', 'late', 'missed', 'na'];
export const GOAL_CATS = ['salah', 'quran', 'dhikr', 'character', 'knowledge', 'custom'];
export const REASON_IDS = ['sleep', 'work', 'travel', 'forgot', 'low', 'busy'];

/** Validates any data (stored or imported). Invalid pieces fall back to defaults; unknown keys are dropped. */
export function sanitize(o) {
  if (!isO(o)) return null;
  const d = defaults();
  if (isO(o.profile)) { d.profile.name = str(o.profile.name, 60); d.profile.onboarded = o.profile.onboarded === true }
  if (isO(o.loc)) {
    const l = o.loc; d.loc.lat = num(l.lat, -89.9, 89.9, d.loc.lat); d.loc.lng = num(l.lng, -180, 180, d.loc.lng);
    d.loc.ci = l.ci === 'geo' || l.ci === 'man' ? l.ci : (Number.isInteger(l.ci) && l.ci >= 0 && l.ci < CITIES.length ? l.ci : 0);
    d.loc.name = str(l.name, 80) || (typeof d.loc.ci === 'number' ? CITIES[d.loc.ci][0] : 'Custom');
    d.loc.tz = tzOk(l.tz) ? l.tz : (typeof d.loc.ci === 'number' ? CITIES[d.loc.ci][3] : deviceTz());
  }
  if (isO(o.set)) {
    const e = o.set, s = d.set;
    s.lang = pick(e.lang, ['en', 'fr', 'ar'], s.lang); s.theme = pick(e.theme, ['auto', 'dark', 'light'], 'auto'); s.method = pick(e.method, Object.keys(METHODS), 'MWL');
    s.asr = e.asr == 2 ? 2 : 1; if (Array.isArray(e.adj)) s.adj = PRAYERS.map((_, i) => Math.round(clp(e.adj[i], -60, 60, 0)));
    s.hijriOffset = Math.round(clp(e.hijriOffset, -3, 3, 0)); if (typeof e.wake === 'string' && TRE.test(e.wake)) s.wake = e.wake;
    if (isO(e.rem)) { const r = e.rem; s.rem.on = r.on === true; s.rem.atTime = bool(r.atTime, true); s.rem.lead = Math.round(clp(r.lead, 0, 120, 10)); s.rem.mode = pick(r.mode, ['sound', 'vibrate', 'silent'], 'sound'); if (Array.isArray(r.per)) s.rem.per = PRAYERS.map((_, i) => r.per[i] === 0 || r.per[i] === false ? 0 : 1) }
    if (isO(e.dash)) for (const k of ['verse', 'worship', 'goals']) s.dash[k] = bool(e.dash[k], true);
    s.arabicFont = pick(Number(e.arabicFont), [0, 1, 2], 1); s.qiblaOK = e.qiblaOK === true;
    if (isO(e.reader)) { const r = e.reader; s.reader.mode = pick(r.mode, ['both', 'ar', 'tr'], 'both'); s.reader.size = Math.round(clp(r.size, 20, 56, 30)); s.reader.lh = clp(r.lh, 1.6, 3, 2.1); s.reader.night = r.night === true; s.reader.trans = pick(r.trans, ['en', 'fr'], 'en'); s.reader.reciter = pick(r.reciter, RECITER_IDS, 'Alafasy_128kbps'); s.reader.repeat = pick(r.repeat, ['off', 'ayah', 'surah'], 'off'); s.reader.speed = pick(Number(r.speed), [0.75, 1, 1.25, 1.5, 2], 1) }
  }
  if (isO(o.days)) for (const k of Object.keys(o.days)) {
    if (!DRE.test(k) || !isO(o.days[k])) continue; const day = {};
    PRAYERS.forEach(p => { const x = o.days[k][p]; if (isO(x) && STATUS.includes(x.s)) day[p] = { s: x.s, t: typeof x.t === 'string' && TRE.test(x.t) ? x.t : '', n: str(x.n, 500), r: Array.isArray(x.r) ? x.r.filter(r => REASON_IDS.includes(r)).slice(0, 6) : [] } });
    if (Object.keys(day).length) d.days[k] = day;
  }
  if (Array.isArray(o.goals)) { const seen = {}; o.goals.slice(0, 200).forEach(g => {
    if (!isO(g)) return; const id = idOf(g.id), t = str(g.t, 120).trim(); if (!id || seen[id] || !t) return; seen[id] = 1;
    const dd = {}; if (isO(g.d)) Object.keys(g.d).forEach(k => { if (DRE.test(k) && g.d[k]) dd[k] = 1 });
    d.goals.push({ id, t, cat: pick(g.cat, GOAL_CATS, 'custom'), d: dd, a: g.a === true, p: g.p === true, r: str(g.r, 1000) }) }) }
  if (isO(o.journal)) for (const k of Object.keys(o.journal)) { const e = o.journal[k]; if (!DRE.test(k) || !isO(e)) continue;
    const j = { text: str(e.text, 20000), helped: str(e.helped, 5000), hard: str(e.hard, 5000), grateful: str(e.grateful, 5000) };
    if (j.text.trim() || j.helped.trim() || j.hard.trim() || j.grateful.trim()) d.journal[k] = j }
  if (Array.isArray(o.qada)) d.qada = PRAYERS.map((_, i) => Math.round(clp(o.qada[i], 0, 99999, 0)));
  if (isO(o.quran)) {
    const q = o.quran, ref = x => isO(x) && Number.isInteger(x.s) && x.s >= 1 && x.s <= 114 && Number.isInteger(x.a) && x.a >= 1 && x.a <= 286 ? { s: x.s, a: x.a } : null;
    d.quran.last = ref(q.last);
    if (Array.isArray(q.bookmarks)) d.quran.bookmarks = q.bookmarks.slice(0, 500).map(b => { const r = ref(b); return r && { ...r, note: str(b.note, 300), ts: num(b.ts, 0, 4e12, 0) } }).filter(Boolean);
    if (isO(q.notes)) for (const k of Object.keys(q.notes)) { if (/^\d{1,3}:\d{1,3}$/.test(k) && typeof q.notes[k] === 'string' && q.notes[k].trim()) d.quran.notes[k] = q.notes[k].slice(0, 2000) }
    if (Array.isArray(q.duaFavs)) d.quran.duaFavs = [...new Set(q.duaFavs.filter(x => typeof x === 'string' && /^\d{1,3}:\d{1,3}$/.test(x)))].slice(0, 200);
    if (Array.isArray(q.favs)) d.quran.favs = [...new Set(q.favs.filter(x => Number.isInteger(x) && x >= 1 && x <= 114))];
    if (isO(q.khatmah) && DRE.test(q.khatmah.start || '')) d.quran.khatmah = { days: Math.round(clp(q.khatmah.days, 1, 730, 30)), start: q.khatmah.start, paused: q.khatmah.paused === true, readTo: Math.round(clp(q.khatmah.readTo, 0, 6236, 0)), log: isO(q.khatmah.log) ? Object.fromEntries(Object.entries(q.khatmah.log).filter(([k, v]) => DRE.test(k) && Number.isFinite(+v)).map(([k, v]) => [k, Math.round(clp(v, 0, 6236, 0))])) : {} };
  }
  if (isO(o.tasbih) && Array.isArray(o.tasbih.counters)) { const seen = {}; o.tasbih.counters.slice(0, 50).forEach(c => { if (!isO(c)) return; const id = str(c.id, 40); if (!id || seen[id]) return; seen[id] = 1;
    d.tasbih.counters.push({ id, name: str(c.name, 60) || id, ar: str(c.ar, 120), target: Math.round(clp(c.target, 0, 100000, 33)), count: Math.round(clp(c.count, 0, 1e9, 0)), total: Math.round(clp(c.total, 0, 1e9, 0)) }) });
    d.tasbih.active = d.tasbih.counters.some(c => c.id === o.tasbih.active) ? o.tasbih.active : (d.tasbih.counters[0] || {}).id || null }
  if (isO(o.ramadan)) { const r = o.ramadan;
    if (isO(r.fast)) for (const k of Object.keys(r.fast)) if (DRE.test(k) && ['fasted', 'not', 'na'].includes(r.fast[k])) d.ramadan.fast[k] = r.fast[k];
    if (isO(r.taraweeh)) for (const k of Object.keys(r.taraweeh)) if (DRE.test(k) && r.taraweeh[k]) d.ramadan.taraweeh[k] = 1;
    if (Array.isArray(r.goals)) d.ramadan.goals = r.goals.slice(0, 30).filter(g => isO(g) && typeof g.t === 'string' && g.t.trim()).map(g => ({ t: str(g.t, 120), done: g.done === true })) }
  if (isO(o.meta)) { d.meta.lastOpen = num(o.meta.lastOpen, 0, 4e12, 0); d.meta.created = num(o.meta.created, 0, 4e12, 0); d.meta.migratedFrom = str(o.meta.migratedFrom, 20) }
  if (isO(o.lock)) { d.lock.on = o.lock.on === true && typeof o.lock.hash === 'string' && o.lock.hash.length > 10; d.lock.salt = str(o.lock.salt, 100); d.lock.hash = str(o.lock.hash, 200) }
  return d;
}
function tzOk(tz) { if (typeof tz !== 'string' || tz.length > 60) return false; try { new Intl.DateTimeFormat('en', { timeZone: tz }); return true } catch (e) { return false } }
/** v0.1.x data (single localStorage blob / old export text) -> current shape. */
export function fromLegacy(o) {
  if (!isO(o) || !(o.p || o.log || o.set)) return null;
  const n = defaults(), set = isO(o.set) ? o.set : {}, p = isO(o.p) ? o.p : {};
  const ci = Number.isInteger(p.ci) && p.ci >= 0 && p.ci < CITIES.length ? p.ci : (p.ci === 'geo' || p.ci === 'man' ? p.ci : 0);
  const tz = typeof ci === 'number' ? CITIES[ci][3] : deviceTz();
  const days = {}; if (isO(o.log)) for (const k of Object.keys(o.log)) { if (!DRE.test(k) || !isO(o.log[k])) continue; days[k] = {}; for (const pr of PRAYERS) if (isO(o.log[k][pr])) days[k][pr] = { ...o.log[k][pr], r: [] } }
  const goals = Array.isArray(o.goals) ? o.goals.map(g => isO(g) ? { id: Math.round(Number(g.id) || Date.now()), t: g.t, cat: 'custom', d: g.d, a: g.a === true, p: false, r: g.r } : null).filter(Boolean) : [];
  const journal = {}; if (isO(o.jr)) for (const k of Object.keys(o.jr)) if (typeof o.jr[k] === 'string') journal[k] = { text: o.jr[k], helped: '', hard: '', grateful: '' };
  const s = sanitize({
    meta: { migratedFrom: '0.1' }, profile: { name: p.name, onboarded: o.done === true },
    loc: { ci, name: typeof ci === 'number' ? CITIES[ci][0] : 'Custom', lat: p.lat, lng: p.lng, tz },
    set: { lang: set.lang, theme: set.theme, method: set.method, asr: set.asr, adj: set.adj, wake: set.wake, rem: { on: set.rem === true, lead: set.lead } },
    days, goals, journal
  });
  return s;
}
