/* Prime Basic Service Worker — PWA & Offline Support
 * - Precaches /offline shell and core brand icons
 * - Cache-first (+ background refresh) for /_next/static/* and static assets
 * - Network-first with cache fallback for GET API reads (excluding auth) and page navigations
 * - Falls back to /offline when a navigation fails while offline
 */

const CACHE_VERSION = "pls-basic-v1";
const STATIC_CACHE = `pls-static-${CACHE_VERSION}`;
const PAGES_CACHE = `pls-pages-${CACHE_VERSION}`;
const API_CACHE = `pls-api-${CACHE_VERSION}`;

const PRECACHE_URLS = [
  "/offline",
  "/pls-logo.png",
  "/favicon.ico",
  "/manifest.webmanifest",
];

function isStaticAsset(pathname) {
  return (
    pathname.startsWith("/_next/static/") ||
    pathname.startsWith("/pls-logo") ||
    pathname.endsWith(".woff2") ||
    pathname.endsWith(".png") ||
    pathname.endsWith(".svg") ||
    pathname === "/favicon.ico"
  );
}

function isCacheableApiGet(pathname) {
  if (!pathname.startsWith("/api/backend/")) return false;
  if (pathname.startsWith("/api/backend/setup")) return false;
  return true;
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) =>
        Promise.allSettled(
          PRECACHE_URLS.map((url) =>
            cache.add(new Request(url, { cache: "reload" }))
          )
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  const expected = new Set([STATIC_CACHE, PAGES_CACHE, API_CACHE]);
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => !expected.has(k))
            .map((k) => caches.delete(k))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname.startsWith("/api/auth/")) return;

  if (isStaticAsset(url.pathname)) {
    event.respondWith(
      caches.open(STATIC_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        const networkFetch = fetch(request)
          .then((res) => {
            if (res && res.ok) {
              cache.put(request, res.clone());
            }
            return res;
          })
          .catch(() => null);
        return cached || (await networkFetch) || new Response("", { status: 504 });
      })
    );
    return;
  }

  if (isCacheableApiGet(url.pathname)) {
    event.respondWith(
      caches.open(API_CACHE).then(async (cache) => {
        try {
          const res = await fetch(request);
          if (res && res.ok) {
            cache.put(request, res.clone());
          }
          return res;
        } catch {
          const cached = await cache.match(request);
          if (cached) return cached;
          return new Response(
            JSON.stringify({ error: "You are offline and no cached data is available for this view." }),
            { status: 503, headers: { "Content-Type": "application/json" } }
          );
        }
      })
    );
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(
      caches.open(PAGES_CACHE).then(async (cache) => {
        try {
          const res = await fetch(request);
          if (res && res.ok) {
            cache.put(request, res.clone());
          }
          return res;
        } catch {
          const cached = await cache.match(request);
          if (cached) return cached;
          const offlineFallback = await caches.match("/offline");
          return offlineFallback || new Response("Offline", { status: 503 });
        }
      })
    );
  }
});
