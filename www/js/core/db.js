// Minimal IndexedDB wrapper. Stores: kv (settings & small objects), days (prayer log by date), journal (entries by date).
const NAME = 'istiqama', STORES = ['kv', 'days', 'journal'];
let dbp = null;
export function open() {
  if (dbp) return dbp;
  dbp = new Promise((res, rej) => {
    const r = indexedDB.open(NAME, 1);
    r.onupgradeneeded = () => { for (const s of STORES) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s) };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); r.onblocked = () => rej(new Error('db blocked'));
  });
  return dbp;
}
const wrap = req => new Promise((res, rej) => { req.onsuccess = () => res(req.result); req.onerror = () => rej(req.error) });
export async function getAll(store) {
  const db = await open(), out = {};
  await new Promise((res, rej) => { const c = db.transaction(store).objectStore(store).openCursor(); c.onsuccess = () => { const x = c.result; if (x) { out[x.key] = x.value; x.continue() } else res() }; c.onerror = () => rej(c.error) });
  return out;
}
/** ops: array of [store, 'put'|'delete', key, value] applied in one transaction. */
export async function batch(ops) {
  if (!ops.length) return; const db = await open();
  await new Promise((res, rej) => {
    const tx = db.transaction([...new Set(ops.map(o => o[0]))], 'readwrite');
    for (const [s, op, k, v] of ops) op === 'put' ? tx.objectStore(s).put(v, k) : tx.objectStore(s).delete(k);
    tx.oncomplete = res; tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error || new Error('tx aborted'));
  });
}
export async function clearAll() { const db = await open(); await new Promise((res, rej) => { const tx = db.transaction(STORES, 'readwrite'); STORES.forEach(s => tx.objectStore(s).clear()); tx.oncomplete = res; tx.onerror = () => rej(tx.error) }) }
export const KV_KEYS = ['meta', 'profile', 'loc', 'set', 'goals', 'qada', 'quran', 'tasbih', 'ramadan', 'lock'];
