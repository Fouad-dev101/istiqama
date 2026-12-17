// Worship: digital Tasbih (multiple counters) and a library of Quranic supplications. Hadith-based adhkar are intentionally not included yet.
import { S, save } from '../core/state.js';
import { t, nfmt } from '../core/i18n.js';
import { actions, changes, esc, openSheet, closeSheet, toast, topbar, section, rerender, seg, empty, confirmSheet } from '../core/ui.js';
import { icon } from '../core/icons.js';
import { register, go } from '../core/router.js';
import { TASBIH_PRESETS } from '../core/schema.js';
import { DUAS } from '../quran/refs.js';
import { SURAHS } from '../quran/meta.js';
import { loadArabic, loadTrans, norm } from '../quran/data.js';

let tab = 'tasbih', cat = 'all', dq = '', vib = true;
actions['w.tab'] = v => { tab = v; rerender() };
const active = () => S.tasbih.counters.find(c => c.id === S.tasbih.active) || S.tasbih.counters[0];
const uid = () => 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
function tasbihBody(quiet) {
  const c = active();
  if (!c) return `${empty('beads', t('noCounters'), t('noCountersBody'))}<div class="card"><div class="chips">${TASBIH_PRESETS.map(p => `<button class="chip" data-a="tb.preset" data-p="${p.id}"><span class="ar" style="font-size:18px;line-height:1.4">${esc(p.ar)}</span> ${esc(p.tr)}</button>`).join('')}</div><div class="row-btns" style="justify-content:flex-start"><button class="btn" data-a="tb.new">${icon('plus', 16)} ${t('customCounter')}</button></div></div>`;
  const pct = c.target ? Math.min(100, c.count / c.target * 100) : 0;
  return `<div class="center" style="margin-block-start:var(--s3)">${c.ar ? `<div class="ar" style="font-size:34px;line-height:1.6;color:var(--gold-light)">${esc(c.ar)}</div>` : ''}<b>${esc(c.name)}</b>${c.target ? `<div class="muted small tnum">${t('target')}: ${nfmt(c.target)}</div>` : ''}</div>
  <button class="tasbih-btn" data-a="tb.tap" aria-label="${t('count')}: ${c.count}"><span><span class="n tnum" id="tb-n">${nfmt(c.count)}</span>${c.target ? `<span class="muted small tnum">/ ${nfmt(c.target)}</span>` : ''}</span></button>
  ${quiet ? '' : `<div class="row-btns" style="justify-content:center;margin:0"><button class="btn" data-a="tb.undo">${icon('undo', 16)} ${t('undo')}</button><button class="btn" data-a="tb.reset">${t('reset')}</button><button class="btn" data-a="tb.edit">${icon('edit', 16)} ${t('edit')}</button></div>
  <p class="center muted small">${t('lifetime')}: <span class="tnum">${nfmt(c.total)}</span></p>
  ${S.tasbih.counters.length > 1 || true ? `<h3 style="margin:var(--s4) 0 var(--s2)">${t('counters')}</h3><div class="list">${S.tasbih.counters.map(x => `<button class="li" data-a="tb.pick" data-p="${x.id}" aria-pressed="${x.id === c.id}"><span class="grow"><b>${esc(x.name)}</b><small class="tnum">${nfmt(x.count)}${x.target ? ' / ' + nfmt(x.target) : ''}</small></span>${x.id === c.id ? icon('check', 18, 'gold') : ''}</button>`).join('')}</div>
  <div class="chips">${TASBIH_PRESETS.filter(p => !S.tasbih.counters.some(x => x.id === p.id)).map(p => `<button class="chip" data-a="tb.preset" data-p="${p.id}">${icon('plus', 12)} ${esc(p.tr)}</button>`).join('')}<button class="chip" data-a="tb.new">${icon('plus', 12)} ${t('customCounter')}</button></div>` : ''}
  <label class="row-toggle" style="margin-block-start:var(--s4)"><span><b>${t('haptic')}</b></span><input type="checkbox" class="switch" role="switch" data-c="tb.vib" ${vib ? 'checked' : ''}></label>
  <div class="row-btns" style="justify-content:center"><a class="btn" href="#/quiet/tasbih">${icon('quiet', 16)} ${t('quietMode')}</a></div>`}`;
}
actions['tb.tap'] = () => { const c = active(); if (!c) return; c.count++; c.total++; save('tasbih'); const n = document.getElementById('tb-n'); if (n) n.textContent = nfmt(c.count);
  if (vib && navigator.vibrate) navigator.vibrate(c.target && c.count === c.target ? [30, 40, 60] : 12); if (c.target && c.count === c.target) toast(t('targetReached')); const b = document.querySelector('.tasbih-btn'); if (b) b.setAttribute('aria-label', t('count') + ': ' + c.count) };
actions['tb.undo'] = () => { const c = active(); if (c && c.count > 0) { c.count--; c.total = Math.max(0, c.total - 1); save('tasbih'); rerender() } };
actions['tb.reset'] = () => { const c = active(); if (c) { c.count = 0; save('tasbih'); rerender() } };
actions['tb.pick'] = id => { S.tasbih.active = id; save('tasbih'); rerender() };
actions['tb.preset'] = id => { const p = TASBIH_PRESETS.find(x => x.id === id); if (!p || S.tasbih.counters.some(c => c.id === id)) return; S.tasbih.counters.push({ id, name: p.tr, ar: p.ar, target: p.target, count: 0, total: 0 }); S.tasbih.active = id; save('tasbih'); rerender() };
changes['tb.vib'] = v => { vib = v };
function cform(c) { return `<h3>${c ? t('edit') : t('customCounter')}</h3><label class="f" for="tb-name">${t('name')}</label><input id="tb-name" maxlength="60" value="${esc(c ? c.name : '')}"><label class="f" for="tb-ar">${t('arabicText')} <span class="muted">(${t('optional')})</span></label><input id="tb-ar" dir="rtl" maxlength="120" class="ar" style="line-height:1.6" value="${esc(c ? c.ar : '')}"><label class="f" for="tb-target">${t('target')} <span class="muted">(0 = ${t('noTarget')})</span></label><input id="tb-target" type="number" min="0" max="100000" value="${c ? c.target : 33}"><div class="row-btns">${c ? `<button class="btn danger" data-a="tb.del">${t('delete')}</button>` : ''}<button class="btn" data-a="sheet.close">${t('cancel')}</button><button class="btn primary" data-a="tb.save" data-p="${c ? c.id : ''}">${t('save')}</button></div>` }
actions['tb.new'] = () => openSheet(cform(null), { label: t('customCounter') }); actions['tb.edit'] = () => openSheet(cform(active()), { label: t('edit') });
actions['tb.save'] = id => { const name = document.getElementById('tb-name').value.trim(), ar = document.getElementById('tb-ar').value.trim(), target = Math.round(Number(document.getElementById('tb-target').value) || 0); if (!name) return toast(t('invalid'));
  if (id) { const c = S.tasbih.counters.find(x => x.id === id); Object.assign(c, { name, ar, target: Math.max(0, Math.min(100000, target)) }) } else { const c = { id: uid(), name, ar, target: Math.max(0, Math.min(100000, target)), count: 0, total: 0 }; S.tasbih.counters.push(c); S.tasbih.active = c.id }
  save('tasbih'); closeSheet(true); rerender() };
actions['tb.del'] = async () => { const c = active(); if (c && await confirmSheet({ title: t('delete'), body: c.name, ok: t('delete'), danger: true })) { S.tasbih.counters = S.tasbih.counters.filter(x => x.id !== c.id); S.tasbih.active = (S.tasbih.counters[0] || {}).id || null; save('tasbih'); rerender() } };

/* ---------- Duas (Quranic) ---------- */
actions['d.cat'] = v => { cat = v; rerender() };
actions['d.fav'] = k => { const f = S.quran.duaFavs, j = f.indexOf(k); j < 0 ? f.push(k) : f.splice(j, 1); save('quran'); rerender() };
async function duasBody() {
  const cats = Object.keys(DUAS); let ar, tr;
  try { [ar, tr] = await Promise.all([loadArabic(), loadTrans(S.set.lang === 'fr' ? 'fr' : 'en')]) } catch (e) { return `<div class="card err">${t('loadErr')}</div>` }
  const all = []; for (const c of cats) for (const e of DUAS[c]) all.push({ c, ...e });
  const q = dq.trim().toLowerCase(), nq = norm(dq);
  const text = e => { const rng = []; for (let a = e.a; a <= (e.b || e.a); a++) rng.push(a); return { ar: rng.map(a => ar.surahs[e.s - 1].v[a - 1]).join(' '), tr: rng.map(a => tr.v[e.s - 1][a - 1]).join(' ') } };
  let list = all.filter(e => cat === 'all' || (cat === 'fav' ? S.quran.duaFavs.includes(`${e.s}:${e.a}`) : e.c === cat));
  if (q.length >= 2) list = list.filter(e => { const x = text(e); return x.tr.toLowerCase().includes(q) || norm(x.ar).includes(nq) || t('dc.' + e.c).toLowerCase().includes(q) });
  const chips = [['all', t('all')], ['fav', t('favorites')], ...cats.map(c => [c, t('dc.' + c)])];
  return `<input type="search" data-i="d.search" placeholder="${t('searchDuas')}" aria-label="${t('searchDuas')}" value="${esc(dq)}" id="d-in"><div class="chips" style="margin-block:var(--s2)">${chips.map(([v, l]) => `<button class="chip ${cat === v ? 'on' : ''}" aria-pressed="${cat === v}" data-a="d.cat" data-p="${v}">${esc(l)}</button>`).join('')}</div>
  <div id="d-list">${list.length ? list.map(e => { const x = text(e), k = `${e.s}:${e.a}`, ref = `${SURAHS[e.s - 1][1]} ${e.s}:${e.a}${e.b ? '–' + e.b : ''}`, fav = S.quran.duaFavs.includes(k);
    return `<article class="card dua"><span class="tag">${t('dc.' + e.c)}</span><p class="ar" style="margin-block:var(--s3)">${esc(x.ar)}</p><p>${esc(x.tr)}</p><div class="r" style="display:flex;justify-content:space-between;align-items:center"><span class="muted small">${t('quranRef')} ${esc(ref)}</span><span style="display:flex;gap:6px"><a class="chip" href="#/quran/read/${e.s}/${e.a}">${t('readSurah')}</a><button class="icon-btn" data-a="d.fav" data-p="${k}" aria-pressed="${fav}" aria-label="${t('favorites')}">${icon('star', 20, fav ? 'gold' : '')}</button></span></div></article>` }).join('') : empty('search', t('noResults'), t('noResultsBody'))}</div>`;
}
import { inputs } from '../core/ui.js';
inputs['d.search'] = v => { dq = v; clearTimeout(inputs._t); inputs._t = setTimeout(async () => { const el = document.getElementById('d-list'); if (!el) return; const body = await duasBody(); const tmp = document.createElement('div'); tmp.innerHTML = body; const nl = tmp.querySelector('#d-list'); if (nl && document.getElementById('d-list')) document.getElementById('d-list').innerHTML = nl.innerHTML }, 250) };
function adhkarBody() { return `<div class="card tint gold">${icon('info', 22, 'gold')}<h3 style="margin-block:8px">${t('adhkarTitle')}</h3><p class="muted">${t('adhkarBody')}</p><button class="btn" data-a="w.tab" data-p="duas">${t('openDuas')}</button></div>` }

register('worship', 'worship', async () => `<h1 style="margin-block-end:var(--s3)">${t('worship')}</h1>${seg([['tasbih', t('tasbih')], ['duas', t('duas')], ['adhkar', t('adhkar')]], tab, 'w.tab')}${tab === 'tasbih' ? tasbihBody(false) : tab === 'duas' ? await duasBody() : adhkarBody()}`);
register('quiet/tasbih', 'worship', () => `<header class="topbar"><button class="icon-btn" data-a="quiet.exit" aria-label="${t('exitQuiet')}">${icon('x')}</button><h1>${t('tasbih')}</h1><span></span></header>${tasbihBody(true)}`, { quiet: true });
