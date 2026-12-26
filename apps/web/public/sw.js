const CACHE_NAME = "pdfjutsu-offline-v1";
const PRECACHE_URLS = [
  "/",
  "/app",
  "/brand/icon-dark.png",
  "/fonts/LiberationSans-Regular.ttf",
  "/fonts/LiberationSans-Bold.ttf",
  "/fonts/LiberationSerif-Regular.ttf",
  "/fonts/LiberationSerif-Bold.ttf",
  "/fonts/LiberationMono-Regular.ttf",
  "/fonts/NotoNaskhArabic-Regular.ttf",
  "/fonts/NotoNastaliqUrdu-Regular.ttf",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS).catch(() => {}))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // Strictly same-origin only — never cache or proxy external requests
  if (url.origin !== self.location.origin) return;

  const isNavigation = req.mode === "navigate";
  const isCacheableAsset =
    url.pathname.endsWith(".js") ||
    url.pathname.endsWith(".mjs") ||
    url.pathname.endsWith(".css") ||
    url.pathname.endsWith(".wasm") ||
    url.pathname.endsWith(".ttf") ||
    url.pathname.endsWith(".otf") ||
    url.pathname.endsWith(".svg") ||
    url.pathname.endsWith(".png") ||
    url.pathname.endsWith(".pdf") ||
    url.pathname.endsWith(".webmanifest");

  if (!isNavigation && !isCacheableAsset) return;

  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(req);
      if (isCacheableAsset && cached) {
        return cached;
      }
      try {
        const res = await fetch(req);
        if (res && res.ok && res.type === "basic") {
          cache.put(req, res.clone()).catch(() => {});
        }
        return res;
      } catch {
        if (cached) return cached;
        if (isNavigation) {
          return (await cache.match("/app")) || (await cache.match("/")) || Response.error();
        }
        return Response.error();
      }
    }),
  );
});
