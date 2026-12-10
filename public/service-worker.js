const CACHE_NAME = 'loungelink-v4-' + self.registration.scope;
const BASE = self.registration.scope;
const ASSETS = [BASE, BASE + 'index.html', BASE + 'logo.svg', BASE + 'manifest.json'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.map((key) => (key.startsWith('loungelink-v4-') && key.endsWith(BASE) && key !== CACHE_NAME ? caches.delete(key) : undefined)))
    )
  );
  self.clients.claim();
});

// Network first, so a new deploy is never hidden behind an old cache.
// The cache is only the offline fallback.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = e.request.url;
  if (!url.startsWith('http') || url.includes('socket.io') || url.includes('@vite') || url.includes('node_modules')) return;

  e.respondWith(
    fetch(e.request)
      .then((response) => {
        if (response && response.status === 200 && url.startsWith(BASE)) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(e.request, copy));
        }
        return response;
      })
      .catch(() =>
        caches.match(e.request).then((hit) => hit || (e.request.mode === 'navigate' ? caches.match(BASE).then(home=>home||new Response('Offline',{status:503})) : new Response('Offline',{status:503})))
      )
  );
});
