// Offline play. Network first, so a new version is picked up as soon as there is a connection; when there is none, the
// last copy saved here is served. Everything the game needs is saved on install, and anything else as it is fetched.
const CACHE = 'stickn-peel';
const CORE = ['./', 'index.html', 'manifest.webmanifest', 'css/game.css', 'js/main.js', 'js/engine.js', 'js/levels.js',
  'js/art.js', 'js/fx.js', 'js/haptics.js', 'js/stage.js', 'js/rng.js', 'js/catalog.js', 'vendor/pixi.min.mjs', 'fonts/lilita-one.woff2', 'fonts/baloo2.woff2', 'img/logo-sign.png',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-32.png'];

self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE))); self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(fetch(req).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  }).catch(() => caches.match(req, { ignoreSearch: true }).then(hit => hit || caches.match('index.html'))));
});
