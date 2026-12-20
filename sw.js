/* Network-first navigation and only a public, static offline notice in Cache Storage.
   Authentication, Supabase requests, user data and map tiles are never cached here. */
'use strict';
const CACHE_PREFIX = 'paris-elegance-offline-';
const CACHE = CACHE_PREFIX + 'v1';
const OFFLINE = new URL('./offline.html', self.registration.scope).href;
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.add(new Request(OFFLINE, {cache: 'reload'}));
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith(CACHE_PREFIX) && name !== CACHE)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || request.mode !== 'navigate') return;
  const url = new URL(request.url);
  const scope = new URL(self.registration.scope);
  if (url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
  event.respondWith((async () => {
    try { return await fetch(request); }
    catch {
      const cache = await caches.open(CACHE);
      return (await cache.match(OFFLINE)) ||
        new Response('Paris Élégance — connexion Internet nécessaire.', {
          status: 503, headers: {'Content-Type': 'text/plain; charset=utf-8'}
        });
    }
  })());
});
