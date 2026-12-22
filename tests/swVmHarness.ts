import vm from 'node:vm';
import { buildServiceWorkerSource, type GeneratedSwResult } from '../scripts/generateSw.ts';

export interface FakeResponseInit {
  status?: number;
  type?: string;
  body?: string;
  headers?: Record<string, string>;
}

export class FakeResponse {
  readonly status: number;
  readonly ok: boolean;
  readonly type: string;
  readonly body: string;
  readonly headers: Map<string, string>;

  constructor(body = '', init: FakeResponseInit = {}) {
    this.status = init.status ?? 200;
    this.ok = this.status >= 200 && this.status < 300;
    this.type = init.type ?? 'basic';
    this.body = body;
    this.headers = new Map(Object.entries(init.headers ?? {}));
  }

  clone(): FakeResponse {
    return new FakeResponse(this.body, {
      status: this.status,
      type: this.type,
      headers: Object.fromEntries(this.headers.entries()),
    });
  }

  async text(): Promise<string> {
    return this.body;
  }
}

export class FakeRequest {
  readonly url: string;
  readonly method: string;
  readonly mode: string;
  readonly cache: string;
  readonly credentials: string;

  constructor(
    input: string | FakeRequest,
    init: {
      method?: string;
      mode?: string;
      cache?: string;
      credentials?: string;
    } = {}
  ) {
    if (typeof input === 'string') {
      this.url = input;
      this.method = (init.method ?? 'GET').toUpperCase();
      this.mode = init.mode ?? 'cors';
      this.cache = init.cache ?? 'default';
      this.credentials = init.credentials ?? 'same-origin';
    } else {
      this.url = input.url;
      this.method = (init.method ?? input.method).toUpperCase();
      this.mode = init.mode ?? input.mode;
      this.cache = init.cache ?? input.cache;
      this.credentials = init.credentials ?? input.credentials;
    }
  }
}

export class FakeCache {
  private readonly store: Map<string, FakeResponse>;
  private readonly origin: string;
  private readonly onPut?: (cacheName: string, key: string) => void;
  private readonly name: string;

  constructor(
    name: string,
    origin: string,
    store?: Map<string, FakeResponse>,
    onPut?: (cacheName: string, key: string) => void
  ) {
    this.name = name;
    this.origin = origin;
    this.store = store ?? new Map();
    this.onPut = onPut;
  }

  private normalizeKey(req: string | FakeRequest): string {
    const raw = typeof req === 'string' ? req : req.url;
    return new URL(raw, this.origin).href;
  }

  async put(req: string | FakeRequest, res: FakeResponse): Promise<void> {
    const key = this.normalizeKey(req);
    this.store.set(key, res.clone());
    this.onPut?.(this.name, key);
  }

  async match(req: string | FakeRequest): Promise<FakeResponse | undefined> {
    const key = this.normalizeKey(req);
    const found = this.store.get(key);
    return found ? found.clone() : undefined;
  }

  async delete(req: string | FakeRequest): Promise<boolean> {
    const key = this.normalizeKey(req);
    return this.store.delete(key);
  }

  async keys(): Promise<string[]> {
    return Array.from(this.store.keys());
  }
}

export class FakeCacheStorage {
  private readonly caches = new Map<string, Map<string, FakeResponse>>();
  private readonly origin: string;
  readonly putLog: Array<{ cacheName: string; key: string }> = [];

  constructor(origin: string) {
    this.origin = origin;
  }

  async open(cacheName: string): Promise<FakeCache> {
    let store = this.caches.get(cacheName);
    if (!store) {
      store = new Map();
      this.caches.set(cacheName, store);
    }
    return new FakeCache(cacheName, this.origin, store, (name, key) => {
      this.putLog.push({ cacheName: name, key });
    });
  }

  async has(cacheName: string): Promise<boolean> {
    return this.caches.has(cacheName);
  }

  async delete(cacheName: string): Promise<boolean> {
    return this.caches.delete(cacheName);
  }

  async keys(): Promise<string[]> {
    return Array.from(this.caches.keys());
  }

  clearPutLog(): void {
    this.putLog.length = 0;
  }
}

export interface FetchCallRecord {
  url: string;
  method: string;
  cache: string;
  credentials: string;
}

export interface SwVmHarness {
  caches: FakeCacheStorage;
  fetchCalls: FetchCallRecord[];
  getSkipWaitingCount: () => number;
  getClaimCount: () => number;
  dispatchInstall: () => Promise<void>;
  dispatchActivate: () => Promise<void>;
  dispatchMessage: (data: unknown) => Promise<unknown>;
  dispatchFetch: (
    url: string,
    init?: { method?: string; mode?: string }
  ) => Promise<{ handled: boolean; response?: FakeResponse }>;
}

export function createSwVmHarness(
  worker: Pick<GeneratedSwResult, 'cacheName' | 'cacheVersion' | 'precacheUrls'>,
  options: {
    origin?: string;
    initialCaches?: FakeCacheStorage;
    fetchHandler: (req: FakeRequest) => Promise<FakeResponse> | FakeResponse;
  }
): SwVmHarness {
  const origin = options.origin ?? 'https://app.procedure.local';
  const caches = options.initialCaches ?? new FakeCacheStorage(origin);
  const fetchCalls: FetchCallRecord[] = [];
  const listeners = new Map<string, Array<(event: unknown) => void>>();
  let skipWaitingCount = 0;
  let claimCount = 0;

  const fakeFetch = async (
    input: string | FakeRequest,
    init?: { method?: string; mode?: string; cache?: string; credentials?: string }
  ): Promise<FakeResponse> => {
    const req = input instanceof FakeRequest ? input : new FakeRequest(input, init);
    const resolvedUrl = new URL(req.url, origin).href;
    fetchCalls.push({
      url: resolvedUrl,
      method: req.method,
      cache: req.cache,
      credentials: req.credentials,
    });
    const normalizedReq = new FakeRequest(resolvedUrl, {
      method: req.method,
      mode: req.mode,
      cache: req.cache,
      credentials: req.credentials,
    });
    return options.fetchHandler(normalizedReq);
  };

  const selfObj = {
    location: new URL(`${origin}/sw.js`),
    addEventListener(type: string, cb: (event: unknown) => void) {
      const list = listeners.get(type) ?? [];
      list.push(cb);
      listeners.set(type, list);
    },
    skipWaiting() {
      skipWaitingCount += 1;
    },
    clients: {
      async claim() {
        claimCount += 1;
      },
    },
  };

  // Test only: load the locally generated worker, never user-provided source.
  const context = vm.createContext({
    self: selfObj,
    caches,
    fetch: fakeFetch,
    Request: FakeRequest,
    Response: FakeResponse,
    URL,
    Set,
    Promise,
    Error,
    console,
  }, { codeGeneration: { strings: false, wasm: false } });

  // Accept configuration only. The tests compare the artifact separately.
  const { cacheName, cacheVersion, precacheUrls } = worker;
  vm.runInContext(buildServiceWorkerSource(cacheName, cacheVersion, precacheUrls), context, {
    filename: 'sw.js',
    timeout: 2000,
  });

  const invokeLifecycle = async (type: 'install' | 'activate') => {
    const pending: Array<Promise<unknown>> = [];
    const evt = {
      waitUntil(p: Promise<unknown>) {
        pending.push(Promise.resolve(p));
      },
    };
    for (const listener of listeners.get(type) ?? []) {
      listener(evt);
    }
    await Promise.all(pending);
  };

  const dispatchMessage = async (data: unknown): Promise<unknown> => {
    const pending: Array<Promise<unknown>> = [];
    let reply: unknown = undefined;
    const port = {
      postMessage(payload: unknown) {
        reply = payload;
      },
    };
    const evt = {
      data,
      ports: [port],
      waitUntil(p: Promise<unknown>) {
        pending.push(Promise.resolve(p));
      },
    };
    for (const listener of listeners.get('message') ?? []) {
      listener(evt);
    }
    await Promise.all(pending);
    return reply;
  };

  const dispatchFetch = async (
    rawUrl: string,
    init: { method?: string; mode?: string } = {}
  ): Promise<{ handled: boolean; response?: FakeResponse }> => {
    const resolvedUrl = new URL(rawUrl, origin).href;
    const req = new FakeRequest(resolvedUrl, init);
    let responded: Promise<FakeResponse> | null = null;
    const evt = {
      request: req,
      respondWith(p: Promise<FakeResponse> | FakeResponse) {
        responded = Promise.resolve(p);
      },
    };
    for (const listener of listeners.get('fetch') ?? []) {
      listener(evt);
    }
    if (!responded) {
      return { handled: false };
    }
    const response = await responded;
    return { handled: true, response };
  };

  return {
    caches,
    fetchCalls,
    getSkipWaitingCount: () => skipWaitingCount,
    getClaimCount: () => claimCount,
    dispatchInstall: () => invokeLifecycle('install'),
    dispatchActivate: () => invokeLifecycle('activate'),
    dispatchMessage,
    dispatchFetch,
  };
}
