// Prayer-time engine: pure functions, no DOM. Times are real instants (ms since epoch) in the location's IANA time zone.
const R = Math.PI / 180, sin = a => Math.sin(a * R), cos = a => Math.cos(a * R), fix = (x, n) => x - n * Math.floor(x / n);
export const PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
export const METHODS = {
  MWL: { name: 'Muslim World League', f: 18, i: 17 },
  ISNA: { name: 'ISNA (North America)', f: 15, i: 15 },
  EGY: { name: 'Egyptian General Authority', f: 19.5, i: 17.5 },
  KAR: { name: 'Karachi (Univ. of Islamic Sciences)', f: 18, i: 18 },
  MOR: { name: 'Morocco (approximate: 19° / 17°)', f: 19, i: 17, approx: true },
  MAK: { name: 'Umm al-Qura (Makkah)', f: 18.5, im: 90 }
};
const dtfCache = new Map();
function dtf(tz) {
  let f = dtfCache.get(tz);
  if (!f) { f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }); dtfCache.set(tz, f) }
  return f;
}
/** Offset of `tz` from UTC in minutes at instant `ms` (east positive). */
export function tzOffsetMin(ms, tz) {
  const p = {}; for (const x of dtf(tz).formatToParts(new Date(ms))) p[x.type] = +x.value;
  const asUTC = Date.UTC(p.year, p.month - 1, p.day, p.hour % 24, p.minute, p.second);
  return Math.round((asUTC - Math.floor(ms / 1000) * 1000) / 60000);
}
export const key = ({ y, m, d }) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
export const parseKey = k => { const [y, m, d] = k.split('-').map(Number); return { y, m, d } };
export function civil(ms, tz) { const d = new Date(ms + tzOffsetMin(ms, tz) * 60000); return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() } }
export const dayKey = (ms, tz) => key(civil(ms, tz));
export function addDays(k, n) { const { y, m, d } = parseKey(k), t = new Date(Date.UTC(y, m - 1, d + n)); return key({ y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() }) }
export function daysBetween(a, b) { const A = parseKey(a), B = parseKey(b); return Math.round((Date.UTC(B.y, B.m - 1, B.d) - Date.UTC(A.y, A.m - 1, A.d)) / 864e5) }
export function weekday(k) { const { y, m, d } = parseKey(k); return new Date(Date.UTC(y, m - 1, d)).getUTCDay() } // 0 = Sunday
export function deviceTz() { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC' } catch (e) { return 'UTC' } }

/** Prayer instants for civil date key `k` at `loc` {lat,lng,tz} with `set` {method,asr,adj[5]}. Unavailable values are NaN. */
export function prayerTimes(k, loc, set) {
  const { y, m, d } = parseKey(k), { lat, lng, tz } = loc, M = METHODS[set.method] || METHODS.MWL;
  const noonUTC = Date.UTC(y, m - 1, d, 12), off = tzOffsetMin(noonUTC, tz), midnight = Date.UTC(y, m - 1, d) - off * 60000;
  const D = noonUTC / 864e5 + 2440587.5 - 2451545;
  const g = fix(357.529 + .98560028 * D, 360), q = fix(280.459 + .98564736 * D, 360), L = fix(q + 1.915 * sin(g) + .02 * sin(2 * g), 360), e = 23.439 - 3.6e-7 * D;
  const RA = fix(Math.atan2(cos(e) * sin(L), cos(L)) / R, 360) / 15, dec = Math.asin(sin(e) * sin(L)) / R, eq = fix(q / 15 - RA + 12, 24) - 12;
  const noon = 12 + off / 60 - lng / 15 - eq;
  const A = (a, s) => { const c = (-sin(a) - sin(lat) * sin(dec)) / (cos(lat) * cos(dec)); return c < -1 || c > 1 ? NaN : noon + s * Math.acos(c) / R / 15 };
  const alt = Math.atan(1 / (+set.asr + Math.tan(Math.abs(lat - dec) * R))) / R;
  const ca = (sin(alt) - sin(lat) * sin(dec)) / (cos(lat) * cos(dec));
  let fajr = A(M.f, -1), isha = M.im ? NaN : A(M.i, 1);
  const sunrise = A(.833, -1), sunset = A(.833, 1), asr = ca < -1 || ca > 1 ? NaN : noon + Math.acos(ca) / R / 15;
  // High latitudes: bound Fajr/Isha by an angle-based share of the night so they never become impossible or absurd.
  const night = isNaN(sunrise) || isNaN(sunset) ? NaN : 24 - (sunset - sunrise);
  if (!isNaN(night)) {
    const bf = M.f / 60 * night; if (isNaN(fajr) || sunrise - fajr > bf) fajr = sunrise - bf;
    if (!M.im) { const bi = M.i / 60 * night; if (isNaN(isha) || isha - sunset > bi) isha = sunset + bi }
  }
  const maghrib = sunset + 1 / 60; if (M.im) isha = maghrib + M.im / 60;
  const h = [fajr, noon + 2 / 60, asr, maghrib, isha], adj = set.adj || [];
  const at = (x, i) => isNaN(x) ? NaN : Math.round((midnight + (x + (adj[i] || 0) / 60) * 36e5) / 6e4) * 6e4;
  const out = h.map(at); out.sunrise = isNaN(sunrise) ? NaN : Math.round((midnight + sunrise * 36e5) / 6e4) * 6e4;
  return out;
}
export function fmtTime(ms, tz) {
  if (!isFinite(ms)) return '--:--';
  return new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(ms));
}
export const fmtCountdown = ms => { const s = Math.max(0, Math.floor(ms / 1000)); return [Math.floor(s / 3600), Math.floor(s % 3600 / 60), s % 60].map(x => String(x).padStart(2, '0')).join(':') };

/** Where are we in the prayer day? Isha after midnight still belongs to the previous civil date. */
export function schedule(nowMs, loc, set) {
  const k = dayKey(nowMs, loc.tz), t = prayerTimes(k, loc, set), pk = addDays(k, -1), tk = addDays(k, 1);
  const prev = prayerTimes(pk, loc, set), nxt = prayerTimes(tk, loc, set);
  let cur = -1; for (let i = 0; i < 5; i++) if (t[i] <= nowMs) cur = i;
  let curDay = k, curIdx = cur, curStart = cur >= 0 ? t[cur] : prev[4], curEnd;
  if (cur === -1) { curDay = pk; curIdx = 4; curEnd = t[0] } else curEnd = cur < 4 ? t[cur + 1] : nxt[0];
  const ni = cur + 1 < 5 ? cur + 1 : 0, nextAt = cur + 1 < 5 ? t[cur + 1] : nxt[0];
  return { key: k, times: t, prev, next: nxt, cur: curIdx, curDay, curStart, curEnd, nextIdx: ni, nextAt, beforeFajr: cur === -1 };
}
/** Window end (ms) for prayer i of day key k: next prayer's start, or the following Fajr for Isha. */
export function windowEnd(k, i, loc, set) { return i < 4 ? prayerTimes(k, loc, set)[i + 1] : prayerTimes(addDays(k, 1), loc, set)[0] }
