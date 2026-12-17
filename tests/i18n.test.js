const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..', 'www', 'js');
const load = async l => (await import(`../www/js/core/lang/${l}.js`)).default;
const ph = s => (s.match(/\{[a-zA-Z]+\}/g) || []).sort().join(',');
test('French and Arabic have exactly the English keys and the same placeholders', async () => {
  const en = await load('en'), fr = await load('fr'), ar = await load('ar');
  for (const [name, d] of [['fr', fr], ['ar', ar]]) {
    const missing = Object.keys(en).filter(k => !(k in d)), extra = Object.keys(d).filter(k => !(k in en));
    assert.deepEqual(missing, [], `${name} missing`); assert.deepEqual(extra, [], `${name} extra`);
    for (const k of Object.keys(en)) { assert.ok(d[k] && d[k].trim(), `${name}.${k} empty`); assert.equal(ph(d[k]), ph(en[k]), `${name}.${k} placeholders`) }
  }
});
function walk(d) { return fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? (e.name === 'lang' ? [] : walk(path.join(d, e.name))) : e.name.endsWith('.js') ? [path.join(d, e.name)] : []) }
test('every translation key used in the code exists', async () => {
  const en = await load('en'), used = new Set();
  for (const f of walk(root)) { const s = fs.readFileSync(f, 'utf8'); for (const m of s.matchAll(/\bt\('([A-Za-z0-9_.]+)'/g)) used.add(m[1]) }
  const dyn = { 'p.': ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'], 'st.': ['ontime', 'late', 'missed', 'na'], 'rs.': ['sleep', 'work', 'travel', 'forgot', 'low', 'busy'], 'gcat.': ['salah', 'quran', 'dhikr', 'character', 'knowledge', 'custom'], 'type.': ['meccan', 'medinan'], 'rep.': ['off', 'ayah', 'surah'], 'nav.': ['home', 'quran', 'worship', 'growth', 'more'], 'ms.': ['error', 'denied', 'nogeo'], 'msg.': ['0', '1', '2', '3', 'all'], 'oc.': ['newYear', 'ashura', 'ramadanStart', 'eidFitr', 'arafah', 'eidAdha'] };
  const { DUAS } = await import('../www/js/quran/refs.js'); dyn['dc.'] = Object.keys(DUAS);
  const { HIJRI_MONTHS } = await import('../www/js/core/ctx.js').catch(() => ({ HIJRI_MONTHS: ['muharram', 'safar', 'rabi1', 'rabi2', 'jumada1', 'jumada2', 'rajab', 'shaban', 'ramadan', 'shawwal', 'dhulqada', 'dhulhijja'] })); dyn['hm.'] = HIJRI_MONTHS;
  dyn['ins.'] = ['moreThanLast', 'monthUp', 'bestPrayer', 'fajrReminder', 'keepLogging', 'reason_sleep', 'reason_work', 'reason_travel', 'reason_forgot', 'reason_low', 'reason_busy'];
  dyn['gs.'] = ['salah.fajr', 'salah.five', 'salah.focus', 'quran.daily', 'quran.memorize', 'quran.listen', 'dhikr.morning', 'dhikr.evening', 'dhikr.istighfar', 'character.patience', 'character.gratitude', 'character.parents', 'character.backbiting', 'knowledge.seerah', 'knowledge.arabic', 'knowledge.study'];
  for (const [p, l] of Object.entries(dyn)) l.forEach(x => used.add(p + x));
  const missing = [...used].filter(k => !(k in en) && !k.endsWith('.')); assert.deepEqual(missing, []);
});
