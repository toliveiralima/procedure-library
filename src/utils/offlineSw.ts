export interface OfflineStatusSnapshot {
  supported: boolean;
  isProduction: boolean;
  controlling: boolean;
  offlineReady: boolean;
  cachedCount: number;
  totalCount: number;
  cacheVersion: string | null;
  updateWaiting: boolean;
}

interface VerifyPrecacheReply {
  type?: string;
  ok?: boolean;
  cached?: number;
  total?: number;
  version?: string;
}

export interface OfflineSwController {
  applyWaitingUpdate: (hasUnsavedDrafts: boolean) => boolean;
  reverifyPrecache: () => Promise<void>;
  dispose: () => void;
}

const INITIAL_STATUS: OfflineStatusSnapshot = {
  supported: false,
  isProduction: false,
  controlling: false,
  offlineReady: false,
  cachedCount: 0,
  totalCount: 0,
  cacheVersion: null,
  updateWaiting: false,
};

async function verifyControllerPrecache(
  controller: ServiceWorker
): Promise<VerifyPrecacheReply | null> {
  return new Promise((resolve) => {
    let settled = false;
    let port: MessagePort | undefined;
    const finish = (reply: VerifyPrecacheReply | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      port?.close();
      resolve(reply);
    };
    const timer = window.setTimeout(() => finish(null), 2500);
    try {
      const channel = new MessageChannel();
      port = channel.port1;
      port.onmessage = (event: MessageEvent<VerifyPrecacheReply>) => finish(event.data ?? null);
      port.onmessageerror = () => finish(null);
      controller.postMessage({ type: 'VERIFY_PRECACHE' }, [channel.port2]);
    } catch {
      finish(null);
    }
  });
}

export function initProductionServiceWorker(
  onStatusChange: (status: OfflineStatusSnapshot) => void,
  canAutoReload: () => boolean
): OfflineSwController {
  const isProduction = Boolean(import.meta.env?.PROD);
  const supported =
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    'serviceWorker' in navigator;

  if (!isProduction || !supported) {
    onStatusChange({
      ...INITIAL_STATUS,
      supported,
      isProduction,
    });
    return {
      applyWaitingUpdate: () => false,
      reverifyPrecache: async () => {},
      dispose: () => {},
    };
  }

  let disposed = false;
  let waitingWorker: ServiceWorker | null = null;
  let userApprovedReload = false;
  let registrationRef: ServiceWorkerRegistration | null = null;

  let currentStatus: OfflineStatusSnapshot = {
    ...INITIAL_STATUS,
    supported: true,
    isProduction: true,
    controlling: Boolean(navigator.serviceWorker.controller),
  };

  const emit = (patch: Partial<OfflineStatusSnapshot>) => {
    if (disposed) return;
    currentStatus = { ...currentStatus, ...patch };
    onStatusChange(currentStatus);
  };

  // Uma resposta atrasada não pode substituir o resultado de uma verificação mais recente.
  let verificationId = 0;
  const checkPrecache = async () => {
    if (disposed) return;
    const id = ++verificationId;
    const controller = navigator.serviceWorker.controller;
    if (!controller) {
      emit({
        controlling: false,
        offlineReady: false,
        cachedCount: 0,
        totalCount: 0,
        cacheVersion: null,
      });
      return;
    }

    const reply = await verifyControllerPrecache(controller);
    if (disposed || id !== verificationId || controller !== navigator.serviceWorker.controller) return;

    const total = typeof reply?.total === 'number' ? reply.total : 0;
    const cached = typeof reply?.cached === 'number' ? reply.cached : 0;
    const ok = Boolean(reply?.ok) && total > 0 && cached === total;

    emit({
      controlling: true,
      offlineReady: ok,
      cachedCount: cached,
      totalCount: total,
      cacheVersion: typeof reply?.version === 'string' ? reply.version : null,
    });
  };

  const markWaiting = (worker: ServiceWorker | null) => {
    waitingWorker = worker;
    emit({ updateWaiting: Boolean(worker) });
  };

  const handleControllerChange = () => {
    if (disposed) return;
    const approved = userApprovedReload;
    userApprovedReload = false;
    waitingWorker = null;
    emit({ updateWaiting: false, offlineReady: false, cachedCount: 0, totalCount: 0, cacheVersion: null });
    if (approved && canAutoReload()) {
      window.location.reload();
      return;
    }
    void checkPrecache();
  };

  const watchInstallingWorker = (installing: ServiceWorker) => {
    installing.addEventListener('statechange', () => {
      if (disposed) return;
      if (installing.state === 'installed') {
        if (navigator.serviceWorker.controller) {
          markWaiting(installing);
        } else {
          void checkPrecache();
        }
      }
    });
  };

  navigator.serviceWorker.addEventListener(
    'controllerchange',
    handleControllerChange
  );

  const attachRegistration = async () => {
    try {
      const reg = await navigator.serviceWorker.register('/sw.js', {
        scope: '/',
        updateViaCache: 'none',
      });
      if (disposed) return;
      registrationRef = reg;

      if (reg.waiting && navigator.serviceWorker.controller) {
        markWaiting(reg.waiting);
      }

      if (reg.installing) {
        watchInstallingWorker(reg.installing);
      }

      reg.addEventListener('updatefound', () => {
        if (reg.installing) {
          watchInstallingWorker(reg.installing);
        }
      });

      if (navigator.serviceWorker.controller) {
        await checkPrecache();
      } else {
        emit({ controlling: false, offlineReady: false });
      }
    } catch {
      emit({
        controlling: false,
        offlineReady: false,
      });
    }
  };

  void attachRegistration();

  return {
    applyWaitingUpdate: (hasUnsavedDrafts: boolean) => {
      if (hasUnsavedDrafts || !canAutoReload()) {
        return false;
      }
      const target = waitingWorker ?? registrationRef?.waiting ?? null;
      if (!target) return false;
      userApprovedReload = true;
      target.postMessage({ type: 'SKIP_WAITING' });
      return true;
    },
    reverifyPrecache: checkPrecache,
    dispose: () => {
      disposed = true;
      navigator.serviceWorker.removeEventListener(
        'controllerchange',
        handleControllerChange
      );
    },
  };
}
