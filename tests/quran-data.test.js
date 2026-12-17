const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const D = f => path.join(__dirname, '..', 'www', 'data', 'quran', f), J = f => JSON.parse(fs.readFileSync(D(f), 'utf8'));
const sha = f => crypto.createHash('sha256').update(fs.readFileSync(D(f))).digest('hex');
test('dataset files match the checksums in the manifest', () => {
  const m = J('manifest.json'); for (const f of Object.keys(m.sha256)) assert.equal(sha(f), m.sha256[f], f + ' changed (rebuild with scripts/build-quran-data.mjs and re-verify)');
});
test('114 surahs, 6236 ayahs, 30 juz, translations aligned', () => {
  const ar = J('quran.ar.json'); assert.equal(ar.surahs.length, 114); assert.equal(ar.surahs.reduce((a, s) => a + s.v.length, 0), 6236); assert.equal(ar.juz.length, 30);
  for (const l of ['en', 'fr']) { const t = J(`quran.${l}.json`); assert.equal(t.v.length, 114); ar.surahs.forEach((s, i) => { assert.equal(t.v[i].length, s.n); assert.ok(t.v[i].every(x => x && x.trim())) }) }
});
test('famous anchors are where they should be', async () => {
  const ar = J('quran.ar.json'), { norm } = await import('../www/js/quran/data.js');
  assert.equal(ar.surahs[0].n, 7); assert.equal(ar.surahs[1].n, 286); assert.equal(ar.surahs[113].n, 6); assert.equal(ar.surahs[8].n, 129);
  assert.ok(norm(ar.surahs[111].v[0]).includes('قل هو الله احد')); assert.ok(norm(ar.surahs[1].v[254]).includes('الله لا اله الا هو الحي القيوم'));
  assert.deepEqual(ar.juz[0], [1, 1]); assert.deepEqual(ar.juz[1], [2, 142]); assert.deepEqual(ar.juz[29], [78, 1]);
});
test('every curated verse and dua reference exists and means what it should', async () => {
  const ar = J('quran.ar.json'), { norm } = await import('../www/js/quran/data.js'), { DAILY, DUAS } = await import('../www/js/quran/refs.js');
  for (const [s, a] of DAILY) assert.ok(a >= 1 && a <= ar.surahs[s - 1].n, `daily ${s}:${a}`);
  let n = 0; for (const [cat, list] of Object.entries(DUAS)) for (const e of list) { n++;
    const last = e.b || e.a; assert.ok(last <= ar.surahs[e.s - 1].n, `${cat} ${e.s}:${e.a}`);
    const text = norm(ar.surahs[e.s - 1].v.slice(e.a - 1, last).join(' '));
    assert.ok(text.includes(norm(e.kw)), `${cat} ${e.s}:${e.a} should contain "${e.kw}" but is "${text.slice(0, 80)}"`) }
  assert.ok(n >= 20);
});
test('license and attribution files ship with the data', () => { assert.ok(fs.existsSync(D('LICENSE-CC-BY-SA-4.0.txt'))); assert.ok(J('manifest.json').arabic.license.includes('CC-BY-SA')) });
