/* global cacheName, assets */
self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(assets)))
})
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith('codequiz-') && key !== cacheName)
    .map(key => caches.delete(key)))))
})
self.addEventListener('fetch', event => {
  const request = event.request
  const scope = self.registration.scope
  if (request.method !== 'GET' || !request.url.startsWith(scope)) return
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(async () => (await caches.open(cacheName)).match('index.html', { ignoreVary: true })))
    return
  }
  if (!assets.includes(request.url.slice(scope.length))) return
  event.respondWith(caches.open(cacheName).then(async cache => (await cache.match(request, { ignoreVary: true })) ?? fetch(request)))
})
