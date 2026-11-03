/* BoardPrep service worker: shows the offline page when a page cannot be fetched.
   It keeps only the offline page and the static files that never change under the same name. */
const CACHE = "boardprep-v1";
const OFFLINE = "/offline";

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      const res = await fetch(OFFLINE, { cache: "reload" });
      await cache.put(OFFLINE, res.clone());
      // also keep the files the offline page needs to draw itself
      const html = await res.text();
      const files = new Set(html.match(/\/_next\/static\/[^"'\\)\s]+/g) || []);
      files.add("/mascot-study.webp");
      await Promise.all([...files].map((f) => cache.add(f).catch(() => undefined)));
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k.startsWith("boardprep-") && k !== CACHE).map((k) => caches.delete(k)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // pages: the network first, the offline page when the network fails
  if (req.mode === "navigate") {
    event.respondWith(fetch(req).catch(() => caches.match(OFFLINE)));
    return;
  }

  // built files and images: file names change when content changes, so a saved copy is always right
  if (url.pathname.startsWith("/_next/static/") || /\.(webp|png|svg|woff2)$/.test(url.pathname)) {
    event.respondWith(
      caches.open(CACHE).then(async (cache) => {
        const hit = await cache.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok) cache.put(req, res.clone());
        return res;
      }),
    );
  }
});
