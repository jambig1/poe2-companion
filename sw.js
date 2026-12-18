const cacheName = 'dagger-shadow-10';
const files = ['./index.html','./style.css?v=10','./app.js?v=10','./tree.js?v=10','./build-art.js','./gear-images.js','./campaign.js?v=8','./catalogue.js?v=10','./build.json','./deadeye.json','./manifest.webmanifest', ...[
  'tree.json','build-art.webp','shadow.webp','skills.webp','skills-disabled.webp','frame.webp','background.webp','background-shadow.webp','group-background.webp','icon-180.png','icon-192.png','icon-512.png'
].map(file => './assets/' + file)];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(files)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith('dagger-shadow-') && key !== cacheName) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || !event.request.url.startsWith(self.registration.scope)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    if (event.request.mode === 'navigate') {
      try {
        const response = await fetch(event.request);
        if (response.ok) return response;
      } catch {}
      return (await cache.match('./index.html')) || Response.error();
    }
    return (await cache.match(event.request)) || fetch(event.request);
  })());
});
