// Stamps www/sw.js with a build id and the full list of files to precache. Usage: node scripts/stamp-build.mjs [wwwDir]
import fs from 'node:fs'; import path from 'node:path';
const www = path.resolve(process.argv[2] || path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'www'));
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const files = walk(www).map(f => path.relative(www, f).split(path.sep).join('/')).filter(f => f !== 'sw.js' && !f.endsWith('.map') && !f.endsWith('.md') && !f.startsWith('data/quran/LICENSE')).sort();
const build = (process.env.GITHUB_SHA || '').slice(0, 7) || Date.now().toString(36);
const f = path.join(www, 'sw.js'); let s = fs.readFileSync(f, 'utf8');
if (!s.includes("'istiqama-__BUILD__'") || !s.includes('/*PRECACHE*/')) { console.error('sw.js is already stamped or has no markers'); process.exit(1) }
s = s.replace(/\/\*PRECACHE\*\/[\s\S]*?\/\*END\*\//, JSON.stringify(files)).replace("'istiqama-__BUILD__'", `'istiqama-${build}'`);
fs.writeFileSync(f, s); console.log(`stamped ${files.length} files, build ${build}`);
