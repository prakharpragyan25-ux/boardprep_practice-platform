// Bypass caching and clear caches in development
if (self.location.hostname === "localhost" || self.location.hostname === "127.0.0.1") {
  self.addEventListener("install", () => self.skipWaiting());
  self.addEventListener("activate", (event) => {
    event.waitUntil(
      caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
        .then(() => self.clients.claim())
    );
  });
}

/*
 * BoardPrep Service Worker (v4):
 * - Uses Cache-First for `/_next/static/*`, `/_next/image*`, and `/public/*.webp` (and `/*.webp`) assets.
 * - Never intercepts or blocks `/api/*` requests on slow network timeouts; `clientCache.ts` handles API SWR & deduplication cleanly.
 * - Uses Stale-While-Revalidate for public page navigations with offline fallback.
 */
<<<<<<< HEAD:webapp/public/sw.js
const STATIC_CACHE = "boardprep-static-v4";
const PAGE_CACHE = "boardprep-pages-v4";
=======
const STATIC_CACHE = "boardprep-static-v3";
const PAGE_CACHE = "boardprep-pages-v3";
const API_CACHE = "boardprep-api-v3";
>>>>>>> main:frontend/public/sw.js
const OFFLINE = "/offline";

// Freshness window: 3 minutes; max stale window: 30 minutes
const SWR_FRESH_MS = 3 * 60 * 1000;
const SWR_MAX_STALE_MS = 30 * 60 * 1000;

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(STATIC_CACHE);
      try {
        const res = await fetch(OFFLINE, { cache: "reload" });
        await cache.put(OFFLINE, res.clone());
        const html = await res.text();
        const files = new Set(html.match(/\/_next\/static\/[^"'\\)\s]+/g) || []);
        files.add("/mascot-study.webp");
        files.add("/mascot-idea.webp");
        files.add("/mascot-idea-head.webp");
        files.add("/avatar-default.webp");
        files.add("/login-bg.webp");
        await Promise.all([...files].map((f) => cache.add(f).catch(() => undefined)));
      } catch {
        // ignore install prefetch failure
      }
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keep = new Set([STATIC_CACHE, PAGE_CACHE]);
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter(
            (k) =>
              k.startsWith("boardprep-") &&
              !keep.has(k) &&
              !k.startsWith(`${API_CACHE}:`),
          )
          .map((k) => caches.delete(k)),
      );
      await self.clients.claim();
    })(),
  );
});

async function notifyClientsOfSync(url, kind) {
  try {
    const clients = await self.clients.matchAll({ type: "window", includeUncontrolled: false });
    for (const client of clients) {
      client.postMessage({
        type: "BOARDPREP_SWR_SYNCED",
        url,
        kind,
        timestamp: Date.now(),
      });
    }
  } catch {
    // ignore postMessage errors
  }
}

async function putWithTimestamp(cacheName, request, response) {
  if (!response || !response.ok || response.status !== 200) return;
  try {
    const cache = await caches.open(cacheName);
    const headers = new Headers(response.headers);
    headers.set("x-sw-cached-at", String(Date.now()));
    const body = await response.clone().arrayBuffer();
    const stamped = new Response(body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
    await cache.put(request, stamped);
  } catch {
    // ignore cache write errors
  }
}

function getCacheAgeMs(cachedResponse) {
  if (!cachedResponse) return Infinity;
  const raw = cachedResponse.headers.get("x-sw-cached-at");
  const ts = raw ? Number(raw) : 0;
  return ts > 0 ? Date.now() - ts : 0;
}

<<<<<<< HEAD:webapp/public/sw.js
=======
/* API responses and authenticated pages are cached per signed-in user. */
function cacheScope(req) {
  const raw = req.headers.get("x-boardprep-scope") || "anon";
  return String(raw).replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 80) || "anon";
}

function apiCacheName(req) {
  return `${API_CACHE}:${cacheScope(req)}`;
}

>>>>>>> main:frontend/public/sw.js
function isPrivatePage(pathname) {
  return /^\/(student|teacher|admin|login)(\/|$)/.test(pathname);
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

<<<<<<< HEAD:webapp/public/sw.js
  // Never block `/api/*` requests in the Service Worker; let `clientCache.ts` handle API caching & deduplication cleanly.
  if (url.pathname.startsWith("/api/")) {
=======
  // If a mutation (POST/PUT/PATCH/DELETE) hits /api/*, clear that resource from every
  // user-scoped API cache (a write can affect more than the current user's view).
  if (req.method !== "GET") {
    if (url.pathname.startsWith("/api/")) {
      event.waitUntil(
        (async () => {
          const cacheNames = (await caches.keys()).filter((k) => k.startsWith(`${API_CACHE}:`));
          await Promise.all(
            cacheNames.map(async (cacheName) => {
              const cache = await caches.open(cacheName);
              const keys = await cache.keys();
              await Promise.all(
                keys
                  .filter((k) => new URL(k.url).pathname.startsWith(url.pathname))
                  .map((k) => cache.delete(k)),
              );
            }),
          );
        })(),
      );
    }
>>>>>>> main:frontend/public/sw.js
    return;
  }

  // 1. Immutable static assets & .webp images: Cache-First
  if (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/_next/image") ||
    url.pathname.startsWith("/public/") ||
    /\.(webp|png|jpg|jpeg|svg|woff2)$/.test(url.pathname)
  ) {
    event.respondWith(
      caches.open(STATIC_CACHE).then(async (cache) => {
        const hit = await cache.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok) void cache.put(req, res.clone());
        return res;
      }),
    );
    return;
  }

<<<<<<< HEAD:webapp/public/sw.js
  // Authenticated pages contain per-user HTML/RSC data; never cache them in a shared browser profile cache.
  if (isPrivatePage(url.pathname)) return;

  // 2. Public page navigations & Next.js RSC transitions: Stale-While-Revalidate
=======
  // Authenticated API responses must never be stored in the shared service-worker cache.
  if (url.pathname.startsWith("/api/") && req.headers.has("authorization")) return;

  // 2. API GET requests: Stale-While-Revalidate (serves cached copy immediately when within window and syncs in background)
  if (url.pathname.startsWith("/api/") && !url.pathname.startsWith("/api/admin/login")) {
    event.respondWith(
      (async () => {
        const cacheName = apiCacheName(req);
        const cache = await caches.open(cacheName);
        const cached = await cache.match(req);
        const ageMs = getCacheAgeMs(cached);

        const networkPromise = fetch(req)
          .then(async (res) => {
            if (res && res.ok) {
              await putWithTimestamp(cacheName, req, res.clone());
              if (cached) {
                void notifyClientsOfSync(req.url, "api");
              }
            }
            return res;
          })
          .catch(() => null);

        if (cached && ageMs <= SWR_MAX_STALE_MS) {
          event.waitUntil(networkPromise);
          return cached;
        }

        const fresh = await networkPromise;
        if (fresh) return fresh;
        if (cached) return cached;
        return new Response(JSON.stringify({ error: "Offline" }), {
          status: 503,
          headers: { "Content-Type": "application/json" },
        });
      })(),
    );
    return;
  }

  // Authenticated pages contain per-user HTML/RSC data; never cache them in a shared
  // browser profile cache. They are still served normally from the network.
  if (isPrivatePage(url.pathname)) return;

  // 3. Page navigations & Next.js RSC transitions: Stale-While-Revalidate
>>>>>>> main:frontend/public/sw.js
  const isRsc = url.searchParams.has("_rsc") || req.headers.get("RSC") === "1";
  if (req.mode === "navigate" || isRsc) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(PAGE_CACHE);
        const cached = await cache.match(req);
        const ageMs = getCacheAgeMs(cached);

        const networkPromise = fetch(req)
          .then(async (res) => {
            if (res && res.ok) {
              await putWithTimestamp(PAGE_CACHE, req, res.clone());
              if (cached && ageMs >= SWR_FRESH_MS) {
                void notifyClientsOfSync(req.url, "page");
              }
            }
            return res;
          })
          .catch(() => null);

        if (cached && ageMs <= SWR_MAX_STALE_MS) {
          event.waitUntil(networkPromise);
          return cached;
        }

        const fresh = await networkPromise;
        if (fresh) return fresh;
        if (cached) return cached;
        if (req.mode === "navigate") {
          const offlineFallback = await caches.match(OFFLINE);
          if (offlineFallback) return offlineFallback;
        }
        return Response.error();
      })(),
    );
  }
});
