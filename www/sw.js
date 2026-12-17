// Service worker for the web/PWA build only (the Android app unregisters it and serves files locally).
// CI stamps __BUILD__ (commit hash) and the precache list, so each release gets its own cache and works offline.
// Unstamped (local dev) it does nothing, so you never see stale files while developing.
const V = 'istiqama-__BUILD__';
const SHELL = /*PRECACHE*/[]/*END*/;
const DEV = V.includes('__BUILD__');
self.addEventListener('install', e => { if (DEV) return self.skipWaiting(); self.skipWaiting(); e.waitUntil(caches.open(V).then(c => c.addAll(['./', ...SHELL]))) });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (DEV || r.method !== 'GET' || u.origin !== location.origin) return;       // never touch cross-origin requests (audio, mosque finder)
  if (r.mode === 'navigate') { e.respondWith(fetch(r).then(n => { const c = n.clone(); caches.open(V).then(x => x.put(r, c)); return n }).catch(() => caches.match(r).then(m => m || caches.match('index.html') || caches.match('./')))); return }
  e.respondWith(caches.match(r).then(m => m || fetch(r).then(n => { if (n.ok) { const c = n.clone(); caches.open(V).then(x => x.put(r, c)) } return n })));
});
