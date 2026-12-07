// Webster — The Book. Offline-first: the entrance and everything the book
// has opened ride on the phone; uncached originals fall back honestly.
const CACHE = 'webster-book-v1';
const PRECACHE = [
  './',
  './index.html',
  './offline.html',
  './manifest.webmanifest',
  './icon.svg',
  './originals/creator-hub/7e8aa7db26__WEBSTER_OS_V20_CREATOR_HUB_MASTER_MERGE__7e8aa7db.html',
  './originals/companion-little-webster/26bf8b3a77__northstar-march28-tactile-universe-0-1.html',
  './originals/companion-little-webster/1dc083b2cf__webster-os-golden-totality-phone-v1.html',
  './originals/companion-little-webster/40a0f65108__webster-os-mirror-full.app.html'
];

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await Promise.all(PRECACHE.map((u) => c.add(u).catch(() => {})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const hit = await c.match(e.request, { ignoreSearch: true });
    if (hit) return hit;
    try {
      const res = await fetch(e.request);
      if (res.ok) c.put(e.request, res.clone());
      return res;
    } catch (err) {
      if (e.request.mode === 'navigate') {
        const off = await c.match('./offline.html');
        if (off) return off;
      }
      throw err;
    }
  })());
});
