const test = require('node:test'), assert = require('node:assert');
const days = (o) => { const d = {}; for (const [k, v] of Object.entries(o)) { d[k] = {}; v.forEach((s, i) => { if (s) d[k]['fajr dhuhr asr maghrib isha'.split(' ')[i]] = typeof s === 'string' ? { s, t: '', n: '', r: [] } : s }) } return d };
test('stats count only recorded history, skip N/A and not-yet-started prayers', async () => {
  const { rangeStats } = await import('../www/js/salah/stats.js'), d = days({ '2026-12-14': ['ontime', 'late', 'missed', 'na', 'ontime'], '2026-12-15': ['ontime', 'ontime', 'ontime', 'ontime', 'ontime'] });
  const r = rangeStats(d, '2026-12-01', '2026-12-16', { todayKey: '2026-12-16', pending: new Set([0, 1, 2, 3, 4]) });
  assert.equal(r.total, 9); assert.equal(r.done, 8); assert.equal(r.on, 7); assert.equal(r.pct, 89); assert.equal(r.per[3].t, 1);
  const empty = rangeStats({}, '2026-12-01', '2026-12-16', { todayKey: '2026-12-16' }); assert.equal(empty.total, 0); assert.equal(empty.pct, 0);
  const noPending = rangeStats({ '2026-12-16': ['ontime'] }, '2026-12-16', '2026-12-16', { todayKey: '2026-12-16', pending: new Set([1, 2, 3, 4]) }); assert.equal(noPending.total, 1);
});
test('insights are supportive, specific and never mention streaks or faith scores', async () => {
  const { insights, REASONS } = await import('../www/js/salah/stats.js'), d = {};
  for (let i = 1; i <= 14; i++) { const k = `2026-12-${String(i).padStart(2, '0')}`; d[k] = days({ x: [i > 7 ? 'ontime' : 'missed', 'ontime', 'ontime', 'ontime', 'ontime'] }).x }
  const ctx = { todayKey: '2026-12-14', pending: new Set() }, out = insights(d, ctx); assert.ok(out.some(x => x.id === 'moreThanLast')); assert.ok(out.some(x => x.id === 'bestPrayer'));
  const r = {}; for (let i = 1; i <= 5; i++) r[`2026-12-${String(i).padStart(2, '0')}`] = days({ x: [{ s: 'late', t: '', n: '', r: ['sleep'] }, 'ontime', 'ontime', 'ontime', 'ontime'] }).x;
  assert.ok(insights(r, { todayKey: '2026-12-14', pending: new Set() }).some(x => x.id === 'reason_sleep')); assert.deepEqual(insights({}, ctx), [{ id: 'keepLogging' }]);
  const en = (await import('../www/js/core/lang/en.js')).default; for (const k of Object.keys(en)) if (k.startsWith('ins.')) assert.ok(!/streak|score|failed|lazy|sin\b/i.test(en[k]), k); assert.equal(REASONS.length, 6);
});
test('reminder schedule: counts, ids, toggles, lead time, channels, never in the past', async () => {
  const { buildSchedule } = await import('../www/js/salah/notify.js'), E = await import('../www/js/salah/engine.js'), { defaults } = await import('../www/js/core/schema.js');
  const S = defaults(); S.set.rem = { on: true, atTime: true, lead: 10, per: [1, 1, 1, 1, 1], mode: 'sound' }; const now = Date.UTC(2026, 11, 16, 10, 0), msg = (k, i) => k + i;
  const all = buildSchedule(S, now, msg, 7); assert.ok(all.length > 50 && all.length <= 70); assert.ok(all.every(n => n.at > now)); assert.equal(new Set(all.map(n => n.id)).size, all.length); assert.ok(all.every(n => n.channelId === 'p-sound'));
  S.set.rem.per = [0, 1, 1, 1, 1]; assert.ok(buildSchedule(S, now, msg, 7).every(n => n.i !== 0)); S.set.rem.per = [1, 1, 1, 1, 1];
  S.set.rem.lead = 0; assert.ok(buildSchedule(S, now, msg, 7).every(n => n.kind === 'time')); S.set.rem.lead = 15; S.set.rem.atTime = false; assert.ok(buildSchedule(S, now, msg, 7).every(n => n.kind === 'lead'));
  S.set.rem.mode = 'silent'; assert.ok(buildSchedule(S, now, msg, 2).every(n => n.channelId === 'p-silent')); S.set.rem.mode = 'vibrate'; assert.equal(buildSchedule(S, now, msg, 1)[0].channelId, 'p-vibrate');
  S.set.rem.on = false; assert.deepEqual(buildSchedule(S, now, msg, 7), []);
  S.set.rem.on = true; S.set.rem.atTime = true; const t = buildSchedule(S, now, msg, 1).find(n => n.kind === 'lead' && n.i === 3), maghrib = E.prayerTimes(E.dayKey(now, S.loc.tz), S.loc, S.set)[3]; assert.equal(maghrib - t.at, 15 * 60000);
});
test('Hijri: known dates, round trip, offset, month length, Ramadan info', async () => {
  const H = await import('../www/js/more/hijri.js'), E = await import('../www/js/salah/engine.js');
  const r = H.hijriOf('2026-02-25'); assert.equal(r.m, 9); assert.equal(r.y, 1447); assert.ok(r.d >= 5 && r.d <= 9);
  assert.equal(H.hijriOf('2026-06-30').y, 1448); assert.equal(H.hijriOf('2026-06-30').m, 1);
  let n = 0; for (let k = '2025-01-01'; k < '2028-01-01'; k = E.addDays(k, 11)) { const h = H.hijriOf(k), back = H.hijriToKey(h.y, h.m, h.d); assert.equal(back, k, `${k} -> ${h.y}/${h.m}/${h.d} -> ${back}`); n++ } assert.ok(n > 90);
  assert.equal(H.hijriOf('2026-12-16', 1).d, H.hijriOf('2026-12-17', 0).d); assert.equal(H.hijriToKey(1448, 9, 1, 1), E.addDays(H.hijriToKey(1448, 9, 1, 0), -1));
  for (let m = 1; m <= 12; m++) assert.ok([29, 30].includes(H.monthLength(1448, m)), 'month ' + m);
  const inR = H.ramadanInfo('2026-02-25'); assert.equal(inR.inRamadan, true); assert.ok(inR.day >= 5 && inR.length >= 29); const out = H.ramadanInfo('2026-12-16'); assert.equal(out.inRamadan, false); assert.ok(out.daysUntil > 45 && out.daysUntil < 65, String(out.daysUntil));
  assert.equal(H.occasionFor({ m: 10, d: 1 }), 'eidFitr'); assert.equal(H.occasionFor({ m: 12, d: 10 }), 'eidAdha'); assert.equal(H.occasionFor({ m: 3, d: 3 }), null);
});
