// Vite prepends the version and complete asset list to the production worker.
const scope = new URL(self.registration.scope);
const prefix = 'cue-master:' + scope.pathname + ':';
const cacheName = prefix + CACHE_VERSION;
const index = new URL('index.html', scope).href;
const assets = new Set(OFFLINE_ASSETS.map(path => new URL(path, scope).href));

const hashed = new URL('assets/', scope).href;

self.addEventListener('install', event => {
  // Hashed build files never change under their name, so they may come from the HTTP cache the page (and its
  // prefetch of the game chunk) already filled; everything else is fetched fresh.
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll([...assets].map(
    url => new Request(url, { cache: url.startsWith(hashed) ? 'default' : 'reload' }),
  ))));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) {
      if (name.startsWith(prefix) && name !== cacheName) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== scope.origin) return;
  if (request.mode === 'navigate' && (url.pathname === scope.pathname || url.pathname === new URL(index).pathname)) {
    // Keep HTML with the asset version that installed it, including during updates.
    event.respondWith(caches.open(cacheName).then(async cache => (await cache.match(index)) ?? fetch(request)));
  } else if (assets.has(url.href)) {
    event.respondWith(caches.open(cacheName).then(async cache => (await cache.match(request)) ?? fetch(request)));
  }
});
