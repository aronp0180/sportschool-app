// Zorgt dat de app zonder bereik werkt. Verhoog VERSIE bij elke wijziging.
const VERSIE = 'trainingslog-80';
// De 3D-uitleg staat apart en wordt pas bewaard als je hem gebruikt. Verhoog UITLEG alleen als er iets in de map 3d verandert.
const UITLEG = 'uitleg3d-2';
const BESTANDEN = ['./', 'index.html', 'app.css', 'config.js', 'opslag.js', 'oefeningen.js', 'schemas.js', 'gewichten.js', 'trainen.js', 'account.js', 'groep.js', 'standaard.js', 'chat.js', 'overzetten.js', 'beginscherm.js', 'dashboard.js', 'welkom.js', 'uitleg.js', 'app.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png',
  'anton-latin-400-normal.woff2', 'geist-latin-400-normal.woff2', 'geist-latin-500-normal.woff2', 'geist-latin-600-normal.woff2', 'geist-latin-800-normal.woff2'];

self.addEventListener('install', e => e.waitUntil(
  caches.open(VERSIE)
    .then(c => c.addAll(BESTANDEN.map(b => new Request(b, { cache: 'reload' }))))
    .then(() => self.skipWaiting())
));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys()
    .then(k => Promise.all(k.filter(n => (n.startsWith('trainingslog-') && n !== VERSIE) || (n.startsWith('uitleg3d-') && n !== UITLEG)).map(n => caches.delete(n))))
    .then(() => self.clients.claim())
));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  if (e.request.url.startsWith(self.registration.scope + '3d/')) return e.respondWith(uitleg(e));
  e.respondWith(caches.open(VERSIE).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
async function uitleg(e) {
  const c = await caches.open(UITLEG), had = await c.match(e.request); if (had) return had;
  const r = await fetch(e.request); if (r.ok) e.waitUntil(c.put(e.request, r.clone()).catch(() => {})); return r;
}
