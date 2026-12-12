// Service worker: lets the site install as a phone app, load fast and open without internet.
// - Code files with a version (?v=...) never change, so they are kept and served instantly.
// - Everything else is fetched fresh when online, with the saved copy used when offline.
const CACHE = 'roster-v56-3';
const SHELL = ['./', 'manifest.json', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE && k !== CACHE + '-code').map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return; // Firebase and payments are never cached
  if (u.searchParams.has('v')) {            // versioned code file: cache first, keep forever
    e.respondWith(caches.open(CACHE + '-code').then(c => c.match(r).then(m => m || fetch(r).then(res => { if (res.ok && !res.redirected) c.put(r, res.clone()); return res; }))));
    return;
  }
  e.respondWith(fetch(r).then(res => {
    if (res.ok && res.type === 'basic' && !res.redirected) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(r, copy)); }
    return res;
  }).catch(() => caches.match(r).then(m => m || (r.mode === 'navigate' ? caches.match('./') : Response.error()))));
});
