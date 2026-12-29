/* SPACED: Manifest — offline support (v0.53). Network first, so new builds arrive right away;
   the cached copy is used only when there's no connection. */
const CACHE = 'manifest-v1';
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(['./', 'index.html', 'css/style.css', 'css/battle.css', 'css/menu.css', 'css/look.css', 'assets/fonts/manifest-icons.woff2', 'manifest.webmanifest', 'assets/icons/icon-192.png']).catch(() => {}))); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  // v0.291: the game's own code and data always check for a newer copy (a tiny "still the same?" when nothing changed), so the many files can't get out of step after an update
  const own = req.mode !== 'navigate' && /\/(js|data|css)\//.test(new URL(req.url).pathname);
  e.respondWith((own ? fetch(req, { cache: 'no-cache' }) : fetch(req)).then(res => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); } return res; })
    .catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
});
