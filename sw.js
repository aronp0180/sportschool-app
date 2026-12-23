// Zorgt dat de app zonder bereik werkt. Verhoog VERSIE bij elke wijziging.
const VERSIE = 'trainingslog-1';
const BESTANDEN = ['./', 'index.html', 'app.css', 'opslag.js', 'app.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png',
  'barlow-latin-400-normal.woff2', 'barlow-latin-600-normal.woff2', 'barlow-semi-condensed-latin-700-normal.woff2'];

self.addEventListener('install', e => e.waitUntil(
  caches.open(VERSIE)
    .then(c => c.addAll(BESTANDEN.map(b => new Request(b, { cache: 'reload' }))))
    .then(() => self.skipWaiting())
));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys()
    .then(k => Promise.all(k.filter(n => n.startsWith('trainingslog-') && n !== VERSIE).map(n => caches.delete(n))))
    .then(() => self.clients.claim())
));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith(caches.open(VERSIE).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
