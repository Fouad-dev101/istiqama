// Statistics and gentle insights. They describe recorded activity only, never faith.
import { PRAYERS, addDays, parseKey } from './engine.js';
export const DONE = s => s === 'ontime' || s === 'late';
export const REASONS = ['sleep', 'work', 'travel', 'forgot', 'low', 'busy'];
export function firstKey(days) { let f = null; for (const k in days) if (Object.keys(days[k]).length && (!f || k < f)) f = k; return f }
/** ctx = { todayKey, pending: Set of prayer indexes of today that have not started yet } */
export function rangeStats(days, from, to, ctx) {
  const first = firstKey(days), per = PRAYERS.map(() => ({ d: 0, t: 0 })); let total = 0, done = 0, on = 0;
  if (!first) return { total, done, on, pct: 0, per };
  for (let k = from; k <= to; k = addDays(k, 1)) {
    if (k < first || k > ctx.todayKey) continue;
    PRAYERS.forEach((p, i) => {
      const s = days[k] && days[k][p] && days[k][p].s;
      if (!s && k === ctx.todayKey && ctx.pending && ctx.pending.has(i)) return;
      if (s === 'na') return;
      total++; per[i].t++;
      if (DONE(s)) { done++; per[i].d++; if (s === 'ontime') on++ }
    });
  }
  return { total, done, on, pct: total ? Math.round(done / total * 100) : 0, per };
}
export function reasonCounts(days, from, to) {
  const c = {}; for (let k = from; k <= to; k = addDays(k, 1)) for (const p of PRAYERS) { const e = days[k] && days[k][p]; if (e && (e.s === 'late' || e.s === 'missed') && e.r) e.r.forEach(r => c[r] = (c[r] || 0) + 1) }
  return c;
}
export function insights(days, ctx) {
  const t = ctx.todayKey, out = [];
  const w = rangeStats(days, addDays(t, -6), t, ctx), lw = rangeStats(days, addDays(t, -13), addDays(t, -7), ctx), m = rangeStats(days, addDays(t, -29), t, ctx);
  if (lw.total && w.done > lw.done) out.push({ id: 'moreThanLast' });
  const { y, m: mo } = parseKey(t), ms = `${y}-${String(mo).padStart(2, '0')}-01`, pm = addDays(ms, -1);
  const thisM = rangeStats(days, ms, t, ctx), prevM = rangeStats(days, `${parseKey(pm).y}-${String(parseKey(pm).m).padStart(2, '0')}-01`, pm, ctx);
  if (prevM.total >= 10 && thisM.total >= 10 && thisM.pct > prevM.pct) out.push({ id: 'monthUp' });
  let best = -1, br = -1; m.per.forEach((p, i) => { if (p.t >= 4 && p.d / p.t > br) { br = p.d / p.t; best = i } });
  if (best >= 0) out.push({ id: 'bestPrayer', p: best });
  const rc = reasonCounts(days, addDays(t, -29), t), top = Object.entries(rc).sort((a, b) => b[1] - a[1])[0];
  if (top && top[1] >= 3) out.push({ id: 'reason_' + top[0] });
  if (m.per[0].t >= 5 && m.per[0].d / m.per[0].t < .6) out.push({ id: 'fajrReminder' });
  return out.length ? out : [{ id: 'keepLogging' }];
}
