// Offline play. Network first, so a new version is picked up as soon as there is a connection; when there is none, the
// last copy saved here is served. Everything the game needs is saved on install, and anything else as it is fetched.
// Every fetch asks the server whether the file changed (cache: 'no-cache'): GitHub Pages lets the browser keep a file
// 10 minutes without asking, and the modules came back half new and half old. A network that does not answer in a few
// seconds (a Wi-Fi with no internet) gets the saved copy, and the answer still updates it when it comes.
const CACHE = 'stickn-peel';
const CORE = ['./', 'index.html', 'manifest.webmanifest', 'css/game.css', 'js/main.js', 'js/engine.js', 'js/levels.js',
  'js/art.js', 'js/fx.js', 'js/sounds.js', 'js/haptics.js', 'js/stage.js', 'js/rng.js', 'js/catalog.js', 'js/books.js', 'vendor/pixi.min.mjs', 'fonts/lilita-one.woff2', 'fonts/baloo2.woff2', 'img/logo-sign.png', 'img/grain.png', 'img/paper.png', 'img/tape.png',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png', 'icons/favicon-32.png'];
const PATIENCE = 4000;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'no-cache' })))));
  self.skipWaiting();
});
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  const saved = () => caches.match(req, { ignoreSearch: true }).then(hit => hit || caches.match('index.html'));
  // (A page's own request cannot be copied with options: it goes by its address.)
  const ask = req.mode === 'navigate' ? new Request(req.url, { cache: 'no-cache' }) : new Request(req, { cache: 'no-cache' });
  const net = fetch(ask).then(async res => {
    if (res.ok) { const c = await caches.open(CACHE); await c.put(req, res.clone()); }
    return res;
  });
  e.waitUntil(net.catch(() => {}));
  e.respondWith(new Promise(done => {
    const late = setTimeout(() => saved().then(hit => hit && done(hit)), PATIENCE);
    net.then(done, () => { clearTimeout(late); saved().then(done); });
  }));
});
