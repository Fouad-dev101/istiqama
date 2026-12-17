// Home dashboard, Salah tracker, prayer editing sheet, Qada.
import { S, save, saveDay } from '../core/state.js';
import { t, nfmt, keyFmt, dateFmt } from '../core/i18n.js';
import { actions, esc, openSheet, closeSheet, toast, ring, empty, topbar, section, progressBar, rerender, seg } from '../core/ui.js';
import { icon, logoMark } from '../core/icons.js';
import { register, go } from '../core/router.js';
import * as E from './engine.js';
import { rangeStats, insights, REASONS, DONE } from './stats.js';
import { clock, sched, todayKey, fmtT, pname, hijriNow, hijriText, longDate, isFriday, pager } from '../core/ctx.js';
import { SURAHS } from '../quran/surahs.js'; import { DAILY, FRIDAY } from '../quran/refs.js';
import { loadArabic, loadTrans, indexer } from '../quran/data.js';

const entry = (k, i) => S.days[k] && S.days[k][E.PRAYERS[i]];
export function setEntry(k, i, o) {
  S.days[k] = S.days[k] || {}; if (o) S.days[k][E.PRAYERS[i]] = o; else delete S.days[k][E.PRAYERS[i]];
  if (!Object.keys(S.days[k]).length) delete S.days[k]; saveDay(k);
}
export const dayCount = k => E.PRAYERS.reduce((a, _, i) => { const e = entry(k, i); return a + (e && DONE(e.s) ? 1 : 0) }, 0);
export const dayApplicable = k => E.PRAYERS.reduce((a, _, i) => { const e = entry(k, i); return a + (e && e.s === 'na' ? 0 : 1) }, 0);
const statsCtx = () => { const sc = sched(); return { todayKey: sc.key, pending: new Set(E.PRAYERS.map((_, i) => i).filter(i => sc.times[i] > clock())) } };
const parse = p => { const [k, i] = p.split('|'); return [k, +i] };
const icoFor = s => s === 'ontime' || s === 'late' ? 'check' : s === 'missed' ? 'x' : 'minus';

function prow(k, i, tt, isNow) {
  const e = entry(k, i), future = k > todayKey(), notYet = k === todayKey() && isFinite(tt[i]) && tt[i] > clock();
  const right = e ? `<button class="chip st-${e.s}" data-a="p.edit" data-p="${k}|${i}" aria-label="${t('edit')} ${pname(i)}">${icon(icoFor(e.s), 14)} ${t('st.' + e.s)}${e.t ? ' · ' + esc(e.t) : ''}</button>`
    : future ? `<span class="muted small">${t('upcoming')}</span>` : notYet ? `<span class="muted small">${t('upcoming')}</span><button class="icon-btn" data-a="p.edit" data-p="${k}|${i}" aria-label="${t('edit')} ${pname(i)}">${icon('edit', 18)}</button>` : `<button class="btn sm primary" data-a="p.mark" data-p="${k}|${i}">${t('mark')}</button><button class="icon-btn" data-a="p.edit" data-p="${k}|${i}" aria-label="${t('edit')} ${pname(i)}">${icon('edit', 18)}</button>`;
  return `<div class="prow ${isNow ? 'now' : ''}"><div><div class="pn">${pname(i)}${isNow ? ` <span class="tag">${t('now')}</span>` : ''}</div><div class="muted pt tnum">${fmtT(tt[i])}</div>${e && e.n ? `<div class="muted small">${esc(e.n)}</div>` : ''}</div><div style="display:flex;gap:6px;align-items:center">${right}</div></div>`;
}
export function rowsFor(k, nowIdx = -1) { const tt = E.prayerTimes(k, S.loc, S.set); return E.PRAYERS.map((_, i) => prow(k, i, tt, i === nowIdx)).join('') }

actions['p.mark'] = p => {
  const [k, i] = parse(p), sc = sched();
  if (k !== sc.key && k !== sc.curDay) return actions['p.edit'](p);
  const end = E.windowEnd(k, i, S.loc, S.set), now = clock();
  setEntry(k, i, { s: now <= end ? 'ontime' : 'late', t: fmtT(now), n: '', r: [] }); toast(t('saved')); rerender();
};
let ed = null;
actions['p.edit'] = p => { const [k, i] = parse(p), e = entry(k, i) || {}; ed = { k, i, s: e.s || '', t: e.t || '', n: e.n || '', r: [...(e.r || [])] }; showEd() };
function readEd() { const n = document.getElementById('ed-n'), tm = document.getElementById('ed-t'); if (n) ed.n = n.value; if (tm) ed.t = tm.value }
function showEd() {
  const tt = E.prayerTimes(ed.k, S.loc, S.set), late = ed.s === 'late' || ed.s === 'missed';
  openSheet(`<h3>${pname(ed.i)} <span class="muted small">${esc(keyFmt(ed.k, { day: 'numeric', month: 'long' }))} · ${fmtT(tt[ed.i])}</span></h3>
  <div class="chips" style="margin-block:12px" role="group" aria-label="${t('status')}">${['ontime', 'late', 'missed', 'na'].map(s => `<button class="chip ${ed.s === s ? 'st-' + s : ''}" aria-pressed="${ed.s === s}" data-a="ed.status" data-p="${s}">${t('st.' + s)}</button>`).join('')}</div>
  ${ed.s === 'na' ? `<p class="muted small">${t('naHint')}</p>` : ''}
  ${ed.s && ed.s !== 'na' && ed.s !== 'missed' ? `<label class="f" for="ed-t">${t('timePrayed')}</label><input id="ed-t" type="time" value="${esc(ed.t)}">` : ''}
  ${late ? `<label class="f">${t('whatHelped')}</label><div class="chips">${REASONS.map(r => `<button class="chip ${ed.r.includes(r) ? 'on' : ''}" aria-pressed="${ed.r.includes(r)}" data-a="ed.reason" data-p="${r}">${t('rs.' + r)}</button>`).join('')}</div>` : ''}
  <label class="f" for="ed-n">${t('note')}</label><textarea id="ed-n" style="min-height:70px" maxlength="500">${esc(ed.n)}</textarea>
  <div class="row-btns"><button class="btn danger" data-a="ed.clear">${t('clear')}</button><button class="btn" data-a="sheet.close">${t('cancel')}</button><button class="btn primary" data-a="ed.save">${t('save')}</button></div>`, { label: pname(ed.i) });
}
actions['ed.status'] = s => { readEd(); ed.s = s; if ((s === 'ontime' || s === 'late') && !ed.t && ed.k === todayKey()) ed.t = fmtT(clock()); if (s === 'ontime' || s === 'na') ed.r = []; showEd() };
actions['ed.reason'] = r => { readEd(); const j = ed.r.indexOf(r); j < 0 ? ed.r.push(r) : ed.r.splice(j, 1); showEd() };
actions['ed.save'] = () => { readEd(); if (!ed.s) return closeSheet(); setEntry(ed.k, ed.i, { s: ed.s, t: /^\d{2}:\d{2}$/.test(ed.t) && ed.s !== 'missed' && ed.s !== 'na' ? ed.t : '', n: ed.n.slice(0, 500), r: ed.s === 'late' || ed.s === 'missed' ? ed.r : [] }); closeSheet(true); toast(t('saved')); rerender() };
actions['ed.clear'] = () => { setEntry(ed.k, ed.i, null); closeSheet(true); rerender() };

/* ---------- Home ---------- */
const msgFor = (done, app, k) => done === app && app > 0 ? t('msg.all') : t('msg.' + (Number(k.slice(-2)) % 4));
let cd = null;
async function homeView() {
  const sc = sched(), k = sc.key, h = hijriNow(), done = dayCount(k), app = dayApplicable(k), cur = sc.cur, curE = entry(sc.curDay, cur);
  const gap = pager.prevOpen ? Math.floor((clock() - pager.prevOpen) / 864e5) : 0, showBack = gap >= 3 && !pager.dismissed;
  const goals = S.goals.filter(g => !g.a && !g.p).slice(0, 3);
  const q = S.quran, kh = q.khatmah;
  const html = `
  <div class="brandbar"><div class="brand">${logoMark(30)} ${t('brand')}</div><div class="tb-right"><a class="icon-btn" href="#/more/settings" aria-label="${t('settings')}">${icon('settings', 20)}</a></div></div>
  ${showBack ? `<div class="card tint gold"><h3>${t('welcomeBack')}</h3><p class="muted">${t('welcomeBackBody')}</p><button class="btn sm" data-a="home.dismiss">${t('ok')}</button></div>` : ''}
  <div class="muted small" style="display:flex;gap:10px;flex-wrap:wrap;align-items:center"><span>${esc(hijriText(h))}</span><span>·</span><span>${esc(longDate(k))}</span><span>·</span><a href="#/more/settings" class="muted" style="text-decoration:none">${icon('pin', 13)} ${esc(S.loc.name)}</a></div>
  <div class="card tint gold hero" style="margin-block-start:var(--s4)"><div style="min-width:0"><div class="muted small">${t('next')}: <b>${pname(sc.nextIdx)}</b> · <span class="tnum" dir="ltr">${fmtT(sc.nextAt)}</span></div><div class="big" id="cd" aria-live="off">--:--:--</div>
  <div class="muted small" style="margin-block-start:6px">${t('now')}: ${pname(cur)}${sc.beforeFajr ? ' · ' + t('prevNight') : ''}</div><p style="font-family:var(--sf);font-size:20px;margin:10px 0 0">${msgFor(done, app, k)}</p></div>${ring(done, app)}</div>
  ${!curE ? `<button class="btn primary block" data-a="p.mark" data-p="${sc.curDay}|${cur}">${icon('check', 18)} ${t('markCur', { p: pname(cur) })}</button>` : ''}
  <div class="card">${rowsFor(k, sc.beforeFajr ? -1 : cur)}</div>
  <div style="display:flex;gap:var(--s2)"><a class="btn grow" style="flex:1" href="#/salah">${icon('calendar', 18)} ${t('tracker')}</a><a class="btn" style="flex:1" href="#/more/ramadan">${icon('moon', 18)} ${t('ramadan')}</a></div>
  ${isFriday() ? fridayCard() : ''}
  ${S.set.dash.worship ? section(t('dailyWorship'), `<div class="list">
    <a class="li" href="#/quran">${'<span class="ic-wrap">' + icon('quran') + '</span>'}<span class="grow"><b>${t('quran')}</b><small>${kh && !kh.paused ? khToday() : q.last ? t('continueAt', { s: SURAHS[q.last.s - 1][1], a: q.last.a }) : t('startReading')}</small></span>${icon('chevron', 18, 'flip')}</a>
    <a class="li" href="#/worship">${'<span class="ic-wrap">' + icon('beads') + '</span>'}<span class="grow"><b>${t('tasbih')} · ${t('duas')}</b><small>${t('worshipHint')}</small></span>${icon('chevron', 18, 'flip')}</a></div>`) : ''}
  ${S.set.dash.goals ? section(t('goals'), goals.length ? `<div class="list">${goals.map(g => `<div class="li"><span class="grow"><b>${esc(g.t)}</b><small>${t('gcat.' + g.cat)}</small></span><button class="chip ${g.d[k] ? 'on' : ''}" aria-pressed="${!!g.d[k]}" data-a="goal.chk" data-p="${g.id}">${icon('check', 14)} ${g.d[k] ? t('done') : t('checkIn')}</button></div>`).join('')}</div>` : `<div class="card flat muted">${t('noGoalsHome')} <a href="#/growth">${t('goals')}</a></div>`, `<a class="small" href="#/growth">${t('seeAll')}</a>`) : ''}
  ${S.set.dash.verse ? section(t('dailyVerse'), `<div class="card" id="verse-slot"><div class="skeleton"></div></div>`) : ''}`;
  return { html, async mount() {
    const tick = () => { const el = document.getElementById('cd'); if (!el) return; const ms = sched().nextAt - clock(); if (ms <= 0) { rerender(); return } el.textContent = E.fmtCountdown(ms) };
    tick(); cd = setInterval(tick, 1000);
    if (S.set.dash.verse) fillVerse();
  }, unmount() { clearInterval(cd) } };
}
actions['home.dismiss'] = () => { pager.dismissed = true; rerender() };
function khToday() {
  const kh = S.quran.khatmah, k = todayKey(), left = Math.max(1, kh.days - E.daysBetween(kh.start, k)), remain = Math.max(0, 6236 - kh.readTo), target = Math.ceil(remain / left);
  return t('khToday', { n: nfmt(target) });
}
async function fillVerse() {
  const slot = document.getElementById('verse-slot'); if (!slot) return;
  try {
    const doy = Math.floor(E.daysBetween(todayKey().slice(0, 4) + '-01-01', todayKey())), [s, a] = DAILY[doy % DAILY.length];
    const ar = await loadArabic(), tr = await loadTrans(S.set.lang === 'fr' ? 'fr' : 'en');
    if (!document.getElementById('verse-slot')) return;
    slot.innerHTML = `<p class="ar" style="font-size:26px;margin:0 0 8px">${esc(ar.surahs[s - 1].v[a - 1])}</p><p style="margin:0 0 8px">${esc(tr.v[s - 1][a - 1])}</p><div class="muted small">${esc(SURAHS[s - 1][1])} ${s}:${a}</div><div class="row-btns" style="margin-block-start:var(--s3)"><a class="btn sm" href="#/quran/read/${s}/${a}">${t('readSurah')}</a></div>`;
  } catch (e) { slot.innerHTML = `<p class="muted">${t('loadErr')}</p>` }
}
function fridayCard() {
  return `<div class="card tint gold"><h3>${t('jumua')}</h3><p class="muted">${t('fridayBody')}</p><div class="chips"><a class="chip" href="#/quran/read/${FRIDAY.kahf}">${icon('quran', 14)} ${t('readKahf')}</a><button class="chip" data-a="fri.salawat">${icon('heart', 14)} ${t('salawat')}</button><button class="chip" data-a="g.openJournal">${icon('edit', 14)} ${t('reflect')}</button></div></div>`;
}
actions['fri.salawat'] = async () => {
  openSheet(`<div class="skeleton"></div>`, { label: t('salawat') });
  try { const [s, a] = FRIDAY.salawat, ar = await loadArabic(), tr = await loadTrans(S.set.lang === 'fr' ? 'fr' : 'en');
    openSheet(`<h3>${t('salawat')}</h3><p class="ar" style="font-size:26px">${esc(ar.surahs[s - 1].v[a - 1])}</p><p>${esc(tr.v[s - 1][a - 1])}</p><p class="muted small">${esc(SURAHS[s - 1][1])} ${s}:${a}</p><div class="row-btns"><button class="btn primary" data-a="sheet.close">${t('ok')}</button></div>`, { label: t('salawat') });
  } catch (e) { openSheet(`<p>${t('loadErr')}</p>`) }
};

/* ---------- Tracker ---------- */
let mon = 0, selDay = null;
actions['tr.mon'] = d => { mon += +d; rerender() }; actions['tr.day'] = k => { selDay = k; rerender() };
function trackerView() {
  const sc = sched(), tk = sc.key, ctx = statsCtx(); selDay = selDay || tk;
  const [ty, tm] = [Number(tk.slice(0, 4)), Number(tk.slice(5, 7))], base = new Date(Date.UTC(ty, tm - 1 + mon, 1)), y = base.getUTCFullYear(), m = base.getUTCMonth() + 1;
  const nd = new Date(Date.UTC(y, m, 0)).getUTCDate(), off = (base.getUTCDay() + 6) % 7, mk = d => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const heads = [1, 2, 3, 4, 5, 6, 0].map(d => `<div class="h">${dateFmt(Date.UTC(2024, 0, 7 + d), { weekday: 'narrow' })}</div>`).join('');
  let cells = '<span></span>'.repeat(off);
  for (let d = 1; d <= nd; d++) { const k = mk(d), c = dayCount(k), a = dayApplicable(k);
    cells += `<button class="${k === tk ? 'today' : ''} ${k === selDay ? 'sel' : ''}" ${k > tk ? 'disabled' : ''} data-a="tr.day" data-p="${k}" aria-label="${esc(longDate(k))}${c ? ', ' + c + '/' + a : ''}" style="${c ? `background:color-mix(in srgb,var(--teal) ${Math.round(15 + 45 * c / Math.max(1, a))}%,var(--bg2))` : ''}">${d}<small>${c ? c + '/' + a : '·'}</small></button>` }
  const w = rangeStats(S.days, E.addDays(tk, -6), tk, ctx), lw = rangeStats(S.days, E.addDays(tk, -13), E.addDays(tk, -7), ctx), mo = rangeStats(S.days, E.addDays(tk, -29), tk, ctx);
  let best = -1, br = -1; mo.per.forEach((p, i) => { if (p.t >= 4 && p.d / p.t > br) { br = p.d / p.t; best = i } });
  const ins = insights(S.days, ctx);
  return `${topbar(t('tracker'))}
  <div class="card"><div class="row-btns" style="justify-content:space-between;margin:0 0 var(--s3)"><button class="icon-btn" data-a="tr.mon" data-p="-1" aria-label="${t('prev')}">${icon('back', 20, 'flip')}</button><b>${esc(dateFmt(Date.UTC(y, m - 1, 15), { month: 'long', year: 'numeric' }))}</b><button class="icon-btn" data-a="tr.mon" data-p="1" ${mon >= 0 ? 'disabled' : ''} aria-label="${t('next')}">${icon('chevron', 20, 'flip')}</button></div><div class="cal">${heads}${cells}</div></div>
  <div class="card"><div class="muted small" style="margin-block-end:6px">${esc(longDate(selDay))}</div>${rowsFor(selDay, selDay === sc.curDay ? sc.cur : -1)}</div>
  ${section(t('consistency'), mo.total ? `<div class="card"><div class="stat"><div><b>${w.pct}%</b><span>${t('thisWeek')}</span></div><div><b>${lw.total ? lw.pct + '%' : '–'}</b><span>${t('lastWeek')}</span></div><div><b>${mo.pct}%</b><span>${t('last30')}</span></div></div></div>
  <div class="card">${mo.per.map((p, i) => `<div style="margin:10px 0"><div style="display:flex;justify-content:space-between" class="muted small"><span>${pname(i)}${i === best ? ' ★ ' + t('mostConsistent') : ''}</span><span>${p.d}/${p.t}</span></div>${progressBar(p.t ? p.d / p.t * 100 : 0)}</div>`).join('')}</div>
  <div class="card">${ins.map(x => `<p style="margin:6px 0">${t('ins.' + x.id, { p: x.p != null ? pname(x.p) : '' })}</p>`).join('')}</div>` : `<div class="card flat muted">${t('noData')}</div>`)}
  <p class="muted small">${t('disclaimer')}</p>
  <a class="btn block" href="#/more/qada">${t('qada')}</a>`;
}
register('home', 'home', homeView); register('salah', 'home', trackerView);

/* ---------- Qada (optional counter of prayers someone intends to make up; no rulings) ---------- */
actions['qada.add'] = i => { S.qada[+i] = Math.min(99999, S.qada[+i] + 1); save('qada'); rerender() };
actions['qada.dec'] = i => { S.qada[+i] = Math.max(0, S.qada[+i] - 1); save('qada'); rerender() };
actions['qada.made'] = i => { if (S.qada[+i] > 0) { S.qada[+i]--; save('qada'); toast(t('saved')) } rerender() };
register('more/qada', 'more', () => `${topbar(t('qada'))}<p class="muted">${t('qadaIntro')}</p>
  <div class="card">${E.PRAYERS.map((_, i) => `<div class="prow"><div><div class="pn">${pname(i)}</div><div class="muted small tnum">${nfmt(S.qada[i])}</div></div><div style="display:flex;gap:6px"><button class="icon-btn" data-a="qada.dec" data-p="${i}" aria-label="${t('decrease')} ${pname(i)}">${icon('minus', 18)}</button><button class="btn sm" data-a="qada.made" data-p="${i}" ${S.qada[i] ? '' : 'disabled'}>${t('qadaMade')}</button><button class="icon-btn" data-a="qada.add" data-p="${i}" aria-label="${t('increase')} ${pname(i)}">${icon('plus', 18)}</button></div></div>`).join('')}</div>
  <p class="muted small">${t('qadaNote')}</p>`);
