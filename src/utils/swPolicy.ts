export const SW_CACHE_PREFIX = 'procedure-library-precache-';

export interface ManifestIconEntry {
  src: string;
  sizes?: string;
  type?: string;
  purpose?: string;
}

export interface WebAppManifestShape {
  id?: string;
  name?: string;
  short_name?: string;
  description?: string;
  lang?: string;
  start_url?: string;
  scope?: string;
  display?: string;
  theme_color?: string;
  background_color?: string;
  icons?: ManifestIconEntry[];
}

export interface ManifestValidationResult {
  ok: boolean;
  errors: string[];
  hasInstallableIcons: boolean;
}

export type FetchStrategy = 'precache' | 'navigation-fallback' | 'bypass';

export interface FetchDecision {
  handle: boolean;
  strategy: FetchStrategy;
  cacheKey?: string;
}

export function validateWebAppManifest(
  manifest: unknown
): ManifestValidationResult {
  const errors: string[] = [];
  if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) {
    return {
      ok: false,
      errors: ['Manifest deve ser um objeto JSON válido.'],
      hasInstallableIcons: false,
    };
  }

  const m = manifest as WebAppManifestShape;
  if (typeof m.name !== 'string' || !m.name.trim()) {
    errors.push('Campo obrigatório ausente: name.');
  }
  if (typeof m.short_name !== 'string' || !m.short_name.trim()) {
    errors.push('Campo obrigatório ausente: short_name.');
  } else if (m.short_name.trim().length > 12) {
    errors.push('short_name deve ter no máximo 12 caracteres.');
  }
  if (typeof m.start_url !== 'string' || !m.start_url.startsWith('/')) {
    errors.push('start_url deve iniciar com "/".');
  }
  if (typeof m.scope !== 'string' || !m.scope.startsWith('/')) {
    errors.push('scope deve iniciar com "/".');
  }
  if (
    m.display !== 'standalone' &&
    m.display !== 'minimal-ui' &&
    m.display !== 'browser'
  ) {
    errors.push('display inválido no manifest.');
  }
  if (typeof m.theme_color !== 'string' || !m.theme_color.trim()) {
    errors.push('theme_color ausente.');
  }
  if (typeof m.background_color !== 'string' || !m.background_color.trim()) {
    errors.push('background_color ausente.');
  }

  if (!Array.isArray(m.icons)) {
    errors.push('icons deve ser um array (vazio se não houver ícone oficial).');
  } else {
    for (const icon of m.icons) {
      if (!icon || typeof icon !== 'object' || typeof icon.src !== 'string' || !icon.src.trim()) {
        errors.push('Entrada de ícone inválida no manifest.');
      }
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    hasInstallableIcons: Array.isArray(m.icons) && m.icons.length > 0,
  };
}

export function buildPrecacheList(relativePaths: string[]): string[] {
  const normalized = new Set<string>();
  for (const rawPath of relativePaths) {
    const clean = rawPath.replace(/\\/g, '/').replace(/^\/+/, '');
    if (!clean) continue;
    if (
      clean === 'sw.js' ||
      clean.endsWith('.map') ||
      clean.startsWith('assets/aistudio/') ||
      clean.startsWith('branding/')
    ) {
      continue;
    }
    normalized.add(`/${clean}`);
  }
  return Array.from(normalized).sort((a, b) => a.localeCompare(b, 'en'));
}

export function shouldHandleFetch(
  urlStr: string,
  selfOrigin: string,
  method: string,
  mode: string,
  precacheSet: ReadonlySet<string>
): FetchDecision {
  if (method.toUpperCase() !== 'GET') {
    return { handle: false, strategy: 'bypass' };
  }

  let parsed: URL;
  try {
    parsed = new URL(urlStr, selfOrigin);
  } catch {
    return { handle: false, strategy: 'bypass' };
  }

  if (parsed.origin !== selfOrigin) {
    return { handle: false, strategy: 'bypass' };
  }

  const pathname = parsed.pathname;

  if (
    pathname === '/sw.js' ||
    pathname.startsWith('/api/') ||
    pathname === '/api' ||
    pathname.startsWith('/auth/') ||
    pathname === '/auth' ||
    pathname.startsWith('/oauth/') ||
    pathname === '/oauth' ||
    pathname === '/graphql'
  ) {
    return { handle: false, strategy: 'bypass' };
  }

  if (precacheSet.has(pathname)) {
    return {
      handle: true,
      strategy: 'precache',
      cacheKey: pathname,
    };
  }

  const isHtmlRoute =
    pathname === '/' ||
    pathname === '/index.html' ||
    !/\.[a-zA-Z0-9]+$/.test(pathname);

  if (
    mode === 'navigate' &&
    !pathname.startsWith('/assets/') &&
    isHtmlRoute &&
    precacheSet.has('/index.html')
  ) {
    return {
      handle: true,
      strategy: 'navigation-fallback',
      cacheKey: '/index.html',
    };
  }

  return { handle: false, strategy: 'bypass' };
}

export function getObsoleteCacheNames(
  keys: string[],
  currentCacheName: string
): string[] {
  return keys.filter(
    (key) => key.startsWith(SW_CACHE_PREFIX) && key !== currentCacheName
  );
}
