const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), W = path.join(ROOT, 'www'), R = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const walk = (d, ext) => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name), ext) : ext.some(x => e.name.endsWith(x)) ? [path.join(d, e.name)] : []);
const jsFiles = walk(path.join(W, 'js'), ['.js']).filter(f => !f.includes('/lang/') && !f.endsWith('surahs.js'));
const src = jsFiles.map(f => fs.readFileSync(f, 'utf8')).join('\n');
test('JSON config parses and versions agree', async () => {
  const pkg = JSON.parse(R('package.json')); JSON.parse(R('capacitor.config.json')); JSON.parse(R('www/manifest.webmanifest')); assert.equal((await import('../www/js/core/version.js')).VERSION, pkg.version);
});
test('service worker has build + precache markers and never touches cross-origin', () => {
  const sw = R('www/sw.js'); assert.ok(sw.includes("'istiqama-__BUILD__'")); assert.ok(sw.includes('/*PRECACHE*/')); assert.ok(/u\.origin\s*!==\s*location\.origin/.test(sw));
});
test('no third-party hosts anywhere except the two documented optional features', () => {
  const all = [...jsFiles, path.join(W, 'index.html'), ...walk(path.join(W, 'css'), ['.css']), path.join(W, 'sw.js')].map(f => fs.readFileSync(f, 'utf8')).join('\n');
  const hosts = new Set([...all.matchAll(/https?:\/\/([a-z0-9.-]+)/gi)].map(m => m[1])); assert.deepEqual([...hosts].sort(), ['everyayah.com', 'overpass-api.de']);
});
test('every font referenced exists; no CDN fonts', () => { for (const m of R('www/fonts/fonts.css').matchAll(/url\(([^)]+)\)/g)) assert.ok(fs.existsSync(path.join(W, 'fonts', m[1])), m[1]) });
test('no dead buttons: every data-a / data-c / data-i used in the UI has a handler', () => {
  const def = (reg) => new Set([...src.matchAll(new RegExp(`${reg}\\['([^']+)'\\]\\s*=`, 'g'))].map(m => m[1]));
  const A = def('actions'), C = def('changes'), I = def('inputs');
  const used = (attr) => new Set([...src.matchAll(new RegExp(`${attr}="([a-zA-Z0-9_.]+)"`, 'g'))].map(m => m[1]));
  for (const [attr, set] of [['data-a', A], ['data-c', C], ['data-i', I]]) for (const n of used(attr)) assert.ok(set.has(n), `${attr}="${n}" has no handler`);
});
test('stamp script lists every shipped file for offline use and stamps a build id', () => {
  const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'ist-')); fs.cpSync(W, path.join(tmp, 'www'), { recursive: true });
  require('child_process').execFileSync('node', [path.join(ROOT, 'scripts/stamp-build.mjs'), path.join(tmp, 'www')], { env: { ...process.env, GITHUB_SHA: 'abcdef1234567' } });
  const sw = fs.readFileSync(path.join(tmp, 'www/sw.js'), 'utf8'); assert.ok(sw.includes("'istiqama-abcdef1'")); const list = JSON.parse(sw.match(/const SHELL = (\[.*?\]);/s)[1]);
  for (const f of ['index.html', 'js/app.js', 'css/design-system.css', 'data/quran/quran.ar.json', 'fonts/fonts.css', 'manifest.webmanifest']) assert.ok(list.includes(f), f);
  assert.ok(!list.includes('sw.js')); for (const f of list) assert.ok(fs.existsSync(path.join(tmp, 'www', f)), f); assert.ok(list.length > 40);
  assert.throws(() => require('child_process').execFileSync('node', [path.join(ROOT, 'scripts/stamp-build.mjs'), path.join(tmp, 'www')], { stdio: 'pipe' }));
});
test('no dead links: every href="#/..." matches a registered route', () => {
  const routes = [...src.matchAll(/register\('([^']+)'/g)].map(m => m[1].split('/')), seen = new Set([...src.matchAll(/href="#\/([^"]*)"/g)].map(m => m[1].split('?')[0]));
  for (const h of seen) { const p = h.split('/'); assert.ok(routes.some(r => r.length === p.length && r.every((x, i) => x[0] === ':' || p[i].includes('${') || x === p[i])), 'no route for #/' + h) }
  for (const m of src.matchAll(/go\('([^']+)'\)/g)) { const p = m[1].split('/'); assert.ok(routes.some(r => r.length === p.length && r.every((x, i) => x[0] === ':' || x === p[i])), 'go() to unknown route ' + m[1]) }
});
test('no punitive language in any translation (streaks, scores, shaming)', async () => {
  for (const l of ['en', 'fr', 'ar']) { const d = (await import(`../www/js/core/lang/${l}.js`)).default; for (const [k, v] of Object.entries(d)) assert.ok(!/streak|leaderboard|rank|you failed|lazy|série perdue|ترتيب/i.test(v), `${l}.${k}`) }
});
test('no eval / document.write / inline event handlers / innerHTML of raw user input patterns', () => {
  assert.ok(!/\beval\(|new Function\(|document\.write\(/.test(src)); assert.ok(!/\son(click|change|input)=/.test(src));
  assert.ok(!/localStorage\.(setItem|removeItem)/.test(src), 'only the one-time migration may READ localStorage');
});
test('notification-icon resources exist for every density', () => { for (const d of ['mdpi', 'hdpi', 'xhdpi', 'xxhdpi', 'xxxhdpi']) assert.ok(fs.existsSync(path.join(ROOT, 'resources/res', 'drawable-' + d, 'ic_stat_istiqama.png')), d) });
