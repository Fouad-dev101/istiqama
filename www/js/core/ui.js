// Shared UI building blocks: escaping, sheets, dialogs, toasts, small components.
import { t } from './i18n.js'; import { icon } from './icons.js';
export const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const $ = (s, r = document) => r.querySelector(s); export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const actions = {};            // click handlers by name (see the data-a attribute), registered by feature modules
export const changes = {};            // change-event handlers (data-c attribute)
export const inputs = {};             // input-event handlers (data-i attribute), fire while typing
export let rerender = () => {}; export const setRerender = f => { rerender = f };
let lastFocus = null;
export function openSheet(html, { label = '', onClose } = {}) {
  closeSheet(true); lastFocus = document.activeElement;
  const root = $('#sheet-root'); root.innerHTML = `<div class="scrim" data-a="sheet.close"></div><div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(label)}"><div class="grab" aria-hidden="true"></div>${html}</div>`;
  root.classList.add('open'); document.body.classList.add('noscroll'); root._onClose = onClose;
  const f = $('input,textarea,select,button.primary', root.querySelector('.sheet')); (f || root.querySelector('.sheet')).focus?.();
}
export function closeSheet(silent) {
  const root = $('#sheet-root'); if (!root.classList.contains('open')) return;
  root.classList.remove('open'); root.innerHTML = ''; document.body.classList.remove('noscroll');
  const cb = root._onClose; root._onClose = null; if (!silent && cb) cb(); if (lastFocus && lastFocus.focus && document.contains(lastFocus)) lastFocus.focus();
}
document.addEventListener('keydown', e => {
  const root = $('#sheet-root'); if (!root || !root.classList.contains('open')) return;
  if (e.key === 'Escape') { closeSheet(); return }
  if (e.key === 'Tab') { const f = $$('button,input,select,textarea,[tabindex]:not([tabindex="-1"])', root).filter(x => !x.disabled); if (!f.length) return; const a = f[0], b = f[f.length - 1];
    if (e.shiftKey && document.activeElement === a) { e.preventDefault(); b.focus() } else if (!e.shiftKey && document.activeElement === b) { e.preventDefault(); a.focus() } }
});
actions['sheet.close'] = () => closeSheet();
/** Promise-based confirmation sheet (replaces window.confirm). */
export function confirmSheet({ title, body = '', ok, danger = false }) {
  return new Promise(res => {
    let done = false; const fin = v => { if (!done) { done = true; res(v) } };
    openSheet(`<h3>${esc(title)}</h3>${body ? `<p class="muted">${esc(body)}</p>` : ''}<div class="row-btns"><button class="btn" data-a="confirm.no">${t('cancel')}</button><button class="btn ${danger ? 'danger' : 'primary'}" data-a="confirm.yes">${esc(ok || t('ok'))}</button></div>`, { label: title, onClose: () => fin(false) });
    actions['confirm.yes'] = () => { fin(true); closeSheet(true) }; actions['confirm.no'] = () => { fin(false); closeSheet(true) };
  });
}
let toastTimer; export function toast(msg) {
  const el = $('#toast'); el.textContent = msg; el.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}
export const ring = (done, total, size = 96) => { const r = 40, C = 2 * Math.PI * r, f = total ? done / total : 0;
  return `<svg class="ring" width="${size}" height="${size}" viewBox="0 0 100 100" role="img" aria-label="${done}/${total}"><circle cx="50" cy="50" r="${r}" fill="none" stroke="var(--line)" stroke-width="7"/><circle class="ring-fg" cx="50" cy="50" r="${r}" fill="none" stroke="var(--teal)" stroke-width="7" stroke-linecap="round" stroke-dasharray="${(C * f).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 50 50)"/><text x="50" y="58" text-anchor="middle" class="ring-t">${done}/${total}</text></svg>` };
export const seg = (opts, val, action) => `<div class="seg" role="group">${opts.map(([v, l]) => `<button class="${v === val ? 'on' : ''}" aria-pressed="${v === val}" data-a="${action}" data-p="${esc(v)}">${esc(l)}</button>`).join('')}</div>`;
export const toggle = (id, on, label, sub = '') => `<label class="row-toggle"><span><b>${esc(label)}</b>${sub ? `<small class="muted">${esc(sub)}</small>` : ''}</span><input type="checkbox" class="switch" role="switch" data-c="${id}" ${on ? 'checked' : ''}></label>`;
export const empty = (ic, title, body, cta = '') => `<div class="empty">${icon(ic, 34)}<h3>${esc(title)}</h3><p class="muted">${esc(body)}</p>${cta}</div>`;
export const topbar = (title, back = true, right = '') => `<header class="topbar">${back ? `<button class="icon-btn" data-a="nav.back" aria-label="${t('back')}">${icon('back', 22, 'flip')}</button>` : '<span></span>'}<h1>${esc(title)}</h1><span class="tb-right">${right}</span></header>`;
export const section = (title, body, right = '') => `<section class="sec"><div class="sec-h"><h2>${esc(title)}</h2>${right}</div>${body}</section>`;
export const progressBar = pct => `<div class="bar" role="progressbar" aria-valuenow="${Math.round(pct)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${Math.max(0, Math.min(100, pct))}%"></i></div>`;
