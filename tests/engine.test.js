const test = require('node:test'), assert = require('node:assert');
const E = () => import('../www/js/salah/engine.js'), T = () => import('../www/js/more/tools.js');
const min = (ms, tz, E_) => { const [h, m] = E_.fmtTime(ms, tz).split(':').map(Number); return h * 60 + m };
const within = (v, a, b, msg) => assert.ok(v >= a * 60 && v <= b * 60, `${msg}: ${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`);
const mk = (lat, lng, tz) => ({ lat, lng, tz }), S = (method = 'MWL', asr = 1, adj = [0, 0, 0, 0, 0]) => ({ method, asr, adj });

// Sanity/regression windows, NOT a certification against an official timetable.
test('Makkah (Umm al-Qura), 2 Dec 2026, is in sane windows', async () => {
  const e = await E(), tz = 'Asia/Riyadh', t = e.prayerTimes('2026-12-02', mk(21.3891, 39.8579, tz), S('MAK'));
  within(min(t[0], tz, e), 5, 5.6, 'fajr'); within(min(t[1], tz, e), 12.08, 12.3, 'dhuhr'); within(min(t[2], tz, e), 15.1, 15.45, 'asr'); within(min(t[3], tz, e), 17.45, 17.8, 'maghrib'); within(min(t[4], tz, e), 19, 19.3, 'isha');
  assert.equal(Math.round((t[4] - t[3]) / 60000), 90, 'Umm al-Qura isha is 90 min after maghrib');
});
test('times are real instants: same result whatever the process time zone is', async () => {
  const e = await E(), a = e.prayerTimes('2026-06-15', mk(35.25, -3.93, 'Africa/Casablanca'), S('MOR')).map(Number);
  const old = process.env.TZ; process.env.TZ = 'Pacific/Auckland'; const b = e.prayerTimes('2026-06-15', mk(35.25, -3.93, 'Africa/Casablanca'), S('MOR')).map(Number); process.env.TZ = old; assert.deepEqual(a, b);
});
test('DST: Paris clock time of Dhuhr shifts by about an hour between winter and summer', async () => {
  const e = await E(), tz = 'Europe/Paris', l = mk(48.8566, 2.3522, tz);
  within(min(e.prayerTimes('2026-07-01', l, S())[1], tz, e), 13.75, 14.1, 'summer'); within(min(e.prayerTimes('2026-12-02', l, S())[1], tz, e), 12.58, 12.85, 'winter');
});
test('DST change day itself is handled (Paris 29 Mar 2026, clocks go forward)', async () => {
  const e = await E(), tz = 'Europe/Paris', t = e.prayerTimes('2026-03-29', mk(48.8566, 2.3522, tz), S());
  assert.ok(t.every(x => isFinite(x))); for (let i = 1; i < 5; i++) assert.ok(t[i] > t[i - 1]); within(min(t[1], tz, e), 13.8, 14.1, 'dhuhr after the change');
});
test('prayers are in order all year, all methods, 27 cities (skipping only impossible ones)', async () => {
  const e = await E(), { CITIES } = await import('../www/js/core/schema.js'); let checked = 0;
  for (const [, la, lo, tz] of CITIES) for (const m of Object.keys(e.METHODS)) for (let mo = 1; mo <= 12; mo++) {
    const t = e.prayerTimes(`2026-${String(mo).padStart(2, '0')}-15`, mk(la, lo, tz), S(m)); assert.ok(t.every(x => isFinite(x)), `finite ${la},${lo} ${m} ${mo}`);
    for (let i = 1; i < 5; i++) assert.ok(t[i] > t[i - 1], `order ${la},${lo} ${m} ${mo} idx ${i}`); checked++ }
  assert.ok(checked > 1500);
});
test('high latitudes: Oslo in June gets bounded Fajr/Isha, and polar day does not crash', async () => {
  const e = await E(), tz = 'Europe/Oslo', t = e.prayerTimes('2026-06-21', mk(59.91, 10.75, tz), S('MWL'));
  assert.ok(t.every(x => isFinite(x))); assert.ok(t[0] < t[1] && t[4] > t[3]);
  const p = e.prayerTimes('2026-06-21', mk(69.65, 18.96, 'Europe/Oslo'), S('MWL')); assert.equal(p.length, 5);
});
test('Hanafi Asr is later; adjustments are exact minutes; Morocco preset differs from MWL', async () => {
  const e = await E(), l = mk(35.25, -3.93, 'Africa/Casablanca');
  assert.ok(e.prayerTimes('2026-06-01', l, S('MWL', 2))[2] > e.prayerTimes('2026-06-01', l, S('MWL', 1))[2]);
  const base = e.prayerTimes('2026-06-01', l, S())[0], adj = e.prayerTimes('2026-06-01', l, S('MWL', 1, [7, 0, 0, 0, -5])); assert.equal((adj[0] - base) / 60000, 7);
  assert.notEqual(+e.prayerTimes('2026-06-01', l, S('MOR'))[0], +base);
});
test('schedule(): before Fajr the current prayer is last night\'s Isha, on the previous date', async () => {
  const e = await E(), l = mk(35.25, -3.93, 'Africa/Casablanca'), s = S('MWL'), t = e.prayerTimes('2026-12-16', l, s);
  const pre = e.schedule(t[0] - 3600e3, l, s); assert.equal(pre.beforeFajr, true); assert.equal(pre.cur, 4); assert.equal(pre.curDay, '2026-12-15'); assert.equal(pre.nextIdx, 0); assert.equal(pre.nextAt, t[0]);
  const mid = e.schedule(t[1] + 60e3, l, s); assert.equal(mid.cur, 1); assert.equal(mid.curDay, '2026-12-16'); assert.equal(mid.nextIdx, 2);
  const late = e.schedule(t[4] + 3600e3, l, s); assert.equal(late.cur, 4); assert.equal(late.nextIdx, 0); assert.equal(e.dayKey(late.nextAt, l.tz), '2026-12-17');
  assert.equal(e.windowEnd('2026-12-16', 4, l, s), e.prayerTimes('2026-12-17', l, s)[0]);
});
test('date helpers: addDays, daysBetween, weekday, civil across zones', async () => {
  const e = await E(); assert.equal(e.addDays('2026-12-31', 1), '2027-01-01'); assert.equal(e.addDays('2028-03-01', -1), '2028-02-29'); assert.equal(e.daysBetween('2026-01-01', '2027-01-01'), 365); assert.equal(e.weekday('2026-12-18'), 5);
  assert.equal(e.dayKey(Date.UTC(2026, 11, 16, 23, 30), 'Asia/Tokyo'), '2026-12-17'); assert.equal(e.dayKey(Date.UTC(2026, 11, 16, 23, 30), 'America/Los_Angeles'), '2026-12-16');
});
test('Qibla bearings match well-known values', async () => {
  const q = await T(); const near = (a, b, tol = 1.5) => assert.ok(Math.abs(a - b) < tol, `${a} vs ${b}`);
  near(q.qiblaBearing(51.5074, -0.1278), 119); near(q.qiblaBearing(40.7128, -74.006), 58.5); near(q.qiblaBearing(-6.2088, 106.8456), 295); near(q.qiblaBearing(-33.8688, 151.2093), 277.5);
  assert.ok(q.distanceKm(21.4225, 39.8262) < 0.1); near(q.distanceKm(51.5074, -0.1278), 4800, 80);
});
test('Zakat: nisab gate, 2.5%, debts, no negative values', async () => {
  const { zakat } = await T(); const base = { silverPrice: 9, goldPrice: 600, silverNisabG: 595, goldNisabG: 85, basis: 'silver' };
  let z = zakat({ ...base, cash: 100000 }); assert.equal(z.reached, true); assert.equal(Math.round(z.due), 2500);
  z = zakat({ ...base, cash: 5000 }); assert.equal(z.reached, false); assert.equal(z.due, 0); assert.equal(z.nisab, 595 * 9);
  z = zakat({ ...base, cash: 100000, debts: 99000 }); assert.equal(z.reached, false); z = zakat({ ...base, cash: -50, debts: 'abc' }); assert.equal(z.net, 0);
  z = zakat({ ...base, basis: 'gold', cash: 60000 }); assert.equal(z.nisab, 85 * 600); assert.equal(z.reached, true); z = zakat({ cash: 1000 }); assert.equal(z.needsPrice, true);
});
