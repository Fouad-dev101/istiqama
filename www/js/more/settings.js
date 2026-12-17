// Settings: profile, language, appearance, dashboard, location & calculation, reminders, security (PIN), backup/restore, data deletion.
import { S, save, replaceAll, wipeAll, flush } from '../core/state.js';
import { t, setLang } from '../core/i18n.js';
import { actions, changes, esc, openSheet, closeSheet, toast, topbar, section, rerender, seg, confirmSheet, toggle } from '../core/ui.js';
import { icon } from '../core/icons.js';
import { register, go } from '../core/router.js';
import * as E from '../salah/engine.js';
import { CITIES } from '../core/schema.js';
import { makePlain, makeEncrypted, readBackup, hasContent, hashPin } from '../core/backup.js';
import { reschedule, permission, exactStatus, openExactSettings, nativePlugin } from '../salah/notify.js';
import { clock, todayKey, fmtT, pname } from '../core/ctx.js';
import { applyTheme } from '../core/theme.js';

export const notifyMsg = (kind, i) => kind === 'time' ? t('notifTime', { p: pname(i) }) : t('notifLead');
export const resched = () => reschedule(S, notifyMsg).catch(() => {});
let exact = 'n/a', lastSched = null;

/* ---- location & calculation ---- */
const tzList = () => { try { return Intl.supportedValuesOf('timeZone') } catch (e) { return [E.deviceTz()] } };
const cityOptions = () => CITIES.map((c, i) => `<option value="${i}" ${S.loc.ci === i ? 'selected' : ''}>${esc(c[0])}</option>`).join('') + (typeof S.loc.ci !== 'number' ? `<option value="x" selected>${esc(S.loc.name)}</option>` : '');
changes['loc.city'] = v => { if (v === 'x') return; const c = CITIES[+v]; S.loc = { ci: +v, name: c[0], lat: c[1], lng: c[2], tz: c[3] }; save('loc'); rerender(); resched() };
actions['loc.geo'] = () => { if (!navigator.geolocation) return toast(t('geoErr')); toast(t('locating'));
  navigator.geolocation.getCurrentPosition(p => { S.loc = { ci: 'geo', name: t('myLocation'), lat: Math.max(-89.9, Math.min(89.9, p.coords.latitude)), lng: p.coords.longitude, tz: E.deviceTz() }; save('loc'); rerender(); resched() }, () => toast(t('geoErr')), { timeout: 12000, maximumAge: 600000 }) };
actions['loc.manual'] = () => { const la = Number(document.getElementById('lat').value), ln = Number(document.getElementById('lng').value), tz = document.getElementById('tz').value;
  if (!(Math.abs(la) <= 89.9) || !(Math.abs(ln) <= 180) || document.getElementById('lat').value === '') return toast(t('invalid'));
  try { new Intl.DateTimeFormat('en', { timeZone: tz }) } catch (e) { return toast(t('invalid')) } S.loc = { ci: 'man', name: `${la.toFixed(2)}, ${ln.toFixed(2)}`, lat: la, lng: ln, tz }; save('loc'); rerender(); resched() };
changes['calc.method'] = v => { S.set.method = v; save('set'); rerender(); resched() }; actions['calc.asr'] = v => { S.set.asr = +v; save('set'); rerender(); resched() };
changes['calc.adj'] = (v, el) => { S.set.adj[+el.dataset.idx] = Math.round(Math.max(-60, Math.min(60, Number(v) || 0))); save('set'); rerender(); resched() };
actions['hab.open'] = () => { const base = E.prayerTimes(todayKey(), S.loc, { ...S.set, adj: [0, 0, 0, 0, 0] });
  openSheet(`<h3>${t('compareOfficial')}</h3><p class="muted small">${t('compareBody')}</p>${E.PRAYERS.map((_, i) => `<div class="kv" style="align-items:center"><span>${pname(i)} <small class="tnum">(${fmtT(base[i])})</small></span><input type="time" id="hab-${i}" value="${fmtT(base[i])}" style="width:130px;margin:0" aria-label="${pname(i)}"></div>`).join('')}<div class="row-btns"><button class="btn" data-a="sheet.close">${t('cancel')}</button><button class="btn primary" data-a="hab.apply">${t('applyDiff')}</button></div>`, { label: t('compareOfficial') }) };
actions['hab.apply'] = () => { const base = E.prayerTimes(todayKey(), S.loc, { ...S.set, adj: [0, 0, 0, 0, 0] }), adj = [];
  for (let i = 0; i < 5; i++) { const v = document.getElementById('hab-' + i).value; if (!/^\d{2}:\d{2}$/.test(v)) return toast(t('invalid')); const [h, m] = v.split(':').map(Number), [bh, bm] = fmtT(base[i]).split(':').map(Number); let d = (h * 60 + m) - (bh * 60 + bm); if (d > 720) d -= 1440; if (d < -720) d += 1440; adj.push(Math.max(-60, Math.min(60, d))) }
  S.set.adj = adj; save('set'); closeSheet(true); toast(t('saved')); rerender(); resched() };

/* ---- reminders ---- */
changes['rem.on'] = async v => { S.set.rem.on = v; save('set'); if (v) { const p = await permission(true); if (p !== 'granted') { S.set.rem.on = false; save('set'); toast(t('permDenied')) } } lastSched = await reschedule(S, notifyMsg); exact = await exactStatus(); rerender() };
changes['rem.atTime'] = v => { S.set.rem.atTime = v; save('set'); resched() }; changes['rem.lead'] = v => { S.set.rem.lead = Number(v); save('set'); resched() };
changes['rem.per'] = (v, el) => { S.set.rem.per[+el.dataset.idx] = v ? 1 : 0; save('set'); resched() }; actions['rem.mode'] = v => { S.set.rem.mode = v; save('set'); rerender(); resched() };
actions['rem.exact'] = async () => { await openExactSettings(); setTimeout(async () => { exact = await exactStatus(); rerender() }, 1500) };
actions['rem.test'] = async () => { const LN = nativePlugin(); if ((await permission(true)) !== 'granted') return toast(t('permDenied'));
  if (LN) { try { await LN.schedule({ notifications: [{ id: 999999, title: 'Istiqama', body: t('testBody'), channelId: S.set.rem.mode === 'sound' ? 'p-sound' : S.set.rem.mode === 'vibrate' ? 'p-vibrate' : 'p-silent', schedule: { at: new Date(Date.now() + 5000), allowWhileIdle: true } }] }); toast(t('testSent')) } catch (e) { toast(t('audioErr')) } }
  else { setTimeout(() => { try { new Notification('Istiqama', { body: t('testBody') }) } catch (e) {} }, 5000); toast(t('testSent')) } };

/* ---- PIN lock ---- */
actions['pin.set'] = () => openSheet(`<h3>${t('setPin')}</h3><p class="muted small">${t('pinNote')}</p><label class="f" for="pin1">${t('pin')}</label><input id="pin1" type="password" inputmode="numeric" maxlength="8" autocomplete="off"><label class="f" for="pin2">${t('pinConfirm')}</label><input id="pin2" type="password" inputmode="numeric" maxlength="8" autocomplete="off"><div class="row-btns"><button class="btn" data-a="sheet.close">${t('cancel')}</button><button class="btn primary" data-a="pin.save">${t('save')}</button></div>`, { label: t('setPin') });
actions['pin.save'] = async () => { const a = document.getElementById('pin1').value, b = document.getElementById('pin2').value; if (!/^\d{4,8}$/.test(a)) return toast(t('pinFormat')); if (a !== b) return toast(t('pinMismatch'));
  const h = await hashPin(a); S.lock = { on: true, salt: h.salt, hash: h.hash }; save('lock'); closeSheet(true); toast(t('saved')); rerender() };
actions['pin.off'] = () => openSheet(`<h3>${t('removePin')}</h3><label class="f" for="pin0">${t('pin')}</label><input id="pin0" type="password" inputmode="numeric" maxlength="8"><div class="row-btns"><button class="btn" data-a="sheet.close">${t('cancel')}</button><button class="btn danger" data-a="pin.disable">${t('removePin')}</button></div>`, { label: t('removePin') });
actions['pin.disable'] = async () => { const h = await hashPin(document.getElementById('pin0').value, S.lock.salt); if (h.hash !== S.lock.hash) return toast(t('pinWrong')); S.lock = { on: false, salt: '', hash: '' }; save('lock'); closeSheet(true); rerender() };

/* ---- backup & restore ---- */
const stamp = () => new Date().toISOString().slice(0, 10).replace(/-/g, '');
async function deliver(name, text) {
  const C = window.Capacitor, P = C && C.isNativePlatform && C.isNativePlatform() && C.Plugins;
  if (P && P.Filesystem && P.Share) { const r = await P.Filesystem.writeFile({ path: name, data: text, directory: 'CACHE', encoding: 'utf8' }); await P.Share.share({ title: name, url: r.uri, dialogTitle: t('exportBackup') }); return }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove() }, 1000);
}
let lastBackup = '';
function backupReady(name, text, enc) { lastBackup = text; openSheet(`<h3>${t('backupReady')}</h3><p class="muted">${enc ? t('backupEncNote') : t('backupPlainNote')}</p><div class="row-btns" style="justify-content:flex-start"><button class="btn primary" data-a="bk.save" data-p="${esc(name)}">${icon('share', 16)} ${t('saveShare')}</button><button class="btn" data-a="bk.copy">${t('copy')}</button><button class="btn" data-a="sheet.close">${t('ok')}</button></div>`, { label: t('backupReady') }) }
actions['bk.save'] = async name => { try { await deliver(name, lastBackup) } catch (e) { toast(t('exportFail')) } }; actions['bk.copy'] = async () => { try { await navigator.clipboard.writeText(lastBackup); toast(t('copied')) } catch (e) { toast(t('exportFail')) } };
actions['bk.plain'] = async () => { await flush(); backupReady(`istiqama-backup-${stamp()}.json`, makePlain(S), false) };
actions['bk.encAsk'] = () => openSheet(`<h3>${t('encBackup')}</h3><p class="muted small">${t('encWarn')}</p><label class="f" for="bp1">${t('passphrase')}</label><input id="bp1" type="password" autocomplete="new-password"><label class="f" for="bp2">${t('pinConfirm')}</label><input id="bp2" type="password" autocomplete="new-password"><div class="row-btns"><button class="btn" data-a="sheet.close">${t('cancel')}</button><button class="btn primary" data-a="bk.enc">${t('encBackup')}</button></div>`, { label: t('encBackup') });
actions['bk.enc'] = async () => { const a = document.getElementById('bp1').value, b = document.getElementById('bp2').value; if (a.length < 8) return toast(t('passShort')); if (a !== b) return toast(t('pinMismatch'));
  try { await flush(); const text = await makeEncrypted(S, a); closeSheet(true); backupReady(`istiqama-backup-${stamp()}.enc.json`, text, true) } catch (e) { toast(t('exportFail')) } };
let rtext = '';
actions['bk.restoreOpen'] = () => { rtext = ''; openSheet(`<h3>${t('restore')}</h3><p class="muted small">${t('restoreHint')}</p><input type="file" id="rfile" accept=".json,application/json,text/plain" data-c="bk.file" aria-label="${t('chooseFile')}"><label class="f" for="rpaste">${t('orPaste')}</label><textarea id="rpaste" placeholder="${t('pasteHere')}"></textarea><label class="f" for="rpass">${t('passphraseIfEnc')}</label><input id="rpass" type="password" autocomplete="off"><div id="rmsg" class="small" role="status"></div><div class="row-btns"><button class="btn" data-a="sheet.close">${t('cancel')}</button><button class="btn primary" data-a="bk.restore">${t('restore')}</button></div>`, { label: t('restore') }) };
changes['bk.file'] = (v, el) => { const f = el.files && el.files[0]; if (!f) return; if (f.size > 30e6) return toast(t('invalid')); const r = new FileReader(); r.onload = () => { document.getElementById('rpaste').value = String(r.result) }; r.readAsText(f) };
actions['bk.restore'] = async () => {
  const text = document.getElementById('rpaste').value, pass = document.getElementById('rpass').value, msg = document.getElementById('rmsg');
  try { const r = await readBackup(text, pass); if (!hasContent(r.data)) { msg.textContent = t('restoreEmpty'); return }
    if (!(await confirmSheet({ title: t('restore'), body: t('restoreSure'), ok: t('restore'), danger: true }))) return;
    await replaceAll(r.data); setLang(S.set.lang); applyTheme(); closeSheet(true); toast(t('restored')); resched(); go('home'); rerender();
  } catch (e) { msg.className = 'small err'; msg.textContent = e.code === 'password' ? t('wrongPass') : e.code === 'needPassword' ? t('needPass') : t('readErr') }
};
actions['data.wipe'] = async () => { if (await confirmSheet({ title: t('wipe'), body: t('wipeBody'), ok: t('wipe'), danger: true })) { await wipeAll(); setLang(S.set.lang); applyTheme(); resched(); go('home'); rerender() } };

/* ---- simple settings ---- */
changes['p.name'] = v => { S.profile.name = v.trim().slice(0, 60); save('profile') };
actions['set.lang'] = v => { S.set.lang = v; save('set'); setLang(v); rerender(); resched() }; actions['set.theme'] = v => { S.set.theme = v; save('set'); applyTheme(); rerender() };
changes['dash.verse'] = v => { S.set.dash.verse = v; save('set') }; changes['dash.worship'] = v => { S.set.dash.worship = v; save('set') }; changes['dash.goals'] = v => { S.set.dash.goals = v; save('set') };
changes['set.size'] = v => { S.set.reader.size = +v; save('set') };

register('more/settings', 'more', async () => {
  const L = S.loc, s = S.set, r = s.rem; exact = await exactStatus(); const lockOn = S.lock.on;
  const tzs = tzList(); const tzOpt = tzs.includes(L.tz) ? tzs : [L.tz, ...tzs];
  return { html: `${topbar(t('settings'))}
  <div class="card"><label class="f" for="p-name">${t('name')}</label><input id="p-name" data-c="p.name" value="${esc(S.profile.name)}" maxlength="60" autocomplete="given-name">
  <label class="f">${t('language')}</label>${seg([['en', 'English'], ['fr', 'Français'], ['ar', 'العربية']], s.lang, 'set.lang')}<label class="f">${t('appearance')}</label>${seg([['auto', t('auto')], ['dark', t('dark')], ['light', t('light')]], s.theme, 'set.theme')}
  <label class="f" for="s-size">${t('quranTextSize')}</label><input id="s-size" type="range" min="20" max="56" step="2" value="${s.reader.size}" data-c="set.size"></div>
  ${section(t('dashboardSections'), `<div class="card">${toggle('dash.verse', s.dash.verse, t('dailyVerse'))}${toggle('dash.worship', s.dash.worship, t('dailyWorship'))}${toggle('dash.goals', s.dash.goals, t('goals'))}</div>`)}
  ${section(t('locationCalc'), `<div class="card"><label class="f" for="city">${t('city')}</label><select id="city" data-c="loc.city">${cityOptions()}</select><div class="row-btns" style="justify-content:flex-start;margin-block-start:var(--s2)"><button class="btn sm" data-a="loc.geo">${icon('pin', 16)} ${t('useMyLocation')}</button></div>
  <details><summary class="muted small" style="cursor:pointer;margin-block:var(--s2)">${t('manualCoords')}</summary><div style="display:flex;gap:8px"><div style="flex:1"><label class="f" for="lat">${t('lat')}</label><input id="lat" type="number" step="any" value="${L.lat.toFixed(4)}"></div><div style="flex:1"><label class="f" for="lng">${t('lng')}</label><input id="lng" type="number" step="any" value="${L.lng.toFixed(4)}"></div></div><label class="f" for="tz">${t('timezone')}</label><select id="tz">${tzOpt.map(z => `<option ${z === L.tz ? 'selected' : ''}>${esc(z)}</option>`).join('')}</select><button class="btn sm" data-a="loc.manual" style="margin-block-start:var(--s2)">${t('apply')}</button></details>
  <p class="muted small">${t('timezone')}: ${esc(L.tz)}</p>
  <label class="f" for="method">${t('method')}</label><select id="method" data-c="calc.method">${Object.entries(E.METHODS).map(([k, m]) => `<option value="${k}" ${s.method === k ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}</select>${E.METHODS[s.method].approx ? `<p class="muted small">${t('moroccoApprox')}</p>` : ''}
  <label class="f">${t('asrMethod')}</label>${seg([['1', t('asrStd')], ['2', t('asrHanafi')]], String(s.asr), 'calc.asr')}
  <label class="f">${t('adjustments')}</label><div style="display:grid;grid-template-columns:repeat(5,1fr);gap:6px">${E.PRAYERS.map((_, i) => `<div><span class="muted small">${pname(i)}</span><input type="number" min="-60" max="60" value="${s.adj[i]}" data-c="calc.adj" data-idx="${i}" aria-label="${pname(i)} ${t('minutes')}" style="padding-inline:6px"></div>`).join('')}</div>
  <div class="row-btns" style="justify-content:flex-start"><button class="btn sm" data-a="hab.open">${t('compareOfficial')}</button></div><p class="muted small">${t('calcDisclaimer')}</p></div>`)}
  ${section(t('reminders'), `<div class="card">${toggle('rem.on', r.on, t('remindersOn'), t('remindersHint'))}${r.on ? `${toggle('rem.atTime', r.atTime, t('atPrayerTime'))}
  <label class="f" for="lead">${t('leadTime')}</label><select id="lead" data-c="rem.lead">${[0, 5, 10, 15, 20, 30, 45, 60].map(n => `<option value="${n}" ${r.lead === n ? 'selected' : ''}>${n ? n + ' ' + t('minutes') : t('off')}</option>`).join('')}</select>
  <label class="f">${t('perPrayer')}</label>${E.PRAYERS.map((_, i) => `<label class="row-toggle"><b>${pname(i)}</b><input type="checkbox" class="switch" role="switch" data-c="rem.per" data-idx="${i}" ${r.per[i] ? 'checked' : ''}></label>`).join('')}
  <label class="f">${t('alertStyle')}</label>${seg([['sound', t('modeSound')], ['vibrate', t('modeVibrate')], ['silent', t('modeSilent')]], r.mode, 'rem.mode')}<p class="muted small">${t('adhanNote')}</p>
  ${exact === 'denied' ? `<div class="warn" style="margin-block:var(--s3)">${t('exactDenied')}<div class="row-btns" style="justify-content:flex-start"><button class="btn sm" data-a="rem.exact">${t('openAlarmSettings')}</button></div></div>` : ''}
  <div class="row-btns" style="justify-content:flex-start"><button class="btn sm" data-a="rem.test">${icon('bell', 16)} ${t('testNotif')}</button></div><p class="muted small">${t('notifNote')}${lastSched && lastSched.ok ? ' · ' + t('scheduledN', { n: lastSched.count }) : ''}</p>` : ''}</div>`)}
  ${section(t('security'), `<div class="card"><p class="muted small">${t('pinNote')}</p><div class="row-btns" style="justify-content:flex-start;margin:0">${lockOn ? `<button class="btn" data-a="pin.off">${icon('lock', 16)} ${t('removePin')}</button>` : `<button class="btn" data-a="pin.set">${icon('lock', 16)} ${t('setPin')}</button>`}</div></div>`)}
  ${section(t('backup'), `<div class="card"><p class="muted small">${t('backupIntro')}</p><div class="row-btns" style="justify-content:flex-start"><button class="btn" data-a="bk.plain">${icon('download', 16)} ${t('exportBackup')}</button><button class="btn" data-a="bk.encAsk">${icon('lock', 16)} ${t('encBackup')}</button><button class="btn" data-a="bk.restoreOpen">${icon('upload', 16)} ${t('restore')}</button></div></div>`)}
  ${section(t('data'), `<div class="card"><p class="muted small">${t('priv')}</p><button class="btn danger" data-a="data.wipe">${icon('trash', 16)} ${t('wipe')}</button></div>`)}` };
});
