// Quran: surah/juz list, search, reader, bookmarks, notes, Khatmah, memorization mode, optional online audio.
import { S, save } from '../core/state.js';
import { t, nfmt } from '../core/i18n.js';
import { actions, changes, inputs, esc, openSheet, closeSheet, toast, topbar, section, progressBar, rerender, seg, empty, confirmSheet } from '../core/ui.js';
import { icon } from '../core/icons.js';
import { register, go } from '../core/router.js';
import { SURAHS, JUZ, idxOf, refOf, AYAH_COUNT } from './meta.js';
import { loadArabic, loadTrans, search } from './data.js';
import { RECITERS } from '../core/schema.js';
import { todayKey } from '../core/ctx.js';
import { addDays, daysBetween } from '../salah/engine.js';

let tab = 'surahs', q = '';
const pad = n => String(n).padStart(3, '0');
const trLang = () => S.set.reader.trans || (S.set.lang === 'fr' ? 'fr' : 'en');
/* ---------- Khatmah helpers ---------- */
export function khStats() {
  const kh = S.quran.khatmah; if (!kh) return null; const k = todayKey(), left = Math.max(1, kh.days - daysBetween(kh.start, k)), remain = Math.max(0, AYAH_COUNT - kh.readTo);
  const prev = Object.keys(kh.log).filter(d => d < k).sort().pop(); const base = prev ? kh.log[prev] : 0, readToday = Math.max(0, kh.readTo - base);
  return { pct: kh.readTo / AYAH_COUNT * 100, target: Math.ceil(remain / left), readToday, left, remain, done: remain === 0 };
}
function khCard() {
  const kh = S.quran.khatmah;
  if (!kh) return `<div class="card flat"><div class="r"><div><b>${t('khatmah')}</b><div class="muted small">${t('khIntro')}</div></div></div><div class="row-btns" style="justify-content:flex-start"><button class="btn sm" data-a="kh.new">${t('khStart')}</button></div></div>`;
  const s = khStats(), next = refOf(Math.min(AYAH_COUNT, kh.readTo + 1));
  return `<div class="card"><div style="display:flex;justify-content:space-between"><b>${t('khatmah')} · ${t('khDays', { n: kh.days })}</b>${kh.paused ? `<span class="tag">${t('paused')}</span>` : ''}</div>${progressBar(s.pct)}
  <div class="muted small" style="margin-block:8px">${s.done ? t('khDone') : t('khLine', { read: nfmt(kh.readTo), total: nfmt(AYAH_COUNT), target: nfmt(s.target), today: nfmt(s.readToday) })}</div>
  <div class="row-btns" style="justify-content:flex-start;margin:0">${s.done ? '' : `<a class="btn sm primary" href="#/quran/read/${next.s}/${next.a}">${t('continue')}</a>`}<button class="btn sm" data-a="kh.manage">${t('manage')}</button></div></div>`;
}
actions['kh.new'] = () => openSheet(`<h3>${t('khatmah')}</h3><p class="muted">${t('khIntro')}</p><div class="chips" style="margin-block:12px">${[30, 60, 90].map(n => `<button class="chip" data-a="kh.create" data-p="${n}">${t('khDays', { n })}</button>`).join('')}</div><label class="f" for="kh-n">${t('khCustom')}</label><input id="kh-n" type="number" min="1" max="730" value="45"><div class="row-btns"><button class="btn" data-a="sheet.close">${t('cancel')}</button><button class="btn primary" data-a="kh.create" data-p="custom">${t('khStart')}</button></div>`, { label: t('khatmah') });
actions['kh.create'] = p => { let n = p === 'custom' ? Math.round(Number(document.getElementById('kh-n').value)) : Number(p); if (!(n >= 1 && n <= 730)) return toast(t('invalid')); S.quran.khatmah = { days: n, start: todayKey(), paused: false, readTo: 0, log: {} }; save('quran'); closeSheet(true); rerender() };
actions['kh.manage'] = () => { const kh = S.quran.khatmah; openSheet(`<h3>${t('khatmah')}</h3><div class="row-btns" style="justify-content:flex-start"><button class="btn" data-a="kh.pause">${kh.paused ? t('resume') : t('pause')}</button><button class="btn" data-a="kh.new">${t('khChange')}</button><button class="btn danger" data-a="kh.end">${t('khEnd')}</button></div>`, { label: t('khatmah') }) };
actions['kh.pause'] = () => { S.quran.khatmah.paused = !S.quran.khatmah.paused; save('quran'); closeSheet(true); rerender() };
actions['kh.end'] = async () => { if (await confirmSheet({ title: t('khEnd'), body: t('khEndBody'), ok: t('khEnd'), danger: true })) { S.quran.khatmah = null; save('quran'); rerender() } };
function markRead(s, a) { const kh = S.quran.khatmah; if (!kh) return toast(t('khNone')); kh.readTo = idxOf(s, a); kh.log[todayKey()] = kh.readTo; save('quran'); toast(t('saved')); rerender() }

/* ---------- List ---------- */
const surahRow = i => { const s = SURAHS[i], fav = S.quran.favs.includes(i + 1);
  return `<div class="li"><a class="grow" style="display:flex;gap:12px;align-items:center;color:inherit;text-decoration:none;min-height:44px" href="#/quran/read/${i + 1}"><span class="tag tnum" style="min-width:34px;text-align:center">${i + 1}</span><span class="grow"><b>${esc(s[1])}</b><small>${t('ayahCount', { n: s[2] })} · ${t('type.' + s[3])}</small></span><span class="ar" style="font-size:24px;line-height:1.4">${esc(s[0])}</span></a><button class="icon-btn" data-a="q.fav" data-p="${i + 1}" aria-pressed="${fav}" aria-label="${t('revision')}: ${esc(s[1])}">${icon('star', 20, fav ? 'gold' : '')}</button></div>` };
actions['q.fav'] = n => { n = +n; const f = S.quran.favs, j = f.indexOf(n); j < 0 ? f.push(n) : f.splice(j, 1); save('quran'); rerender() };
actions['q.tab'] = v => { tab = v; q = ''; rerender() };
function listView() {
  const last = S.quran.last;
  const body = tab === 'surahs' ? `<div class="list">${SURAHS.map((_, i) => surahRow(i)).join('')}</div>`
    : tab === 'juz' ? `<div class="list">${JUZ.map((j, i) => `<a class="li" href="#/quran/read/${j[0]}/${j[1]}"><span class="tag tnum">${i + 1}</span><span class="grow"><b>${t('juz')} ${i + 1}</b><small>${esc(SURAHS[j[0] - 1][1])} ${j[0]}:${j[1]}</small></span>${icon('chevron', 18, 'flip')}</a>`).join('')}</div>`
    : savedView();
  return `<h1 style="margin-block-end:var(--s3)">${t('quran')}</h1>
  <input type="search" id="q-in" data-i="q.search" placeholder="${t('searchQuran')}" aria-label="${t('searchQuran')}" value="${esc(q)}" autocomplete="off">
  <div id="qres" aria-live="polite"></div>
  <div id="qmain">${last ? `<a class="card tint gold" style="display:block;color:inherit;text-decoration:none" href="#/quran/read/${last.s}/${last.a}"><div class="muted small">${t('lastRead')}</div><b style="font-size:19px">${esc(SURAHS[last.s - 1][1])} · ${last.s}:${last.a}</b></a>` : ''}${khCard()}${seg([['surahs', t('surahs')], ['juz', t('juz')], ['saved', t('saved2')]], tab, 'q.tab')}${body}</div>`;
}
function savedView() {
  const b = S.quran.bookmarks, f = S.quran.favs, n = Object.keys(S.quran.notes);
  if (!b.length && !f.length && !n.length) return empty('bookmark', t('nothingSaved'), t('nothingSavedBody'));
  return `${b.length ? `<h3 style="margin:var(--s4) 0 var(--s2)">${t('bookmarks')}</h3><div class="list">${b.map((x, i) => `<div class="li"><a class="grow" style="color:inherit;text-decoration:none" href="#/quran/read/${x.s}/${x.a}"><b>${esc(SURAHS[x.s - 1][1])} ${x.s}:${x.a}</b>${x.note ? `<small>${esc(x.note)}</small>` : ''}</a><button class="icon-btn" data-a="q.bmdel" data-p="${i}" aria-label="${t('delete')}">${icon('trash', 18)}</button></div>`).join('')}</div>` : ''}
  ${f.length ? `<h3 style="margin:var(--s4) 0 var(--s2)">${t('revision')}</h3><div class="list">${f.map(n2 => surahRow(n2 - 1)).join('')}</div>` : ''}
  ${n.length ? `<h3 style="margin:var(--s4) 0 var(--s2)">${t('notes')}</h3><div class="list">${n.map(k => { const [s, a] = k.split(':'); return `<a class="li" href="#/quran/read/${s}/${a}"><span class="grow"><b>${esc(SURAHS[s - 1][1])} ${k}</b><small>${esc(S.quran.notes[k].slice(0, 120))}</small></span></a>` }).join('')}</div>` : ''}`;
}
actions['q.bmdel'] = i => { S.quran.bookmarks.splice(+i, 1); save('quran'); rerender() };
let st;
inputs['q.search'] = (v, el) => { q = v; clearTimeout(st); st = setTimeout(async () => {
  const res = document.getElementById('qres'), main = document.getElementById('qmain'); if (!res) return;
  if (!q.trim()) { res.innerHTML = ''; main.hidden = false; return } main.hidden = true; res.innerHTML = '<div class="skeleton"></div>';
  try { const r = await search(q, S.set.lang), tr = await loadTrans(trLang()), ar = await loadArabic();
    if (document.getElementById('q-in').value !== q) return;
    res.innerHTML = !r.surahs.length && !r.ayahs.length ? empty('search', t('noResults'), t('noResultsBody')) :
      `${r.surahs.length ? `<div class="list">${r.surahs.map(n => surahRow(n - 1)).join('')}</div>` : ''}${r.ayahs.length ? `<div class="list">${r.ayahs.map(x => `<a class="li" href="#/quran/read/${x.s}/${x.a}" style="align-items:flex-start"><span class="grow"><b>${esc(SURAHS[x.s - 1][1])} ${x.s}:${x.a}</b><small style="color:var(--text);margin-block-start:4px">${esc(tr.v[x.s - 1][x.a - 1].slice(0, 160))}</small></span></a>`).join('')}</div>` : ''}`;
  } catch (e) { res.innerHTML = `<div class="card err">${t('loadErr')}</div>` } }, 250) };

/* ---------- Reader ---------- */
let au = null, now = { s: 0, a: 0 }, memo = false, revealed = new Set(), obs = null, lastSave = 0, quietRead = false;
const urlFor = (s, a) => `https://everyayah.com/data/${S.set.reader.reciter}/${pad(s)}${pad(a)}.mp3`;
function stopAudio() { if (au) { au.pause(); au.src = ''; au = null } now = { s: 0, a: 0 }; document.querySelectorAll('.ayah.playing').forEach(e => e.classList.remove('playing')); const p = document.getElementById('player'); if (p) p.remove() }
function playAyah(s, a) {
  if (!au) { au = new Audio(); au.preload = 'none';
    au.onended = () => { const r = S.set.reader.repeat, n = SURAHS[now.s - 1][2]; if (r === 'ayah') return playAyah(now.s, now.a); if (now.a < n) return playAyah(now.s, now.a + 1); if (r === 'surah') return playAyah(now.s, 1); stopAudio() };
    au.onerror = () => { toast(t('audioErr')); stopAudio() } }
  now = { s, a }; au.src = urlFor(s, a); au.playbackRate = S.set.reader.speed; au.play().catch(() => { toast(t('audioErr')); stopAudio() });
  try { navigator.mediaSession.metadata = new MediaMetadata({ title: `${SURAHS[s - 1][1]} ${s}:${a}`, artist: (RECITERS.find(r => r[0] === S.set.reader.reciter) || [])[1] || '' }) } catch (e) {}
  document.querySelectorAll('.ayah.playing').forEach(e => e.classList.remove('playing')); const el = document.getElementById(`a-${a}`); if (el && +el.dataset.s === s) { el.classList.add('playing'); el.scrollIntoView({ block: 'center', behavior: 'smooth' }) }
  drawPlayer();
}
function drawPlayer() {
  let p = document.getElementById('player'); if (!au || !now.s) { if (p) p.remove(); return }
  const html = `<button class="icon-btn" data-a="au.prev" aria-label="${t('prev')}">${icon('back', 20, 'flip')}</button><button class="icon-btn" data-a="au.toggle" aria-label="${au.paused ? t('play') : t('pause')}">${icon(au.paused ? 'play' : 'pause', 22)}</button><button class="icon-btn" data-a="au.next" aria-label="${t('next')}">${icon('chevron', 20, 'flip')}</button><span class="grow tnum small" style="flex:1">${esc(SURAHS[now.s - 1][1])} ${now.s}:${now.a}</span><button class="chip ${S.set.reader.repeat !== 'off' ? 'on' : ''}" data-a="au.repeat" aria-label="${t('repeat')}">${icon('repeat', 14)} ${t('rep.' + S.set.reader.repeat)}</button><button class="chip" data-a="au.speed">${S.set.reader.speed}×</button><button class="icon-btn" data-a="au.stop" aria-label="${t('close')}">${icon('x', 18)}</button>`;
  if (!p) { p = document.createElement('div'); p.id = 'player'; p.className = 'player'; document.getElementById('view').appendChild(p) } p.innerHTML = html;
}
actions['au.play'] = p => { const [s, a] = p.split(':').map(Number); if (now.s === s && now.a === a && au && !au.paused) { au.pause(); drawPlayer() } else playAyah(s, a) };
actions['au.toggle'] = () => { if (!au) return; au.paused ? au.play().catch(() => {}) : au.pause(); drawPlayer() };
actions['au.next'] = () => { if (now.a < SURAHS[now.s - 1][2]) playAyah(now.s, now.a + 1) }; actions['au.prev'] = () => { if (now.a > 1) playAyah(now.s, now.a - 1) };
actions['au.stop'] = stopAudio;
actions['au.repeat'] = () => { const o = ['off', 'ayah', 'surah'], r = S.set.reader; r.repeat = o[(o.indexOf(r.repeat) + 1) % 3]; save('set'); drawPlayer() };
actions['au.speed'] = () => { const o = [0.75, 1, 1.25, 1.5, 2], r = S.set.reader; r.speed = o[(o.indexOf(r.speed) + 1) % o.length]; save('set'); if (au) au.playbackRate = r.speed; drawPlayer() };
actions['r.bm'] = p => { const [s, a] = p.split(':').map(Number), b = S.quran.bookmarks, j = b.findIndex(x => x.s === s && x.a === a); j < 0 ? b.push({ s, a, note: '', ts: Date.now() }) : b.splice(j, 1); save('quran'); toast(j < 0 ? t('bookmarked') : t('removed')); rerender() };
actions['r.note'] = p => { const k = p; openSheet(`<h3>${t('notes')} · ${k}</h3><textarea id="nt" maxlength="2000">${esc(S.quran.notes[k] || '')}</textarea><div class="row-btns"><button class="btn" data-a="sheet.close">${t('cancel')}</button><button class="btn primary" data-a="r.notesave" data-p="${k}">${t('save')}</button></div>`, { label: t('notes') }) };
actions['r.notesave'] = k => { const v = document.getElementById('nt').value.trim(); v ? S.quran.notes[k] = v.slice(0, 2000) : delete S.quran.notes[k]; save('quran'); closeSheet(true); rerender() };
actions['r.readto'] = p => { const [s, a] = p.split(':').map(Number); markRead(s, a) };
actions['r.reveal'] = n => { revealed.has(n) ? revealed.delete(n) : revealed.add(n); rerender() };
actions['r.opts'] = () => openSheet(`<h3>${t('readerOptions')}</h3>
  <label class="f">${t('display')}</label>${seg([['ar', t('arabicOnly')], ['both', t('both')], ['tr', t('translationOnly')]], S.set.reader.mode, 'r.mode')}
  <label class="f">${t('translation')}</label>${seg([['en', 'English · Saheeh Intl.'], ['fr', 'Français · Hamidullah']], S.set.reader.trans, 'r.trans')}
  <label class="f" for="r-size">${t('fontSize')}: <span id="r-size-v">${S.set.reader.size}</span></label><input id="r-size" type="range" min="20" max="56" step="2" value="${S.set.reader.size}" data-c="r.size">
  <label class="f" for="r-lh">${t('lineSpacing')}</label><input id="r-lh" type="range" min="1.6" max="3" step="0.1" value="${S.set.reader.lh}" data-c="r.lh">
  <label class="row-toggle"><span><b>${t('nightReading')}</b></span><input type="checkbox" class="switch" role="switch" data-c="r.night" ${S.set.reader.night ? 'checked' : ''}></label>
  <label class="row-toggle"><span><b>${t('memorize')}</b><small class="muted">${t('memorizeHint')}</small></span><input type="checkbox" class="switch" role="switch" data-c="r.memo" ${memo ? 'checked' : ''}></label>
  <label class="f" for="r-rec">${t('reciter')}</label><select id="r-rec" data-c="r.reciter">${RECITERS.map(r => `<option value="${r[0]}" ${r[0] === S.set.reader.reciter ? 'selected' : ''}>${r[1]}</option>`).join('')}</select><p class="muted small">${t('audioNote')}</p>
  <div class="row-btns"><button class="btn primary" data-a="sheet.close">${t('ok')}</button></div>`, { label: t('readerOptions') });
const setR = (k, v) => { S.set.reader[k] = v; save('set'); closeSheet(true); rerender(); setTimeout(() => actions['r.opts'](), 0) };
actions['r.mode'] = v => setR('mode', v); actions['r.trans'] = v => setR('trans', v);
changes['r.size'] = v => { S.set.reader.size = +v; save('set'); applyVars() }; changes['r.lh'] = v => { S.set.reader.lh = +v; save('set'); applyVars() };
changes['r.night'] = v => { S.set.reader.night = v; save('set'); rerender() }; changes['r.memo'] = v => { memo = v; revealed.clear(); rerender() }; changes['r.reciter'] = v => { S.set.reader.reciter = v; save('set') };
function applyVars() { const r = document.querySelector('.reader'); if (r) { r.style.setProperty('--rsz', S.set.reader.size + 'px'); r.style.setProperty('--rlh', S.set.reader.lh) } const v = document.getElementById('r-size-v'); if (v) v.textContent = S.set.reader.size }

async function readerView(params, opts = {}) {
  const s = Number(params.s), anchor = params.a ? Number(params.a) : 0; quietRead = !!opts.quiet;
  if (!(s >= 1 && s <= 114)) return empty('search', t('notFound'), '');
  const info = SURAHS[s - 1]; let ar, tr;
  try { [ar, tr] = await Promise.all([loadArabic(), loadTrans(trLang())]) } catch (e) { return `${topbar(info[1])}<div class="card err">${t('loadErr')}<div class="row-btns"><button class="btn" data-a="app.reload">${t('retry')}</button></div></div>` }
  const R = S.set.reader, mode = R.mode, v = ar.surahs[s - 1].v, T = tr.v[s - 1], bm = S.quran.bookmarks;
  const bis = s !== 1 && s !== 9 ? `<div class="bismillah ar">${esc(ar.surahs[0].v[0])}</div>` : '';
  const ay = v.map((txt, i) => { const a = i + 1, k = `${s}:${a}`, isBm = bm.some(x => x.s === s && x.a === a), hide = memo && !revealed.has(a);
    return `<article class="ayah ${hide ? 'hidden-ayah' : ''}" id="a-${a}" data-s="${s}" data-a="${a}">
    ${mode !== 'tr' ? `<p class="ar" ${hide ? `data-a="r.reveal" data-p="${a}" role="button" tabindex="0" aria-label="${t('reveal')}"` : ''}>${esc(txt)}<span class="num">${a}</span></p>` : `<span class="num" style="margin:0 0 6px">${a}</span>`}
    ${mode !== 'ar' && !(memo && mode === 'both') ? `<p class="tr">${esc(T[i])}</p>` : mode !== 'ar' && memo ? `<p class="tr" ${hide ? 'style="filter:blur(0)"' : ''}>${esc(T[i])}</p>` : ''}
    ${quietRead ? '' : `<div class="tools"><button class="chip" data-a="au.play" data-p="${k}" aria-label="${t('play')} ${k}">${icon('play', 14)} ${t('play')}</button><button class="chip ${isBm ? 'on' : ''}" aria-pressed="${isBm}" data-a="r.bm" data-p="${k}">${icon('bookmark', 14)}</button><button class="chip ${S.quran.notes[k] ? 'on' : ''}" data-a="r.note" data-p="${k}" aria-label="${t('notes')} ${k}">${icon('edit', 14)}</button>${S.quran.khatmah ? `<button class="chip" data-a="r.readto" data-p="${k}">${icon('check', 14)} ${t('readHere')}</button>` : ''}</div>${S.quran.notes[k] ? `<p class="muted small" style="margin:6px 0 0">${esc(S.quran.notes[k])}</p>` : ''}`}</article>` }).join('');
  const html = `${quietRead ? `<header class="topbar"><button class="icon-btn" data-a="quiet.exit" aria-label="${t('exitQuiet')}">${icon('x')}</button><h1>${esc(info[1])}</h1><span></span></header>` : topbar(info[1], true, `<button class="icon-btn" data-a="q.fav" data-p="${s}" aria-label="${t('revision')}">${icon('star', 20, S.quran.favs.includes(s) ? 'gold' : '')}</button><button class="icon-btn" data-a="r.opts" aria-label="${t('readerOptions')}">${icon('settings', 20)}</button>${memo ? '' : `<a class="icon-btn" href="#/quiet/read/${s}" aria-label="${t('quietMode')}">${icon('quiet', 20)}</a>`}`)}
  <div class="reader ${R.night ? 'night' : ''}" style="--rsz:${R.size}px;--rlh:${R.lh}">
  <div class="center" style="margin-block:var(--s3)"><div class="ar" style="font-size:36px;line-height:1.5;color:var(--gold-light)">${esc(info[0])}</div><div class="muted">${esc(tr.names[s - 1])} · ${t('ayahCount', { n: info[2] })} · ${t('type.' + info[3])}</div></div>${bis}${ay}
  <div class="row-btns" style="justify-content:space-between">${s > 1 ? `<a class="btn" href="#/quran/read/${s - 1}">${icon('back', 16, 'flip')} ${esc(SURAHS[s - 2][1])}</a>` : '<span></span>'}${s < 114 ? `<a class="btn" href="#/quran/read/${s + 1}">${esc(SURAHS[s][1])} ${icon('chevron', 16, 'flip')}</a>` : ''}</div></div>`;
  return { html, mount() {
    if (anchor) { const el = document.getElementById('a-' + anchor); if (el) setTimeout(() => el.scrollIntoView({ block: 'start' }), 30) }
    if (!quietRead) { obs = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting && Date.now() - lastSave > 1500) { lastSave = Date.now(); S.quran.last = { s: +e.target.dataset.s, a: +e.target.dataset.a }; save('quran') } }, { rootMargin: '-15% 0px -70% 0px' }); document.querySelectorAll('.ayah').forEach(e => obs.observe(e)) }
    if (au && now.s === s) { const el = document.getElementById('a-' + now.a); if (el) el.classList.add('playing'); drawPlayer() }
  }, unmount() { if (obs) obs.disconnect(); obs = null; if (location.hash.indexOf('quran/read') < 0 && location.hash.indexOf('quiet/read') < 0) stopAudio() } };
}
actions['quiet.exit'] = () => history.length > 1 ? history.back() : go('quran');
register('quran', 'quran', listView); register('quran/read/:s', 'quran', p => readerView(p)); register('quran/read/:s/:a', 'quran', p => readerView(p));
register('quiet/read/:s', 'quran', p => readerView(p, { quiet: true }), { quiet: true });
