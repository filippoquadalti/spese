// Tiene una copia dei file dell'app (mai dei dati) per aprirla anche senza rete.
const COPIA = 'spese-v3'
const FILE = ['./', 'stile.css', 'tema.js', 'app.js', 'logica.js', 'analisi.js', 'api.js', 'config.js', 'manifest.webmanifest', 'icona-180.png', 'icona-192.png']
self.addEventListener('install', e => e.waitUntil(caches.open(COPIA).then(c => c.addAll(FILE)).then(() => self.skipWaiting())))
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(k => Promise.all(k.filter(n => n !== COPIA).map(n => caches.delete(n)))).then(() => self.clients.claim())))
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => {
    if (r.ok) { const copia = r.clone(); e.waitUntil(caches.open(COPIA).then(c => c.put(e.request, copia))) }
    return r
  }).catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || (e.request.mode === 'navigate' && await caches.match('./')) || Response.error()))
})
