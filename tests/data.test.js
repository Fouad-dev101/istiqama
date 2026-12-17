const test = require('node:test'), assert = require('node:assert');
const sc = () => import('../www/js/core/schema.js'), bk = () => import('../www/js/core/backup.js');
const sample = async () => { const { defaults } = await sc(), S = defaults();
  Object.assign(S.profile, { name: 'Fouad', onboarded: true }); S.days['2026-12-01'] = { fajr: { s: 'late', t: '07:00', n: 'overslept', r: ['sleep'] }, isha: { s: 'na', t: '', n: '', r: [] } };
  S.goals.push({ id: 5, t: 'Read daily', cat: 'quran', d: { '2026-12-01': 1 }, a: false, p: false, r: 'ok' }); S.journal['2026-12-01'] = { text: 'calm', helped: 'friends', hard: '', grateful: 'health' };
  S.qada = [1, 2, 3, 4, 5]; S.quran.bookmarks.push({ s: 2, a: 255, note: 'n', ts: 1 }); S.quran.notes['2:255'] = 'x'; S.quran.favs = [18]; S.quran.khatmah = { days: 30, start: '2026-12-01', paused: false, readTo: 7, log: { '2026-12-01': 7 } };
  S.tasbih = { counters: [{ id: 'a', name: 'A', ar: '', target: 33, count: 3, total: 10 }], active: 'a' }; S.ramadan = { fast: { '2026-12-01': 'fasted' }, taraweeh: { '2026-12-01': 1 }, goals: [{ t: 'g', done: true }] }; S.set.adj = [1, 2, 3, 4, 5]; S.set.lang = 'fr'; return S };
test('sanitize keeps valid data exactly (round trip through JSON)', async () => { const { sanitize } = await sc(), S = await sample(); assert.deepEqual(sanitize(JSON.parse(JSON.stringify(S))), S) });
test('sanitize drops hostile keys/values, clamps numbers, truncates text', async () => {
  const { sanitize, defaults } = await sc(), c = sanitize({ days: { "2026-01-01');alert(1);//": { fajr: { s: 'ontime' } }, '2026-01-02': { fajr: { s: 'hacked' }, dhuhr: { s: 'late', t: '<img>', n: 'n', r: ['sleep', 'evil'] } } }, journal: { "x'y": { text: 'a' }, '2026-01-03': { text: 'ok' } },
    goals: [{ id: 'abc', t: 'x' }, { id: 5, t: '  ' }, { id: 6, t: 'good', cat: 'bad' }, { id: 6, t: 'dup' }], set: { lang: 'de', method: 'EVIL', asr: 9, theme: 'x', wake: 'zz', adj: [999, 'a'], rem: { lead: 999, per: [0, 1], mode: 'loud' }, reader: { size: 5000, mode: 'x', reciter: '../../etc' } },
    loc: { lat: 500, lng: 'q', ci: 99, tz: 'Not/AZone' }, qada: [-5, 1e9, 'x'], quran: { last: { s: 500, a: 1 }, bookmarks: [{ s: 2, a: 1 }, { s: 0, a: 1 }], notes: { 'bad': 'x', '2:1': 'ok' }, favs: [1, 1, 999, 'x'] }, tasbih: { counters: [{ id: 'a' }, { id: 'a' }], active: 'zz' } });
  assert.deepEqual(Object.keys(c.days), ['2026-01-02']); assert.equal(c.days['2026-01-02'].fajr, undefined); assert.deepEqual(c.days['2026-01-02'].dhuhr.r, ['sleep']); assert.equal(c.days['2026-01-02'].dhuhr.t, '');
  assert.deepEqual(Object.keys(c.journal), ['2026-01-03']); assert.deepEqual(c.goals.map(g => g.id), [6]); assert.equal(c.goals[0].cat, 'custom');
  assert.equal(c.set.lang, defaults().set.lang); assert.equal(c.set.method, 'MWL'); assert.equal(c.set.asr, 1); assert.equal(c.set.wake, '06:00'); assert.equal(c.set.adj[0], 60); assert.equal(c.set.rem.lead, 120); assert.equal(c.set.rem.mode, 'sound'); assert.equal(c.set.reader.size, 56); assert.equal(c.set.reader.reciter, 'Alafasy_128kbps');
  assert.ok(Math.abs(c.loc.lat) < 90 && Math.abs(c.loc.lng) <= 180 && c.loc.ci === 0 && c.loc.tz === 'Africa/Casablanca'); assert.deepEqual(c.qada, [0, 99999, 0, 0, 0]);
  assert.equal(c.quran.last, null); assert.equal(c.quran.bookmarks.length, 1); assert.deepEqual(Object.keys(c.quran.notes), ['2:1']); assert.deepEqual(c.quran.favs, [1]); assert.equal(c.tasbih.counters.length, 1); assert.equal(c.tasbih.active, 'a');
});
test('non-objects and huge strings are handled', async () => {
  const { sanitize } = await sc(); for (const x of [null, 5, 'a', [], undefined]) assert.equal(sanitize(x), null);
  const c = sanitize({ journal: { '2026-01-01': { text: 'a'.repeat(99999) } }, profile: { name: 'n'.repeat(500) } }); assert.equal(c.journal['2026-01-01'].text.length, 20000); assert.equal(c.profile.name.length, 60);
});
test('legacy v0.1.x blob converts without losing prayers, goals or journal', async () => {
  const { fromLegacy } = await sc(), old = { p: { name: 'Fouad', ci: 3, lat: 34.03, lng: -5, }, set: { lang: 'ar', method: 'MOR', asr: 2, theme: 'light', rem: true, lead: 15, wake: '05:30', adj: [0, 1, 0, 0, 2] },
    log: { '2026-12-01': { fajr: { s: 'ontime', t: '06:10', n: 'ok' } } }, goals: [{ id: 1796228488754.5, t: 'Fajr', d: { '2026-12-01': 1 }, a: true, r: 'x' }], jr: { '2026-12-01': 'good day' }, done: true };
  const c = fromLegacy(old); assert.equal(c.profile.name, 'Fouad'); assert.equal(c.profile.onboarded, true); assert.equal(c.loc.name, 'Fes'); assert.equal(c.loc.tz, 'Africa/Casablanca'); assert.equal(c.set.lang, 'ar'); assert.equal(c.set.asr, 2); assert.equal(c.set.rem.on, true); assert.equal(c.set.rem.lead, 15);
  assert.equal(c.days['2026-12-01'].fajr.s, 'ontime'); assert.deepEqual(c.days['2026-12-01'].fajr.r, []); assert.equal(c.goals[0].a, true); assert.equal(c.journal['2026-12-01'].text, 'good day'); assert.equal(c.meta.migratedFrom, '0.1'); assert.equal(fromLegacy({ nothing: 1 }), null);
});
test('plain backup round trip; the PIN lock is never exported', async () => {
  const { makePlain, readBackup } = await bk(), S = await sample(); S.lock = { on: true, salt: 'abc', hash: 'x'.repeat(40) }; const text = makePlain(S);
  assert.ok(!text.includes('"lock"')); const r = await readBackup(text); assert.equal(r.kind, 'plain'); assert.equal(r.data.profile.name, 'Fouad'); assert.deepEqual(r.data.days, S.days); assert.deepEqual(r.data.quran, S.quran);
});
test('encrypted backup: opaque, round-trips, wrong passphrase and tampering are refused', async () => {
  const { makeEncrypted, readBackup } = await bk(), S = await sample(), text = await makeEncrypted(S, 'correct horse battery', 100000), j = JSON.parse(text);
  assert.ok(!text.includes('Fouad') && !text.includes('overslept') && j.enc.alg === 'AES-256-GCM'); const r = await readBackup(text, 'correct horse battery'); assert.equal(r.kind, 'encrypted'); assert.equal(r.data.journal['2026-12-01'].text, 'calm');
  await assert.rejects(() => readBackup(text, 'wrong'), e => e.code === 'password'); await assert.rejects(() => readBackup(text), e => e.code === 'needPassword');
  const t2 = JSON.parse(text); const ct = Buffer.from(t2.ct, 'base64'); ct[10] ^= 1; t2.ct = ct.toString('base64'); await assert.rejects(() => readBackup(JSON.stringify(t2), 'correct horse battery'), e => e.code === 'password');
  await assert.rejects(() => makeEncrypted(S, 'short', 100000)); const t3 = JSON.parse(text); t3.enc.iter = 1; await assert.rejects(() => readBackup(JSON.stringify(t3), 'x'), e => e.code === 'format');
  const a = JSON.parse(await makeEncrypted(S, 'correct horse battery', 100000)), b = JSON.parse(await makeEncrypted(S, 'correct horse battery', 100000)); assert.notEqual(a.ct, b.ct); assert.notEqual(a.enc.salt, b.enc.salt);
});
test('garbage backups are rejected with a format error', async () => {
  const { readBackup } = await bk(); for (const bad of ['', 'not json', '[]', '5', '{"x":1}', '{"app":"istiqama","v":2,"data":5}', '{"app":"istiqama","enc":{},"ct":"x"}']) await assert.rejects(() => readBackup(bad, 'p'), e => ['format', 'needPassword'].includes(e.code), bad);
});
test('PIN hashing is salted, deterministic for a salt, and differs per PIN', async () => {
  const { hashPin } = await bk(), a = await hashPin('1234'), b = await hashPin('1234', a.salt), c = await hashPin('1235', a.salt), d = await hashPin('1234'); assert.equal(a.hash, b.hash); assert.notEqual(a.hash, c.hash); assert.notEqual(a.salt, d.salt);
});
