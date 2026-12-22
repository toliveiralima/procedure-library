// Tests import this function with isolated browser APIs. The build embeds its body
// in a classic worker so it stays self-contained and works offline.
export function registerWorker(
  { self, caches, fetch, Request },
  { CACHE_PREFIX, CACHE_VERSION, CACHE_NAME, PRECACHE_URLS }
) {
  // BEGIN WORKER
  const PRECACHE_SET = new Set(PRECACHE_URLS);

  function isAppHtmlRoute(pathname) {
    return (
      pathname === '/' ||
      pathname === '/index.html' ||
      !/\.[a-zA-Z0-9]+$/.test(pathname)
    );
  }

  self.addEventListener('install', (event) => {
    event.waitUntil(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        try {
          for (const url of PRECACHE_URLS) {
            const request = new Request(url, {
              cache: 'reload',
              credentials: 'same-origin',
            });
            const response = await fetch(request);
            if (!response || !response.ok || response.type !== 'basic') {
              throw new Error('Falha no precache do recurso: ' + url);
            }
            await cache.put(url, response);
          }
        } catch (err) {
          await caches.delete(CACHE_NAME).catch(() => {});
          throw err;
        }
      })()
    );
  });

  self.addEventListener('activate', (event) => {
    event.waitUntil(
      (async () => {
        const keys = await caches.keys();
        await Promise.all(
          keys
            .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        );
        await self.clients.claim();
      })()
    );
  });

  self.addEventListener('message', (event) => {
    const data = event.data;
    if (!data || typeof data.type !== 'string') return;

    if (data.type === 'SKIP_WAITING') {
      self.skipWaiting();
      return;
    }

    if (data.type === 'VERIFY_PRECACHE') {
      const replyPort = event.ports && event.ports[0];
      event.waitUntil(
        (async () => {
          try {
            const hasCache = await caches.has(CACHE_NAME);
            if (!hasCache) {
              const payload = {
                type: 'VERIFY_PRECACHE_RESULT',
                ok: false,
                cacheName: CACHE_NAME,
                version: CACHE_VERSION,
                cached: 0,
                total: PRECACHE_URLS.length,
              };
              if (replyPort) replyPort.postMessage(payload);
              return;
            }
            const cache = await caches.open(CACHE_NAME);
            const checks = await Promise.all(
              PRECACHE_URLS.map((url) => cache.match(url))
            );
            const cached = checks.filter((res) =>
              Boolean(res && res.ok && res.type === 'basic')
            ).length;
            const payload = {
              type: 'VERIFY_PRECACHE_RESULT',
              ok: PRECACHE_URLS.length > 0 && cached === PRECACHE_URLS.length,
              cacheName: CACHE_NAME,
              version: CACHE_VERSION,
              cached,
              total: PRECACHE_URLS.length,
            };
            if (replyPort) replyPort.postMessage(payload);
          } catch {
            if (replyPort) {
              replyPort.postMessage({
                type: 'VERIFY_PRECACHE_RESULT',
                ok: false,
                cacheName: CACHE_NAME,
                version: CACHE_VERSION,
                cached: 0,
                total: PRECACHE_URLS.length,
              });
            }
          }
        })()
      );
    }
  });

  async function matchPrecacheEntry(pathname) {
    const exists = await caches.has(CACHE_NAME);
    if (!exists) return undefined;
    const cache = await caches.open(CACHE_NAME);
    const res = await cache.match(pathname);
    if (!res || !res.ok || res.type !== 'basic') return undefined;
    return res;
  }

  self.addEventListener('fetch', (event) => {
    const request = event.request;
    if (request.method !== 'GET') return;

    let url;
    try {
      url = new URL(request.url);
    } catch {
      return;
    }

    // Nunca interceptar ou cachear origens externas (ex.: Google Fonts, links externos)
    if (url.origin !== self.location.origin) return;

    const pathname = url.pathname;
    if (
      pathname === '/sw.js' ||
      pathname === '/api' ||
      pathname.startsWith('/api/') ||
      pathname === '/auth' ||
      pathname.startsWith('/auth/') ||
      pathname === '/oauth' ||
      pathname.startsWith('/oauth/') ||
      pathname === '/graphql'
    ) {
      return;
    }

    if (PRECACHE_SET.has(pathname)) {
      event.respondWith(
        matchPrecacheEntry(pathname).then((cached) => cached || fetch(request))
      );
      return;
    }

    if (
      request.mode === 'navigate' &&
      !pathname.startsWith('/assets/') &&
      isAppHtmlRoute(pathname) &&
      PRECACHE_SET.has('/index.html')
    ) {
      event.respondWith(
        matchPrecacheEntry('/index.html').then((cached) => cached || fetch(request))
      );
    }
  });
  // END WORKER
}
