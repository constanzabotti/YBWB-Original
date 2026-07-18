// Service worker: cache-first for the app shell/static assets so the app can launch
// instantly offline (airplane mode). API calls are deliberately never touched here —
// data persistence/offline fallback for API responses is handled at the app level
// (see client/src/lib/offline-cache.ts and sync-queue.ts), since API data needs
// smarter merge/sync logic than a plain HTTP cache can provide.
const CACHE_NAME = "fft-static-v3";
const APP_SHELL = ["/", "/manifest.json", "/favicon.png", "/icon-192.png", "/icon-512.png", "/icon-maskable-512.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return; // never cache writes

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return; // API data handled by the app, not the SW

  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(req);
      if (cached) {
        // Cache-first: serve immediately, refresh the cache in the background for next time.
        event.waitUntil(
          fetch(req)
            .then((res) => {
              if (res && res.ok) cache.put(req, res.clone());
            })
            .catch(() => {})
        );
        return cached;
      }
      try {
        const res = await fetch(req);
        if (res && res.ok) cache.put(req, res.clone());
        return res;
      } catch (err) {
        // Offline and nothing cached for this exact URL — for page navigations, fall
        // back to the cached app shell rather than showing the browser's dead offline page.
        if (req.mode === "navigate") {
          const shell = await cache.match("/");
          if (shell) return shell;
        }
        throw err;
      }
    })
  );
});
