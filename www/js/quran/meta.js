import { SURAHS, JUZ } from './surahs.js';
export const SURAH_COUNT = 114, AYAH_COUNT = 6236;
const starts = []; { let n = 0; for (const s of SURAHS) { starts.push(n); n += s[2] } }
export const idxOf = (s, a) => starts[s - 1] + a;                 // 1..6236
export function refOf(i) { i = Math.min(AYAH_COUNT, Math.max(1, i)); let s = 114; while (starts[s - 1] >= i) s--; return { s, a: i - starts[s - 1] } }
export const juzOf = (s, a) => { let j = 1; JUZ.forEach((x, n) => { if (s > x[0] || (s === x[0] && a >= x[1])) j = n + 1 }); return j };
export { SURAHS, JUZ };
