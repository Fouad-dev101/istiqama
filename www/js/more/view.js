// More: Qibla, Hijri calendar, Ramadan, Zakat, Mosque finder, About.
import { S, save } from '../core/state.js';
import { t, nfmt, keyFmt, dateFmt } from '../core/i18n.js';
import { actions, changes, inputs, esc, openSheet, closeSheet, toast, topbar, section, rerender, seg, empty, confirmSheet, progressBar } from '../core/ui.js';
import { icon } from '../core/icons.js';
import { register, go } from '../core/router.js';
import * as E from '../salah/engine.js';
import { hijriOf, hijriToKey, monthLength, occasionFor, ramadanInfo } from './hijri.js';
import { qiblaBearing, distanceKm, zakat } from './tools.js';
import { clock, sched, todayKey, fmtT, pname, hijriNow, hijriText, longDate, HIJRI_MONTHS } from '../core/ctx.js';
import { VERSION } from '../core/version.js'; import { CONTENT_MANIFEST } from '../quran/refs.js'; import { loadManifest } from '../quran/data.js';

const item = (href, ic, title, sub) => `<a class="li" href="#/${href}"><span class="ic-wrap">${icon(ic)}</span><span class="grow"><b>${t(title)}</b><small>${t(sub)}</small></span>${icon('chevron', 18, 'flip')}</a>`;
register('more', 'more', () => `<h1 style="margin-block-end:var(--s3)">${t('more')}</h1><div class="list">${item('more/qibla', 'compass', 'qibla', 'qiblaSub')}${item('more/hijri', 'calendar', 'hijriCal', 'hijriSub')}${item('more/ramadan', 'moon', 'ramadan', 'ramadanSub')}${item('more/qada', 'undo', 'qada', 'qadaSub')}${item('more/zakat', 'calc', 'zakat', 'zakatSub')}${item('more/mosque', 'pin', 'mosques', 'mosquesSub')}</div><div class="list">${item('more/settings', 'settings', 'settings', 'settingsSub')}${item('more/about', 'info', 'about', 'aboutSub')}</div>`);

/* ---------- Qibla ---------- */
let heading = null, sensor = false, qHandler = null;
const CARD = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
function qiblaView() {
  const b = qiblaBearing(S.loc.lat, S.loc.lng), d = distanceKm(S.loc.lat, S.loc.lng);
  return { html: `${topbar(t('qibla'))}
  <div class="card center"><div class="muted small">${esc(S.loc.name)}</div><div class="big" style="font-family:var(--sf);font-size:44px;color:var(--gold-light)" dir="ltr">${b.toFixed(1)}°</div><div class="muted">${t('fromNorth')} ${CARD[Math.round(b / 45) % 8]} · ${nfmt(Math.round(d))} km ${t('toKaaba')}</div></div>
  <div class="compass" aria-hidden="true"><div class="n">N</div><div class="needle" id="needle" style="transform:rotate(${b}deg)"></div></div>
  <p class="center" id="q-status" role="status" aria-live="polite">${sensor ? '' : t('qiblaStatic')}</p>
  <div class="row-btns" style="justify-content:center;margin-block-start:0"><button class="btn primary" data-a="qb.sensor">${icon('compass', 18)} ${t('enableCompass')}</button></div>
  <div class="warn" style="margin-block-start:var(--s4)"><b>${t('calibrate')}</b><br>${t('calibrateBody')}<br><br>${t('interference')}</div>
  <p class="muted small">${t('qiblaNote')}</p>`,
  mount() { if (sensor) startSensor(b) }, unmount() { stopSensor() } };
}
function startSensor(b) {
  stopSensor(); const needle = document.getElementById('needle'), st = document.getElementById('q-status');
  qHandler = e => { let h = null; if (typeof e.webkitCompassHeading === 'number') h = e.webkitCompassHeading; else if (e.absolute && e.alpha != null) h = (360 - e.alpha) % 360; else return;
    heading = h; if (!needle) return; const rot = (b - h + 360) % 360; needle.style.transform = `rotate(${rot}deg)`; const diff = Math.min(rot, 360 - rot); if (st) st.textContent = diff < 6 ? t('facingQibla') : t('turnToQibla') };
  window.addEventListener('deviceorientationabsolute', qHandler, true); window.addEventListener('deviceorientation', qHandler, true);
}
function stopSensor() { if (qHandler) { window.removeEventListener('deviceorientationabsolute', qHandler, true); window.removeEventListener('deviceorientation', qHandler, true); qHandler = null } }
actions['qb.sensor'] = async () => {
  try { if (window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission === 'function') { const r = await DeviceOrientationEvent.requestPermission(); if (r !== 'granted') return toast(t('sensorDenied')) } } catch (e) { return toast(t('sensorDenied')) }
  if (!('ondeviceorientationabsolute' in window) && !('ondeviceorientation' in window)) return toast(t('noSensor')); sensor = true; startSensor(qiblaBearing(S.loc.lat, S.loc.lng)); const st = document.getElementById('q-status'); if (st) st.textContent = t('waitingSensor');
};
register('more/qibla', 'more', qiblaView);

/* ---------- Hijri calendar + converter ---------- */
let hv = null, hsel = null;
actions['h.mon'] = d => { let { y, m } = hv; m += +d; if (m > 12) { m = 1; y++ } if (m < 1) { m = 12; y-- } hv = { y, m }; hsel = null; rerender() };
actions['h.sel'] = k => { hsel = k; rerender() };
actions['h.off'] = d => { S.set.hijriOffset = Math.max(-3, Math.min(3, S.set.hijriOffset + +d)); save('set'); hv = null; rerender() };
function hijriView() {
  const off = S.set.hijriOffset, tk = todayKey(), th = hijriOf(tk, off); hv = hv || { y: th.y, m: th.m };
  const first = hijriToKey(hv.y, hv.m, 1, off), len = monthLength(hv.y, hv.m), pad = (E.weekday(first) + 6) % 7;
  const heads = [1, 2, 3, 4, 5, 6, 0].map(d => `<div class="h">${dateFmt(Date.UTC(2024, 0, 7 + d), { weekday: 'narrow' })}</div>`).join('');
  let cells = '<span></span>'.repeat(pad), occ = [];
  for (let d = 1; d <= len; d++) { const k = E.addDays(first, d - 1), o = occasionFor({ m: hv.m, d }); if (o) occ.push({ d, k, o }); const g = E.parseKey(k).d;
    cells += `<button class="${k === tk ? 'today' : ''} ${k === hsel ? 'sel' : ''}" data-a="h.sel" data-p="${k}" aria-label="${esc(hijriText({ y: hv.y, m: hv.m, d }))} = ${esc(longDate(k))}${o ? ', ' + t('oc.' + o) : ''}" style="${o ? 'border-color:var(--teal)' : ''}">${nfmt(d)}<small>${g}${o ? ' ●' : ''}</small></button>` }
  const sel = hsel ? hijriOf(hsel, off) : null;
  return `${topbar(t('hijriCal'))}<div class="card"><div style="display:flex;justify-content:space-between;align-items:center;margin-block-end:var(--s3)"><button class="icon-btn" data-a="h.mon" data-p="-1" aria-label="${t('prev')}">${icon('back', 20, 'flip')}</button><b>${t('hm.' + HIJRI_MONTHS[hv.m - 1])} ${hv.y}</b><button class="icon-btn" data-a="h.mon" data-p="1" aria-label="${t('next')}">${icon('chevron', 20, 'flip')}</button></div><div class="cal">${heads}${cells}</div>
  ${sel ? `<p style="margin:var(--s3) 0 0"><b>${esc(hijriText(sel))}</b><br><span class="muted">${esc(longDate(hsel))}${occasionFor(sel) ? ' · ' + t('oc.' + occasionFor(sel)) : ''}</span></p>` : ''}</div>
  ${occ.length ? `<div class="card flat">${occ.map(x => `<div class="kv"><span>${t('oc.' + x.o)}</span><span>${nfmt(x.d)} ${t('hm.' + HIJRI_MONTHS[hv.m - 1])} · ${esc(keyFmt(x.k, { day: 'numeric', month: 'short' }))}</span></div>`).join('')}</div>` : ''}
  <div class="card"><h3>${t('moonOffset')}</h3><p class="muted small">${t('moonOffsetBody')}</p><div style="display:flex;align-items:center;gap:var(--s3);justify-content:center"><button class="icon-btn" data-a="h.off" data-p="-1" aria-label="${t('decrease')}">${icon('minus', 18)}</button><b class="tnum" style="min-width:90px;text-align:center">${off > 0 ? '+' : ''}${off} ${t('days')}</b><button class="icon-btn" data-a="h.off" data-p="1" aria-label="${t('increase')}">${icon('plus', 18)}</button></div></div>
  <div class="card"><h3>${t('converter')}</h3><label class="f" for="cv-g">${t('gregorian')}</label><input id="cv-g" type="date" value="${tk}" data-c="cv.g"><div id="cv-gr" class="muted" style="margin-block:6px">${esc(hijriText(th))}</div>
  <label class="f">${t('hijri')}</label><div style="display:flex;gap:6px"><input id="cv-d" type="number" min="1" max="30" value="${th.d}" aria-label="${t('day')}"><input id="cv-m" type="number" min="1" max="12" value="${th.m}" aria-label="${t('month')}"><input id="cv-y" type="number" min="1300" max="1600" value="${th.y}" aria-label="${t('year')}"></div><button class="btn sm" data-a="cv.h">${t('convert')}</button><div id="cv-hr" class="muted" style="margin-block:6px"></div></div><p class="muted small">${t('hijriNote')}</p>`;
}
changes['cv.g'] = v => { const el = document.getElementById('cv-gr'); if (/^\d{4}-\d{2}-\d{2}$/.test(v)) el.textContent = hijriText(hijriOf(v, S.set.hijriOffset)) };
actions['cv.h'] = () => { const d = +document.getElementById('cv-d').value, m = +document.getElementById('cv-m').value, y = +document.getElementById('cv-y').value, el = document.getElementById('cv-hr');
  if (!(d >= 1 && d <= 30 && m >= 1 && m <= 12 && y >= 1300 && y <= 1600)) return el.textContent = t('invalid'); const k = hijriToKey(y, m, d, S.set.hijriOffset); el.textContent = k && hijriOf(k, S.set.hijriOffset).d === d ? longDate(k) + ' ' + k.slice(0, 4) : t('invalid') };
register('more/hijri', 'more', hijriView);

/* ---------- Ramadan ---------- */
let rt = null;
actions['rm.fast'] = v => { const k = todayKey(); S.ramadan.fast[k] === v ? delete S.ramadan.fast[k] : S.ramadan.fast[k] = v; save('ramadan'); rerender() };
actions['rm.tar'] = () => { const k = todayKey(); S.ramadan.taraweeh[k] ? delete S.ramadan.taraweeh[k] : S.ramadan.taraweeh[k] = 1; save('ramadan'); rerender() };
actions['rm.gadd'] = () => { const el = document.getElementById('rm-g'), v = el.value.trim(); if (!v) return; S.ramadan.goals.push({ t: v.slice(0, 120), done: false }); save('ramadan'); rerender() };
actions['rm.gchk'] = i => { S.ramadan.goals[+i].done = !S.ramadan.goals[+i].done; save('ramadan'); rerender() };
actions['rm.gdel'] = i => { S.ramadan.goals.splice(+i, 1); save('ramadan'); rerender() };
function ramadanView() {
  const tk = todayKey(), off = S.set.hijriOffset, r = ramadanInfo(tk, off), sc = sched();
  const fast = S.ramadan.fast[tk];
  let head;
  if (r.inRamadan) {
    const eidKey = E.addDays(r.start, r.length), daysToEid = E.daysBetween(tk, eidKey), fajr = sc.times[0] > clock() ? sc.times[0] : sc.next[0], mag = sc.times[3] > clock() ? sc.times[3] : sc.next[3];
    head = `<div class="card tint gold center"><div class="muted">${t('ramadanDay')}</div><div class="big" style="font-family:var(--sf);font-size:52px;color:var(--gold-light)">${nfmt(r.day)} <span class="muted" style="font-size:20px">/ ${r.length}</span></div>${progressBar(r.day / r.length * 100)}
    <div class="stat" style="margin-block-start:var(--s4)"><div><span>${t('suhoorEnds')} · ${fmtT(fajr)}</span><b class="tnum" id="rm-s" dir="ltr">--:--:--</b></div><div><span>${t('iftar')} · ${fmtT(mag)}</span><b class="tnum" id="rm-i" dir="ltr">--:--:--</b></div><div><span>${t('eidIn')}</span><b>${nfmt(daysToEid)}</b></div></div></div>
    <div class="card"><h3>${t('today')}</h3><p class="muted small">${t('fastNote')}</p><div class="chips">${[['fasted', t('fasting')], ['not', t('notFasting')], ['na', t('na')]].map(([v, l]) => `<button class="chip ${fast === v ? 'on' : ''}" aria-pressed="${fast === v}" data-a="rm.fast" data-p="${v}">${l}</button>`).join('')}<button class="chip ${S.ramadan.taraweeh[tk] ? 'on' : ''}" aria-pressed="${!!S.ramadan.taraweeh[tk]}" data-a="rm.tar">${t('taraweeh')}</button></div></div>
    ${r.day >= 21 ? `<div class="card flat"><b>${t('lastTen')}</b><p class="muted small" style="margin:6px 0 0">${t('lastTenBody')}</p></div>` : ''}`;
    var sch = { fajr, mag, eid: eidKey };
  } else {
    head = `<div class="card tint gold center"><div class="muted">${t('nextRamadan')}</div><div class="big" style="font-family:var(--sf);font-size:52px;color:var(--gold-light)">${nfmt(r.daysUntil)}</div><div class="muted">${t('days')} · ${esc(longDate(r.start))} ${r.start.slice(0, 4)} (${r.year} ${t('hijriAH')})</div></div><p class="muted small">${t('ramadanYearRound')}</p>`;
  }
  const kh = S.quran.khatmah;
  return { html: `${topbar(t('ramadan'))}${head}
  <a class="card" style="display:block;color:inherit;text-decoration:none" href="#/quran"><b>${t('khatmah')}</b>${kh ? progressBar(kh.readTo / 6236 * 100) : `<div class="muted small">${t('khIntro')}</div>`}</a>
  ${section(t('ramadanGoals'), `<div class="card">${S.ramadan.goals.length ? S.ramadan.goals.map((g, i) => `<div class="row-toggle" style="cursor:default"><button class="chip ${g.done ? 'on' : ''}" aria-pressed="${g.done}" data-a="rm.gchk" data-p="${i}">${icon('check', 14)}</button><span style="flex:1;${g.done ? 'text-decoration:line-through;opacity:.7' : ''}">${esc(g.t)}</span><button class="icon-btn" data-a="rm.gdel" data-p="${i}" aria-label="${t('delete')}">${icon('trash', 16)}</button></div>`).join('') : `<p class="muted">${t('noRamadanGoals')}</p>`}<div style="display:flex;gap:8px;margin-block-start:var(--s3)"><input id="rm-g" maxlength="120" placeholder="${t('addGoal')}" aria-label="${t('addGoal')}" style="margin:0"><button class="btn" data-a="rm.gadd">${icon('plus', 18)}</button></div></div>`)}
  <div class="row-btns" style="justify-content:flex-start"><button class="btn" data-a="g.openJournal">${icon('edit', 16)} ${t('ramadanReflect')}</button></div><p class="muted small">${t('moonNote')}</p>`,
  mount() { if (!sch) return; const tick = () => { const s = document.getElementById('rm-s'), i = document.getElementById('rm-i'); if (!s) return; s.textContent = E.fmtCountdown(sch.fajr - clock()); i.textContent = E.fmtCountdown(sch.mag - clock()) }; tick(); rt = setInterval(tick, 1000) }, unmount() { clearInterval(rt) } };
}
register('more/ramadan', 'more', ramadanView);

/* ---------- Zakat (educational; nothing is stored) ---------- */
let zi = { basis: 'silver', silverNisabG: 595, goldNisabG: 85, currency: '' };
function zakatResult() { const z = zakat(zi), c = zi.currency ? ' ' + esc(zi.currency) : ''; const f = n => nfmt(Math.round(n * 100) / 100) + c;
  return `<div class="kv"><span>${t('totalAssets')}</span><b class="tnum">${f(z.assets)}</b></div><div class="kv"><span>${t('afterDebts')}</span><b class="tnum">${f(z.net)}</b></div><div class="kv"><span>${t('nisab')} (${t(z.basis === 'gold' ? 'gold' : 'silver')})</span><b class="tnum">${z.needsPrice ? '—' : f(z.nisab)}</b></div>
  <hr style="border:0;border-top:1px solid var(--line)"><p style="margin:8px 0 0">${z.needsPrice ? t('zNeedPrice') : z.reached ? t('zReached') : t('zBelow')}</p>${z.reached ? `<div class="big" style="font-family:var(--sf);font-size:38px;color:var(--gold-light);margin-block-start:4px">${f(z.due)}</div><div class="muted small">${t('zRate')}</div>` : ''}` }
inputs['z.in'] = (v, el) => { const k = el.dataset.k; zi[k] = k === 'currency' ? v.slice(0, 6) : v; const r = document.getElementById('z-res'); if (r) r.innerHTML = zakatResult() };
actions['z.basis'] = v => { zi.basis = v; rerender() };
function zakatView() {
  const f = (k, l, ph = '0') => `<label class="f" for="z-${k}">${l}</label><input id="z-${k}" type="number" inputmode="decimal" min="0" step="any" data-i="z.in" data-k="${k}" placeholder="${ph}" value="${esc(zi[k] ?? '')}">`;
  return `${topbar(t('zakat'))}<div class="warn">${t('zDisclaimer')}</div>
  <div class="card"><label class="f" for="z-currency">${t('currency')}</label><input id="z-currency" data-i="z.in" data-k="currency" value="${esc(zi.currency)}" placeholder="MAD" maxlength="6">${f('cash', t('cash'))}${f('invest', t('investments'))}${f('business', t('businessAssets'))}${f('receivables', t('receivables'))}${f('goldG', t('goldGrams'))}${f('goldPrice', t('goldPrice'))}${f('silverG', t('silverGrams'))}${f('silverPrice', t('silverPrice'))}${f('debts', t('debts'))}</div>
  <div class="card"><h3>${t('nisab')}</h3>${seg([['silver', t('silver')], ['gold', t('gold')]], zi.basis, 'z.basis')}${f('silverNisabG', t('silverNisabG'), '595')}${f('goldNisabG', t('goldNisabG'), '85')}<p class="muted small">${t('nisabNote')}</p></div>
  <div class="card tint gold" id="z-res" aria-live="polite">${zakatResult()}</div><p class="muted small">${t('zAssumptions')}</p>`;
}
register('more/zakat', 'more', zakatView);

/* ---------- Mosque finder (optional, online, explicit tap) ---------- */
let mosques = null, mstate = 'idle';
actions['ms.find'] = () => {
  if (!navigator.geolocation) { mstate = 'nogeo'; return rerender() } mstate = 'locating'; rerender();
  navigator.geolocation.getCurrentPosition(async p => {
    const { latitude: la, longitude: lo } = p.coords; mstate = 'loading'; rerender();
    try {
      const q = `[out:json][timeout:15];(node["amenity"="place_of_worship"]["religion"="muslim"](around:3000,${la},${lo});way["amenity"="place_of_worship"]["religion"="muslim"](around:3000,${la},${lo}););out center 40;`;
      const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 20000);
      const r = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', body: 'data=' + encodeURIComponent(q), signal: ctl.signal }); clearTimeout(to);
      if (!r.ok) throw new Error('http ' + r.status); const j = await r.json(), R = Math.PI / 180;
      mosques = j.elements.map(e => { const y = e.lat ?? (e.center && e.center.lat), x = e.lon ?? (e.center && e.center.lon); if (y == null) return null; const dp = (y - la) * R, dl = (x - lo) * R, a = Math.sin(dp / 2) ** 2 + Math.cos(la * R) * Math.cos(y * R) * Math.sin(dl / 2) ** 2;
        return { name: (e.tags && (e.tags.name || e.tags['name:en'] || e.tags['name:ar'])) || t('mosqueUnnamed'), lat: y, lng: x, d: 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) } }).filter(Boolean).sort((a, b) => a.d - b.d).slice(0, 25);
      mstate = 'done';
    } catch (e) { mstate = 'error' } rerender();
  }, () => { mstate = 'denied'; rerender() }, { timeout: 15000, maximumAge: 60000 });
};
register('more/mosque', 'more', () => `${topbar(t('mosques'))}<div class="warn">${icon('info', 16)} ${t('mosqueDisclosure')}</div>
  <div class="row-btns" style="justify-content:flex-start"><button class="btn primary" data-a="ms.find" ${mstate === 'locating' || mstate === 'loading' ? 'disabled' : ''}>${icon('pin', 18)} ${t('findMosques')}</button></div>
  ${mstate === 'locating' || mstate === 'loading' ? '<div class="skeleton"></div>' : ''}${['error', 'denied', 'nogeo'].includes(mstate) ? `<div class="card err">${t('ms.' + mstate)}</div>` : ''}
  ${mstate === 'done' ? (mosques.length ? `<div class="list">${mosques.map(m => `<a class="li" href="geo:${m.lat},${m.lng}?q=${m.lat},${m.lng}(${encodeURIComponent(m.name)})"><span class="grow"><b>${esc(m.name)}</b><small>${m.d < 1000 ? Math.round(m.d) + ' m' : (m.d / 1000).toFixed(1) + ' km'}</small></span>${icon('chevron', 18, 'flip')}</a>`).join('')}</div>` : empty('pin', t('noResults'), t('mosquesNone'))) : ''}`);

/* ---------- About & sources ---------- */
register('more/about', 'more', async () => {
  let m = null; try { m = await loadManifest() } catch (e) {}
  return `${topbar(t('about'))}<div class="card center"><h2>Istiqama · إستقامة</h2><div class="muted">${t('version')} ${VERSION}</div><p style="margin-block-start:var(--s3)">${t('tagline')}</p></div>
  <div class="card"><h3>${t('privacy')}</h3><p class="muted">${t('privacyBody')}</p></div>
  <div class="card"><h3>${t('contentSources')}</h3>${CONTENT_MANIFEST.map(c => `<div style="margin-block:12px"><b>${esc(c.what)}</b><div class="muted small">${esc(c.source)}</div><div class="small"><span class="tag">${esc(c.license)}</span> ${esc(c.verification)}</div></div>`).join('')}
  ${m ? `<div class="muted small" style="margin-block-start:var(--s3)">${t('quranCredits')}: ${esc(m.arabic.originalSource)}. EN: ${esc(m.translations.en.author)}. FR: ${esc(m.translations.fr.author)}. ${esc(m.arabic.license)}. ${esc(m.verification.humanReview)}</div>` : ''}</div>
  <div class="card"><h3>${t('notVerified')}</h3><p class="muted">${t('notVerifiedBody')}</p></div>
  <div class="card"><h3>${t('fontsCredits')}</h3><p class="muted small">Inter, Cormorant Garamond, Amiri, Amiri Quran — SIL Open Font License 1.1.</p></div>`;
});
