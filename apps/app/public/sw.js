/**
 * RestAssured service worker — Session 2.
 * Strategy:
 *   Cache-first: Next.js static chunks (/_next/static/*)
 *   Network-first with offline fallback: everything else
 *
 * Session 3+ adds:
 *   - Background sync for vault updates queued while offline
 *   - Push notification handling (Active Heartbeat reminders)
 */

const CACHE_VERSION = "v1";
const STATIC_CACHE  = `restassured-static-${CACHE_VERSION}`;
const DYNAMIC_CACHE = `restassured-dynamic-${CACHE_VERSION}`;

const STATIC_PATTERNS = [/^\/_next\/static\//];
const SKIP_PATTERNS   = [/^\/api\//];   // always network-first, no cache fallback

// ---- Install -----------------------------------------------------------
self.addEventListener("install", (event) => {
  // Pre-cache the offline shell so the app loads immediately on re-visit.
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) =>
      cache.addAll(["/", "/manifest.webmanifest"])
    )
  );
  self.skipWaiting();
});

// ---- Activate ----------------------------------------------------------
self.addEventListener("activate", (event) => {
  // Purge caches from previous versions.
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== STATIC_CACHE && k !== DYNAMIC_CACHE)
          .map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

// ---- Fetch -------------------------------------------------------------
self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Only intercept same-origin requests.
  if (url.origin !== self.location.origin) return;

  // Never cache API routes.
  if (SKIP_PATTERNS.some((p) => p.test(url.pathname))) return;

  // Cache-first for Next.js static chunks.
  if (STATIC_PATTERNS.some((p) => p.test(url.pathname))) {
    event.respondWith(
      caches.match(request).then(
        (cached) => cached ?? fetchAndCache(request, STATIC_CACHE)
      )
    );
    return;
  }

  // Network-first with offline fallback for HTML / dynamic routes.
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok) {
          const clone = response.clone();
          caches.open(DYNAMIC_CACHE).then((c) => c.put(request, clone));
        }
        return response;
      })
      .catch(() => caches.match(request).then((cached) => cached ?? caches.match("/")))
  );
});

// ---- Helpers -----------------------------------------------------------
async function fetchAndCache(request, cacheName) {
  const response = await fetch(request);
  if (response.ok) {
    const cache = await caches.open(cacheName);
    cache.put(request, response.clone());
  }
  return response;
}
