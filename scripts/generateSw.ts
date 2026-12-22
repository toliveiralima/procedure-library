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

// Only the shared runtime belongs in the classic worker. Fail the build if
// the delimiters change instead of shipping an empty worker.
function workerBody(): string {
  const source = fs.readFileSync(new URL('./swRuntime.mjs', import.meta.url), 'utf8').replaceAll('\r\n', '\n');
  const start = '  // BEGIN WORKER\n';
  const end = '  // END WORKER\n';
  const parts = source.split(start);
  const sections = parts[1]?.split(end);
  if (parts.length !== 2 || sections?.length !== 2 || !sections[0].trim()) {
    throw new Error('Invalid service worker runtime boundaries');
  }
  return sections[0].replace(/^  /gm, '');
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
${workerBody()}`;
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
