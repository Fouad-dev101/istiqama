// Istiqama: bootstrap, router, navigation, onboarding, lock screen, global event delegation.
import { S, init, save, flush } from './core/state.js';
import { t, setLang, getLang } from './core/i18n.js';
import { applyTheme } from './core/theme.js';
import { actions, changes, inputs, $, esc, setRerender, closeSheet, openSheet, toast } from './core/ui.js';
import { icon, logoMark } from './core/icons.js';
import { match, current, go } from './core/router.js';
import { hashPin } from './core/backup.js';
import { pager } from './core/ctx.js';
import { CITIES } from './core/schema.js';
import { METHODS, deviceTz } from './salah/engine.js';
import './salah/view.js'; import './quran/view.js'; import './worship/view.js'; import './growth/view.js'; import './more/view.js';
import { resched } from './more/settings.js';
import { VERSION } from './core/version.js';

const TABS = [['home', 'home'], ['quran', 'quran'], ['worship', 'worship'], ['growth', 'growth'], ['more', 'more']];
let unmount = null, lastPath = null, tok = 0, ob = { step: 0, goals: [] };
const view = () => $('#view');

function drawNav(active) {
  const nav = $('#nav'); if (!nav) return;
  nav.innerHTML = `<div class="in">${TABS.map(([id, ic]) => `<a href="#/${id}" ${id === active ? 'aria-current="page"' : ''}>${icon(ic, 22)}<span>${t('nav.' + id)}</span></a>`).join('')}</div>`;
  nav.hidden = false; nav.setAttribute('aria-label', t('mainNav'));
}
async function render() {
  const my = ++tok;
  if (!S.profile.onboarded) return renderOnboarding();
  document.body.classList.remove('onboarding'); $('#nav').hidden = false;
  const path = current(), m = match(path) || match('home'), quiet = !!m.route.opts.quiet;
  document.body.classList.toggle('quiet-mode', quiet);
  const y = window.scrollY, same = path === lastPath;
  if (unmount) { try { unmount() } catch (e) { console.warn(e) } unmount = null }
  let res; try { res = await m.route.fn(m.params) } catch (e) { console.error(e); res = `<div class="card err">${esc(t('somethingWrong'))}<div class="row-btns"><button class="btn" data-a="app.reload">${t('retry')}</button></div></div>` }
  if (my !== tok) return;
  const el = view(), html = typeof res === 'string' ? res : res.html;
  el.style.animation = 'none'; el.innerHTML = html; if (!same) { void el.offsetWidth; el.style.animation = '' }
  window.scrollTo(0, same ? y : 0);
  unmount = (res && res.unmount) || null; lastPath = path; drawNav(m.route.tab);
  if (res && res.mount) { try { await res.mount(el) } catch (e) { console.error(e) } }
}
setRerender(() => { render() });
window.addEventListener('hashchange', render);
actions['nav.back'] = () => history.length > 1 ? history.back() : go('home'); actions['app.reload'] = () => location.reload();

/* ---------- Event delegation ---------- */
document.addEventListener('click', e => { const el = e.target.closest('[data-a]'); if (!el || el.disabled) return; const f = actions[el.dataset.a]; if (f) { try { const r = f(el.dataset.p, el, e); if (r && r.catch) r.catch(x => console.error(x)) } catch (x) { console.error(x) } } });
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('[data-a][role=button]')) { e.preventDefault(); e.target.click() } });
document.addEventListener('change', e => { const el = e.target.closest('[data-c]'); if (!el) return; const f = changes[el.dataset.c]; if (f) { const v = el.type === 'checkbox' ? el.checked : el.value; try { const r = f(v, el, e); if (r && r.catch) r.catch(x => console.error(x)) } catch (x) { console.error(x) } } });
document.addEventListener('input', e => { const el = e.target.closest('[data-i]'); if (!el) return; const f = inputs[el.dataset.i]; if (f) f(el.value, el, e) });

/* ---------- Onboarding (4 short steps, every setting can be changed later) ---------- */
const GOAL_PICKS = [['salah', 'fajr'], ['salah', 'five'], ['quran', 'daily'], ['dhikr', 'morning']];
function renderOnboarding() {
  document.body.classList.add('onboarding'); $('#nav').hidden = true; document.body.classList.remove('quiet-mode');
  const s = ob.step, nav = (back, label) => `<div class="row-btns" style="justify-content:space-between;margin-block-start:var(--s5)">${back ? `<button class="btn" data-a="ob.back">${t('back')}</button>` : '<span></span>'}<button class="btn primary" data-a="ob.next">${label}</button></div><div class="center"><button class="btn sm" style="border:0" data-a="ob.skip">${t('skipSetup')}</button></div>`;
  const dots = `<div class="center" style="margin-block:var(--s4)" aria-hidden="true">${[0, 1, 2, 3].map(i => `<span style="display:inline-block;width:${i === s ? 22 : 8}px;height:8px;border-radius:9px;margin:0 3px;background:${i === s ? 'var(--gold)' : 'var(--line2)'};transition:.3s"></span>`).join('')}</div>`;
  let body;
  if (s === 0) body = `<div class="center" style="padding-top:var(--s6)">${logoMark(84)}<h1 style="font-size:46px;margin-block:var(--s3) var(--s2)">Istiqama</h1><div class="gold" style="font-size:22px;font-family:var(--ar)">إستقامة</div><p class="muted" style="margin-block:var(--s4);font-size:18px">${t('tagline')}</p><p class="muted">${t('obWelcome')}</p></div><label class="f">${t('language')}</label><div class="seg">${[['en', 'English'], ['fr', 'Français'], ['ar', 'العربية']].map(([k, l]) => `<button class="${S.set.lang === k ? 'on' : ''}" aria-pressed="${S.set.lang === k}" data-a="ob.lang" data-p="${k}">${l}</button>`).join('')}</div>${nav(false, t('begin'))}`;
  if (s === 1) body = `<h1>${t('obWho')}</h1><p class="muted">${t('later')}</p><label class="f" for="ob-n">${t('callYou')}</label><input id="ob-n" value="${esc(S.profile.name)}" maxlength="60" autocomplete="given-name"><label class="f" for="ob-c">${t('city')}</label><select id="ob-c" data-c="ob.city">${CITIES.map((c, i) => `<option value="${i}" ${S.loc.ci === i ? 'selected' : ''}>${esc(c[0])}</option>`).join('')}${typeof S.loc.ci !== 'number' ? `<option selected value="x">${esc(S.loc.name)}</option>` : ''}</select><button class="btn sm" style="margin-block-start:var(--s2)" data-a="ob.geo">${icon('pin', 16)} ${t('useMyLocation')}</button><p class="muted small" style="margin-block-start:var(--s3)">${t('obLocNote')}</p>${nav(true, t('continue'))}`;
  if (s === 2) body = `<h1>${t('obCalc')}</h1><label class="f" for="ob-m">${t('method')}</label><select id="ob-m" data-c="ob.method">${Object.entries(METHODS).map(([k, m]) => `<option value="${k}" ${S.set.method === k ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}</select><label class="f">${t('asrMethod')}</label><div class="seg">${[[1, t('asrStd')], [2, t('asrHanafi')]].map(([v, l]) => `<button class="${S.set.asr === v ? 'on' : ''}" data-a="ob.asr" data-p="${v}">${l}</button>`).join('')}</div><label class="f">${t('appearance')}</label><div class="seg">${[['auto', t('auto')], ['dark', t('dark')], ['light', t('light')]].map(([k, l]) => `<button class="${S.set.theme === k ? 'on' : ''}" data-a="ob.theme" data-p="${k}">${l}</button>`).join('')}</div><p class="muted small" style="margin-block-start:var(--s3)">${t('calcDisclaimer')}</p>${nav(true, t('continue'))}`;
  if (s === 3) body = `<h1>${t('obLast')}</h1><div class="card"><label class="row-toggle" style="border:0"><span><b>${t('remindersOn')}</b><small class="muted">${t('obRemNote')}</small></span><input type="checkbox" class="switch" role="switch" id="ob-r" ${S.set.rem.on ? 'checked' : ''}></label></div><label class="f">${t('og')}</label><div class="chips" style="margin-block-start:var(--s2)">${GOAL_PICKS.map(([c, k]) => `<button class="chip ${ob.goals.includes(c + '.' + k) ? 'on' : ''}" aria-pressed="${ob.goals.includes(c + '.' + k)}" data-a="ob.goal" data-p="${c}.${k}">${t('gs.' + c + '.' + k)}</button>`).join('')}</div><p class="muted small">${t('obGoalsNote')}</p>${nav(true, t('start'))}`;
  view().innerHTML = `<div style="max-width:480px;margin:0 auto">${body}${dots}</div>`; scrollTo(0, 0);
}
const obRead = () => { const n = $('#ob-n'); if (n) S.profile.name = n.value.trim().slice(0, 60); const r = $('#ob-r'); if (r) S.set.rem.on = r.checked };
actions['ob.lang'] = v => { S.set.lang = v; setLang(v); save('set'); renderOnboarding() };
actions['ob.next'] = async () => { obRead(); if (ob.step === 3) return finishOnboarding(); ob.step++; save('profile', 'set'); renderOnboarding() };
actions['ob.back'] = () => { obRead(); ob.step = Math.max(0, ob.step - 1); renderOnboarding() };
actions['ob.skip'] = () => { obRead(); finishOnboarding() };
changes['ob.city'] = v => { if (v === 'x') return; const c = CITIES[+v]; S.loc = { ci: +v, name: c[0], lat: c[1], lng: c[2], tz: c[3] }; save('loc') };
changes['ob.method'] = v => { S.set.method = v; save('set') };
actions['ob.asr'] = v => { obRead(); S.set.asr = +v; save('set'); renderOnboarding() }; actions['ob.theme'] = v => { obRead(); S.set.theme = v; save('set'); applyTheme(); renderOnboarding() };
actions['ob.goal'] = p => { obRead(); const i = ob.goals.indexOf(p); i < 0 ? ob.goals.push(p) : ob.goals.splice(i, 1); renderOnboarding() };
actions['ob.geo'] = () => { obRead(); if (!navigator.geolocation) return toast(t('geoErr')); navigator.geolocation.getCurrentPosition(p => { S.loc = { ci: 'geo', name: t('myLocation'), lat: Math.max(-89.9, Math.min(89.9, p.coords.latitude)), lng: p.coords.longitude, tz: deviceTz() }; save('loc'); renderOnboarding() }, () => toast(t('geoErr')), { timeout: 12000 }) };
async function finishOnboarding() {
  ob.goals.forEach(p => { const [c] = p.split('.'); S.goals.push({ id: Date.now() * 1000 + Math.floor(Math.random() * 999), t: t('gs.' + p), cat: c, d: {}, a: false, p: false, r: '' }) });
  S.profile.onboarded = true; save('profile', 'set', 'goals', 'loc'); await flush();
  if (location.hash && location.hash !== '#/home') history.replaceState(null, '', '#/home'); lastPath = null; await render();
  if (S.set.rem.on) { const { permission } = await import('./salah/notify.js'); if ((await permission(true)) !== 'granted') { S.set.rem.on = false; save('set'); toast(t('permDenied')) } else resched() }
}

/* ---------- PIN lock ---------- */
let hiddenAt = 0, locked = false;
function showLock() {
  if (locked || !S.lock.on) return Promise.resolve(); locked = true;
  return new Promise(res => {
    const d = document.createElement('div'); d.id = 'lock'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', t('locked'));
    d.style.cssText = 'position:fixed;inset:0;z-index:100;background:var(--bg);display:grid;place-items:center;padding:24px';
    d.innerHTML = `<div style="width:min(340px,100%);text-align:center">${logoMark(56)}<h2 style="margin-block:12px 4px">${t('locked')}</h2><p class="muted">${t('enterPin')}</p><input id="lk" type="password" inputmode="numeric" maxlength="8" autocomplete="off" aria-label="${t('pin')}" style="text-align:center;font-size:22px;letter-spacing:6px"><div id="lk-m" class="small err" style="border:0;min-height:22px" role="alert"></div><button class="btn primary block" id="lk-b">${t('unlock')}</button></div>`;
    document.body.appendChild(d); const inp = d.querySelector('#lk'); inp.focus(); let tries = 0;
    const go_ = async () => { const h = await hashPin(inp.value, S.lock.salt); if (h.hash === S.lock.hash) { d.remove(); locked = false; res() } else { tries++; inp.value = ''; d.querySelector('#lk-m').textContent = t('pinWrong'); d.querySelector('#lk-b').disabled = true; setTimeout(() => { const b = d.querySelector('#lk-b'); if (b) b.disabled = false }, Math.min(8000, 600 * tries)) } };
    d.querySelector('#lk-b').onclick = go_; inp.onkeydown = e => { if (e.key === 'Enter') go_() };
  });
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { hiddenAt = Date.now(); return }
  if (S.lock.on && hiddenAt && Date.now() - hiddenAt > 60000) showLock();
  if (S.profile.onboarded) { S.meta.lastOpen = Date.now(); save('meta'); resched(); if (!document.querySelector('#sheet-root.open')) render() }
});

/* ---------- Boot ---------- */
async function boot() {
  view().innerHTML = `<div class="splash"><div class="pulse">${logoMark(72)}<div class="brand" style="justify-content:center;margin-block-start:var(--s3)">Istiqama</div></div></div>`;
  try { await init() } catch (e) { console.error(e); view().innerHTML = `<div class="card err"><h3>${esc('Storage error')}</h3><p>Istiqama could not open its local storage. Your data was not changed.</p><button class="btn" data-a="app.reload">Retry</button></div>`; return }
  pager.prevOpen = S.meta.lastOpen; S.meta.lastOpen = Date.now(); save('meta');
  setLang(S.set.lang); applyTheme(); try { matchMedia('(prefers-color-scheme: light)').addEventListener('change', applyTheme) } catch (e) {}
  if (S.lock.on) await showLock();
  await render(); resched();
  window.__istiqama = { S, version: VERSION, render };       // handle for automated tests
  const NATIVE = !!(window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform());
  if ('serviceWorker' in navigator) {
    if (NATIVE) { navigator.serviceWorker.getRegistrations().then(r => r.forEach(x => x.unregister())).catch(() => {}); if (window.caches) caches.keys().then(k => k.forEach(x => caches.delete(x))).catch(() => {}) }
    else if (location.protocol.indexOf('http') === 0) navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}
boot();
