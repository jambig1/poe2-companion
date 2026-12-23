const cacheName = 'poe2-companion-21';
// Core files are cached on install. Class artwork and other assets are
// cached the first time they are used, so only the active class is stored.
const files = ['./','./index.html','./style.css?v=21','./app.js?v=21','./tree.js?v=21','./build-file.js?v=21','./item-check.js?v=21','./extras.js?v=21','./campaign.js?v=21','./advisor.js?v=21',
  './build-art.js','./gear-images.js','./build.json','./manifest.webmanifest', ...[
  'tree.json','icons.json','bases.json','gems.json','fonts/geist.woff2','build-art.webp','skills.webp','skills-disabled.webp','frame.webp','background.webp','group-background.webp','icon-180.png','icon-192.png','icon-512.png'
].map(file => './assets/' + file)];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(files)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (/^(dagger-shadow|poe2-companion)-/.test(key) && key !== cacheName) await caches.delete(key);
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
    const cached = await cache.match(event.request);
    if (cached) return cached;
    const response = await fetch(event.request);
    if (response.ok) cache.put(event.request, response.clone());
    return response;
  })());
});
