// webster-pocket-sw.js
// Scoped offline-first Service Worker for os.createai.digital/webster-pocket/
// Only manages caches prefixed with 'webster-pocket-'; never deletes unrelated origin caches.
const POCKET_CACHE = 'webster-pocket-v20261129';
const POCKET_CACHE_PREFIX = 'webster-pocket-';
const POCKET_URLS = [
  './',
  './index.html',
  './manifest.webmanifest'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(POCKET_CACHE)
      .then((cache) => cache.addAll(POCKET_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key.startsWith(POCKET_CACHE_PREFIX) && key !== POCKET_CACHE)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const reqUrl = new URL(event.request.url);
  if (reqUrl.origin !== self.location.origin) return;

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((resp) => {
        if (resp && resp.ok && resp.type === 'basic' && reqUrl.pathname.includes('/webster-pocket/')) {
          const clone = resp.clone();
          caches.open(POCKET_CACHE).then((c) => c.put(event.request, clone));
        }
        return resp;
      }).catch(() => cached || new Response('Offline — Webster Pocket cache miss', { status: 503 }));
    })
  );
});
