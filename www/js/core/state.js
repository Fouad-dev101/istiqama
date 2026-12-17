// In-memory state with write-through persistence to IndexedDB, plus versioned migration from v0.1 localStorage.
import * as db from './db.js';
import { defaults, sanitize, fromLegacy, SCHEMA } from './schema.js';
export const S = defaults();
const dirtyKv = new Set(), dirtyDays = new Set(), dirtyJr = new Set(); let timer = null, flushing = Promise.resolve();
export const listeners = new Set();
function assign(src) { for (const k of Object.keys(S)) delete S[k]; Object.assign(S, src) }
export async function init() {
  let kv = {}, days = {}, jr = {};
  try { [kv, days, jr] = await Promise.all([db.getAll('kv'), db.getAll('days'), db.getAll('journal')]) } catch (e) { console.warn('storage unavailable', e); S.__volatile = true }
  const hasNew = Object.keys(kv).length > 0;
  let data;
  if (hasNew) data = sanitize({ ...kv, days, journal: jr });
  else {
    let legacy = null; try { legacy = JSON.parse(localStorage.getItem('ist')) } catch (e) {}
    data = legacy ? fromLegacy(legacy) : null; // the old key is never deleted automatically
    if (data) data.meta.migratedFrom = '0.1';
  }
  const vol = S.__volatile; assign(data || defaults()); if (vol) S.__volatile = true;
  if (!S.meta.created) S.meta.created = Date.now();
  S.meta.schema = SCHEMA;
  if (!hasNew && !S.__volatile) await persistAll();
  return { migrated: !hasNew && !!data };
}
async function persistAll() {
  const ops = db.KV_KEYS.map(k => ['kv', 'put', k, S[k]]);
  for (const k of Object.keys(S.days)) ops.push(['days', 'put', k, S.days[k]]);
  for (const k of Object.keys(S.journal)) ops.push(['journal', 'put', k, S.journal[k]]);
  await db.batch(ops);
}
export function save(...keys) { keys.forEach(k => dirtyKv.add(k)); schedule() }
export function saveDay(k) { dirtyDays.add(k); schedule() }
export function saveJournal(k) { dirtyJr.add(k); schedule() }
function schedule() { clearTimeout(timer); timer = setTimeout(flush, 250) }
export function flush() {
  clearTimeout(timer); if (S.__volatile) return flushing;
  const ops = [];
  dirtyKv.forEach(k => ops.push(['kv', 'put', k, S[k]])); dirtyDays.forEach(k => ops.push(['days', S.days[k] && Object.keys(S.days[k]).length ? 'put' : 'delete', k, S.days[k]]));
  dirtyJr.forEach(k => ops.push(['journal', S.journal[k] ? 'put' : 'delete', k, S.journal[k]]));
  dirtyKv.clear(); dirtyDays.clear(); dirtyJr.clear();
  flushing = flushing.then(() => db.batch(ops)).catch(e => console.warn('save failed', e));
  return flushing;
}
addEventListener('pagehide', () => { flush() }); addEventListener('visibilitychange', () => { if (document.hidden) flush() });
/** Replace everything with sanitized data (import). Keeps the PIN lock of this device. */
export async function replaceAll(data) {
  const lock = S.lock; assign({ ...data, lock }); S.meta.schema = SCHEMA; S.meta.lastOpen = Date.now();
  if (S.__volatile) return;
  await flush(); await db.clearAll(); await persistAll();
}
export async function wipeAll() { await flush(); await db.clearAll(); assign(defaults()); S.meta.created = Date.now() }
