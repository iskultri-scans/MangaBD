const CACHE_NAME = 'mangabd-v5';
const MEDIA_CACHE_NAME = 'mangabd-media-v5';
const MAX_MEDIA_CACHE_ENTRIES = 150;
const STATIC_ASSETS = [
  '/manifest.json',
  '/brand/mangabd-mark.png',
  '/icons/favicon-32x32.png',
  '/icons/apple-touch-icon.png',
  '/icons/icon-192x192.png',
  '/icons/icon-512x512.png',
  '/no-cover.png',
];

const MEDIA_EXT_REGEX = /\.(png|jpg|jpeg|webp|avif|svg|gif|ico|woff2?)$/i;

async function trimCache(cacheName, maxEntries) {
  try {
    const cache = await caches.open(cacheName);
    const keys = await cache.keys();
    if (keys.length > maxEntries) {
      const overflow = keys.length - maxEntries;
      await Promise.all(keys.slice(0, overflow).map((key) => cache.delete(key)));
    }
  } catch {
    // Ignore storage eviction errors
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS).catch(() => {});
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => name !== CACHE_NAME && name !== MEDIA_CACHE_NAME)
          .map((name) => caches.delete(name))
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  const isTelegramImageProxy = url.pathname.startsWith('/api/image/');

  // Never intercept Next.js internal chunks, HMR, or non-image API routes
  if (
    url.pathname.startsWith('/_next/') ||
    (url.pathname.startsWith('/api/') && !isTelegramImageProxy)
  ) {
    return;
  }

  // Always network-first for HTML documents and scripts/styles
  if (request.mode === 'navigate' || /\.(js|css)$/i.test(url.pathname)) {
    event.respondWith(
      fetch(request).catch(() => caches.match(request))
    );
    return;
  }

  // Cache static media/icons/fonts (.webp/.avif included) and /api/image/ with bounded eviction
  if (isTelegramImageProxy || MEDIA_EXT_REGEX.test(url.pathname)) {
    const isExplicitRetry = isTelegramImageProxy && url.searchParams.has('retry');

    event.respondWith(
      (isExplicitRetry ? Promise.resolve(undefined) : caches.match(request)).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          const contentType = response.headers.get('content-type') || '';
          const shouldCache =
            response.ok &&
            response.status === 200 &&
            (!isTelegramImageProxy || contentType.startsWith('image/'));

          if (shouldCache) {
            const cloned = response.clone();
            event.waitUntil(
              caches
                .open(MEDIA_CACHE_NAME)
                .then((cache) => cache.put(request, cloned))
                .then(() => trimCache(MEDIA_CACHE_NAME, MAX_MEDIA_CACHE_ENTRIES))
                .catch(() => {})
            );
          }
          return response;
        });
      })
    );
  }
});
