import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { buildPrecacheList, SW_CACHE_PREFIX } from '../src/utils/swPolicy.ts';

export interface GeneratedSwResult {
  swPath: string;
  cacheName: string;
  cacheVersion: string;
  precacheUrls: string[];
}

function collectFilesRecursive(dir: string, rootDir: string): string[] {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const results: string[] = [];
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFilesRecursive(fullPath, rootDir));
    } else if (entry.isFile()) {
      const rel = path.relative(rootDir, fullPath).replace(/\\/g, '/');
      results.push(rel);
    }
  }
  return results;
}

export function buildServiceWorkerSource(
  cacheName: string,
  cacheVersion: string,
  precacheUrls: string[]
): string {
  const serializedUrls = JSON.stringify(precacheUrls, null, 2);
  const serializedPrefix = JSON.stringify(SW_CACHE_PREFIX);
  const serializedCacheName = JSON.stringify(cacheName);
  const serializedVersion = JSON.stringify(cacheVersion);

  return `/* eslint-disable no-restricted-globals */
// Service Worker nativo gerado exclusivamente para build de produção.
// Nunca registrar em dev/HMR. Nunca apagar IndexedDB.
const CACHE_PREFIX = ${serializedPrefix};
const CACHE_VERSION = ${serializedVersion};
const CACHE_NAME = ${serializedCacheName};
const PRECACHE_URLS = ${serializedUrls};
const PRECACHE_SET = new Set(PRECACHE_URLS);

function isAppHtmlRoute(pathname) {
  return (
    pathname === '/' ||
    pathname === '/index.html' ||
    !/\\.[a-zA-Z0-9]+$/.test(pathname)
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
`;
}

export function generateServiceWorkerFromDist(
  distDir: string
): GeneratedSwResult {
  if (!fs.existsSync(distDir)) {
    throw new Error(`Diretório dist não encontrado: ${distDir}`);
  }

  const allFiles = collectFilesRecursive(distDir, distDir);
  const precacheUrls = buildPrecacheList(allFiles);
  if (!precacheUrls.includes('/index.html')) {
    throw new Error('Build inválido: /index.html ausente para precache.');
  }

  const hasher = crypto.createHash('sha256');
  let totalBytes = 0;
  for (const urlPath of precacheUrls) {
    const filePath = path.join(distDir, urlPath.slice(1));
    const buf = fs.readFileSync(filePath);
    totalBytes += buf.byteLength;
    hasher.update(urlPath);
    hasher.update('\0');
    hasher.update(buf);
    hasher.update('\0');
  }

  const shortHash = hasher.digest('hex').slice(0, 12);
  const cacheVersion = `v1-${shortHash}`;
  const cacheName = `${SW_CACHE_PREFIX}${cacheVersion}`;
  const swSource = buildServiceWorkerSource(
    cacheName,
    cacheVersion,
    precacheUrls
  );
  const swPath = path.join(distDir, 'sw.js');
  fs.writeFileSync(swPath, swSource, 'utf8');
  console.log(
    `[PWA] Service Worker gerado: ${cacheName} (${precacheUrls.length} recursos, ${(totalBytes / (1024 * 1024)).toFixed(2)} MiB).`
  );

  return {
    swPath,
    cacheName,
    cacheVersion,
    precacheUrls,
  };
}
