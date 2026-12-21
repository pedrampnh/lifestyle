const scope = self.registration.scope;
const prefix = `zy:${new URL(scope).pathname}:`;
const cacheName = prefix + "v2";
const assets = [
  "manifest.webmanifest", "fonts/vazirmatn.woff2", "fonts/vazirmatn-latin.woff2",
  "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-512.png", "icons/apple-touch-icon.png",
  ...["morning", "garage", "home", "work", "personal", "family", "health", "learning", "finance", "calendar"].map(name => `art/${name}.webp`),
].map(path => new URL(path, scope).href);

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll([scope, ...assets]);
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith(prefix) && k !== cacheName).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET" || !req.url.startsWith(scope)) return;
  if (assets.includes(req.url)) {
    event.respondWith(caches.match(req, { cacheName }).then(hit => hit || fetch(req)));
    return;
  }
  const url = new URL(req.url);
  if (req.mode !== "navigate" || ![scope, scope + "index.html"].includes(url.origin + url.pathname)) return;
  // The entire JS/CSS bundle is inline. Never return it in place of a missing
  // font, image or a resource belonging to a different GitHub Pages site.
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    try {
      const response = await fetch(req);
      if (response.ok) await cache.put(scope, response.clone()).catch(() => {});
      return response;
    } catch {
      return (await cache.match(scope)) || Response.error();
    }
  })());
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window" });
    const open = windows.find(client => client.url.startsWith(scope));
    if (open) return open.focus();
    return self.clients.openWindow(scope);
  })());
});