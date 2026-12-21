import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { DEFAULT_PREFERENCES } from '../data/seedData.ts';
import {
  type AtomicMergeResult,
  type DbChangeMessage,
  type DocumentDeleteOptions,
  type DocumentWriteOptions,
  deleteDocument as dbDeleteDocument,
  getAllDocuments,
  getAllTemplates,
  getDatasetGeneration,
  getPreferences,
  mergeBackupAtomic,
  patchPreferences as dbPatchPreferences,
  replaceAllData,
  resetDemoData as dbResetDemoData,
  saveDocument as dbSaveDocument,
  savePreferences as dbSavePreferences,
  subscribeDbChanges,
} from '../db/indexedDb.ts';
import type {
  AppPreferences,
  DocCategory,
  DocStatus,
  LibraryBackupPayload,
  ProcedureDocument,
  ProcedureTemplate,
  SavedLibraryFilter,
  ThemeMode,
} from '../types/procedure.ts';
import {
  initProductionServiceWorker,
  type OfflineStatusSnapshot,
  type OfflineSwController,
} from '../utils/offlineSw.ts';

export interface ToastMessage {
  id: string;
  text: string;
  variant: 'success' | 'warning' | 'error' | 'info';
}

interface BeforeInstallPromptEventLike extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: string }>;
}

interface LibraryContextValue {
  documents: ProcedureDocument[];
  templates: ProcedureTemplate[];
  preferences: AppPreferences;
  datasetGeneration: number;
  loading: boolean;
  error: string | null;
  isOnline: boolean;
  offlineReady: boolean;
  offlineStatus: OfflineStatusSnapshot;
  swUpdateAvailable: boolean;
  hasUnsavedDrafts: boolean;
  setHasUnsavedDrafts: (dirty: boolean) => void;
  applySwUpdate: () => void;
  dismissSwUpdate: () => void;
  reverifyPrecache: () => Promise<void>;
  canInstallPwa: boolean;
  isStandalone: boolean;
  isIOS: boolean;
  installPwa: () => Promise<boolean>;
  themeMode: ThemeMode;
  theme: 'light' | 'dark';
  setThemeMode: (mode: ThemeMode) => void;
  globalSearch: string;
  setGlobalSearch: (q: string) => void;
  libraryCategory: 'all' | DocCategory;
  setLibraryCategory: (cat: 'all' | DocCategory) => void;
  libraryStatus: 'all' | DocStatus;
  setLibraryStatus: (status: 'all' | DocStatus) => void;
  libraryViewMode: 'table' | 'board';
  setLibraryViewMode: (mode: 'table' | 'board') => void;
  libraryOnlyFavorites: boolean;
  setLibraryOnlyFavorites: (val: boolean) => void;
  libraryOrigin: 'all' | 'real' | 'demo';
  setLibraryOrigin: (val: 'all' | 'real' | 'demo') => void;
  librarySortBy: 'updated-desc' | 'code-asc' | 'title-asc';
  setLibrarySortBy: (val: 'updated-desc' | 'code-asc' | 'title-asc') => void;
  libraryScrollYRef: React.MutableRefObject<number>;
  resetLibraryFilters: () => void;
  saveLibraryFilter: (filter: Omit<SavedLibraryFilter, 'id'>) => Promise<SavedLibraryFilter>;
  renameLibraryFilter: (id: string, name: string) => Promise<void>;
  deleteLibraryFilter: (id: string) => Promise<void>;
  pendingReviewCount: number;
  refreshAll: () => Promise<void>;
  saveDoc: (
    doc: ProcedureDocument,
    options?: DocumentWriteOptions
  ) => Promise<ProcedureDocument>;
  deleteDoc: (id: string, options?: DocumentDeleteOptions) => Promise<void>;
  updatePreferences: (prefs: AppPreferences) => Promise<void>;
  toggleFavorite: (refKey: string) => Promise<void>;
  recordRecent: (refKey: string) => void;
  restoreFromBackup: (payload: LibraryBackupPayload) => Promise<void>;
  mergeBackup: (
    payload: LibraryBackupPayload,
    duplicateConflicts?: boolean,
    localPreferenceOverrides?: Partial<Omit<AppPreferences, 'id' | 'updatedAt'>>
  ) => Promise<AtomicMergeResult>;
  resetDemo: () => Promise<void>;
  toggleTheme: () => void;
  showToast: (text: string, variant?: ToastMessage['variant']) => void;
  toast: ToastMessage | null;
  dismissToast: () => void;
  lastDbChange: DbChangeMessage | null;
}

const LibraryContext = createContext<LibraryContextValue | null>(null);

const THEME_STORAGE_KEY = 'procedure_library_theme';
const MAX_RECENTS = 20;

function getInitialThemeMode(): ThemeMode {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === 'dark' || stored === 'light' || stored === 'system') {
      return stored;
    }
  } catch {
    // ignore storage errors
  }
  return 'system';
}

function getSystemPrefersDark(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function LibraryProvider({ children }: { children: React.ReactNode }) {
  const [documents, setDocuments] = useState<ProcedureDocument[]>([]);
  const [templates, setTemplates] = useState<ProcedureTemplate[]>([]);
  const [preferences, setPreferences] =
    useState<AppPreferences>(DEFAULT_PREFERENCES);
  const [datasetGeneration, setDatasetGeneration] = useState<number>(1);
  const datasetGenerationRef = useRef<number>(1);
  datasetGenerationRef.current = datasetGeneration;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [offlineStatus, setOfflineStatus] = useState<OfflineStatusSnapshot>({
    supported: false,
    isProduction: false,
    controlling: false,
    offlineReady: false,
    cachedCount: 0,
    totalCount: 0,
    cacheVersion: null,
    updateWaiting: false,
  });
  const [hasUnsavedDrafts, setHasUnsavedDrafts] = useState(false);
  const hasUnsavedDraftsRef = useRef(false);
  hasUnsavedDraftsRef.current = hasUnsavedDrafts;
  const [swUpdateDismissed, setSwUpdateDismissed] = useState(false);
  const swControllerRef = useRef<OfflineSwController | null>(null);

  const [deferredInstallPrompt, setDeferredInstallPrompt] =
    useState<BeforeInstallPromptEventLike | null>(null);
  const [isStandalone, setIsStandalone] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  const [themeMode, setThemeModeState] =
    useState<ThemeMode>(getInitialThemeMode);
  const [systemDark, setSystemDark] = useState<boolean>(getSystemPrefersDark);
  const [globalSearch, setGlobalSearch] = useState('');
  const [libraryCategory, setLibraryCategory] = useState<'all' | DocCategory>(
    'all'
  );
  const [libraryStatus, setLibraryStatus] = useState<'all' | DocStatus>('all');
  const [libraryViewMode, setLibraryViewMode] = useState<'table' | 'board'>(
    'table'
  );
  const [libraryOnlyFavorites, setLibraryOnlyFavorites] = useState(false);
  const [libraryOrigin, setLibraryOrigin] = useState<'all' | 'real' | 'demo'>(
    'all'
  );
  const [librarySortBy, setLibrarySortBy] = useState<
    'updated-desc' | 'code-asc' | 'title-asc'
  >('updated-desc');
  const libraryScrollYRef = useRef<number>(0);
  const resetLibraryFilters = useCallback(() => {
    setGlobalSearch('');
    setLibraryCategory('all');
    setLibraryStatus('all');
    setLibraryOnlyFavorites(false);
    setLibraryOrigin('all');
  }, []);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [lastDbChange, setLastDbChange] = useState<DbChangeMessage | null>(
    null
  );

  const theme: 'light' | 'dark' =
    themeMode === 'system' ? (systemDark ? 'dark' : 'light') : themeMode;

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    setSystemDark(mq.matches);
    if (mq.addEventListener) {
      mq.addEventListener('change', onChange);
      return () => mq.removeEventListener('change', onChange);
    }
    return undefined;
  }, []);

  // Centralized PWA install lifecycle listener so early beforeinstallprompt is not missed
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone ===
        true;
    setIsStandalone(Boolean(standalone));

    const ua =
      typeof navigator !== 'undefined' ? navigator.userAgent.toLowerCase() : '';
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredInstallPrompt(e as BeforeInstallPromptEventLike);
    };
    const handleAppInstalled = () => {
      setDeferredInstallPrompt(null);
      setIsStandalone(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    root.style.colorScheme = theme;
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#000000' : '#004AC6');
    }
    try {
      localStorage.setItem(THEME_STORAGE_KEY, themeMode);
    } catch {
      // ignore storage errors
    }
  }, [theme, themeMode]);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    const ctrl = initProductionServiceWorker(
      (nextStatus) => {
        setOfflineStatus(nextStatus);
        if (nextStatus.updateWaiting) {
          setSwUpdateDismissed(false);
        }
      },
      () => !hasUnsavedDraftsRef.current
    );
    swControllerRef.current = ctrl;
    return () => {
      ctrl.dispose();
      swControllerRef.current = null;
    };
  }, []);

  const showToast = useCallback(
    (text: string, variant: ToastMessage['variant'] = 'success') => {
      const id = `${Date.now()}-${Math.random()}`;
      setToast({ id, text, variant });
    },
    []
  );

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => {
      setToast((prev) => (prev?.id === toast.id ? null : prev));
    }, 3600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const dismissToast = useCallback(() => setToast(null), []);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [docs, tpls, prefs, gen] = await Promise.all([
        getAllDocuments(),
        getAllTemplates(),
        getPreferences(),
        getDatasetGeneration(),
      ]);
      setDocuments(docs);
      setTemplates(tpls);
      setPreferences(prefs);
      setDatasetGeneration(gen);
      datasetGenerationRef.current = gen;
      if (
        prefs.theme === 'light' ||
        prefs.theme === 'dark' ||
        prefs.theme === 'system'
      ) {
        setThemeModeState((current) => {
          try {
            const local = localStorage.getItem(THEME_STORAGE_KEY);
            if (local === 'light' || local === 'dark' || local === 'system') {
              return local;
            }
          } catch {
            // ignore
          }
          return prefs.theme || current;
        });
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível ler o armazenamento local IndexedDB.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  useEffect(() => {
    return subscribeDbChanges((msg) => {
      setLastDbChange(msg);
      if (msg.type === 'db-restored' || msg.type === 'doc-deleted') {
        void refreshAll();
      } else if (msg.type === 'doc-updated') {
        void getAllDocuments().then(setDocuments).catch(() => {});
      } else if (msg.type === 'prefs-updated') {
        void getPreferences().then(setPreferences).catch(() => {});
      }
    });
  }, [refreshAll]);

  const setThemeMode = useCallback((mode: ThemeMode) => {
    setThemeModeState(mode);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, mode);
    } catch {
      // ignore
    }
    setPreferences((prev) => ({ ...prev, theme: mode }));
    void dbPatchPreferences({ theme: mode }).catch(() => {});
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeMode(theme === 'dark' ? 'light' : 'dark');
  }, [theme, setThemeMode]);

  const saveDoc = useCallback(
    async (doc: ProcedureDocument, options?: DocumentWriteOptions) => {
      const mergedOptions: DocumentWriteOptions = {
        expectedGeneration: datasetGenerationRef.current,
        ...options,
      };
      const saved = await dbSaveDocument(doc, mergedOptions);
      setDocuments((prev) => {
        const others = prev.filter((d) => d.id !== saved.id);
        return [saved, ...others].sort((a, b) =>
          b.updatedAt.localeCompare(a.updatedAt)
        );
      });
      return saved;
    },
    []
  );

  const deleteDoc = useCallback(
    async (id: string, options?: DocumentDeleteOptions) => {
      await dbDeleteDocument(id, {
        expectedGeneration: datasetGenerationRef.current,
        ...options,
      });
      setDocuments((prev) => prev.filter((d) => d.id !== id));
    },
    []
  );

  const updatePreferences = useCallback(async (prefs: AppPreferences) => {
    const saved = await dbSavePreferences(prefs);
    setPreferences(saved);
    setThemeModeState(saved.theme);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, saved.theme);
    } catch {
      // ignore
    }
  }, []);

  const toggleFavorite = useCallback(async (refKey: string) => {
    let nextFavorites: string[] = [];
    setPreferences((prev) => {
      const current = prev.favorites ?? [];
      nextFavorites = current.includes(refKey)
        ? current.filter((k) => k !== refKey)
        : [refKey, ...current];
      return { ...prev, favorites: nextFavorites };
    });
    try {
      const updated = await dbPatchPreferences({ favorites: nextFavorites });
      setPreferences(updated);
    } catch {
      // reload live prefs on failure
      void getPreferences().then(setPreferences).catch(() => {});
    }
  }, []);

  const recordRecent = useCallback((refKey: string) => {
    if (!refKey) return;
    const nowIso = new Date().toISOString();
    let nextRecents: Array<{ key: string; openedAt: string }> = [];
    setPreferences((prev) => {
      const filtered = (prev.recents ?? []).filter((r) => r.key !== refKey);
      nextRecents = [{ key: refKey, openedAt: nowIso }, ...filtered].slice(
        0,
        MAX_RECENTS
      );
      return { ...prev, recents: nextRecents };
    });
    void dbPatchPreferences({ recents: nextRecents }).catch(() => {});
  }, []);

  const saveLibraryFilter = useCallback(
    async (filter: Omit<SavedLibraryFilter, 'id'>): Promise<SavedLibraryFilter> => {
      const entry: SavedLibraryFilter = {
        ...filter,
        id: `flt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: filter.name.trim().slice(0, 60),
      };
      let nextFilters: SavedLibraryFilter[] = [];
      setPreferences((prev) => {
        nextFilters = [entry, ...(prev.savedFilters ?? [])].slice(0, 20);
        return { ...prev, savedFilters: nextFilters };
      });
      const updated = await dbPatchPreferences({ savedFilters: nextFilters });
      setPreferences(updated);
      return entry;
    },
    []
  );

  const renameLibraryFilter = useCallback(async (id: string, name: string) => {
    const clean = name.trim().slice(0, 60);
    if (!clean) return;
    let nextFilters: SavedLibraryFilter[] = [];
    setPreferences((prev) => {
      nextFilters = (prev.savedFilters ?? []).map((f) =>
        f.id === id ? { ...f, name: clean } : f
      );
      return { ...prev, savedFilters: nextFilters };
    });
    const updated = await dbPatchPreferences({ savedFilters: nextFilters });
    setPreferences(updated);
  }, []);

  const deleteLibraryFilter = useCallback(async (id: string) => {
    let nextFilters: SavedLibraryFilter[] = [];
    setPreferences((prev) => {
      nextFilters = (prev.savedFilters ?? []).filter((f) => f.id !== id);
      return { ...prev, savedFilters: nextFilters };
    });
    const updated = await dbPatchPreferences({ savedFilters: nextFilters });
    setPreferences(updated);
  }, []);

  const restoreFromBackup = useCallback(
    async (payload: LibraryBackupPayload) => {
      const nextGen = await replaceAllData({
        documents: payload.documents,
        templates: payload.templates,
        preferences: payload.preferences,
      });
      setDatasetGeneration(nextGen);
      datasetGenerationRef.current = nextGen;
      await refreshAll();
    },
    [refreshAll]
  );

  const mergeBackup = useCallback(
    async (
      payload: LibraryBackupPayload,
      duplicateConflicts = false,
      localPreferenceOverrides?: Partial<
        Omit<AppPreferences, 'id' | 'updatedAt'>
      >
    ) => {
      const result = await mergeBackupAtomic({
        payload,
        duplicateConflicts,
        expectedGeneration: datasetGenerationRef.current,
        localPreferenceOverrides,
      });
      setDatasetGeneration(result.datasetGeneration);
      datasetGenerationRef.current = result.datasetGeneration;
      await refreshAll();
      return result;
    },
    [refreshAll]
  );

  const resetDemo = useCallback(async () => {
    const nextGen = await dbResetDemoData();
    setDatasetGeneration(nextGen);
    datasetGenerationRef.current = nextGen;
    await refreshAll();
  }, [refreshAll]);

  const installPwa = useCallback(async (): Promise<boolean> => {
    if (!deferredInstallPrompt) return false;
    await deferredInstallPrompt.prompt();
    const { outcome } = await deferredInstallPrompt.userChoice;
    if (outcome === 'accepted') {
      setDeferredInstallPrompt(null);
      return true;
    }
    return false;
  }, [deferredInstallPrompt]);

  const pendingReviewCount = useMemo(
    () =>
      documents.filter(
        (d) => d.status === 'Em revisão' || d.status === 'Rascunho'
      ).length,
    [documents]
  );

  const swUpdateAvailable = offlineStatus.updateWaiting && !swUpdateDismissed;

  const applySwUpdate = useCallback(() => {
    if (hasUnsavedDraftsRef.current) {
      showToast(
        'Salve ou descarte as alterações pendentes no editor antes de atualizar.',
        'warning'
      );
      return;
    }
    const applied = swControllerRef.current?.applyWaitingUpdate(false) ?? false;
    if (!applied) {
      showToast(
        'Nenhuma atualização aguardando ativação no momento.',
        'info'
      );
    }
  }, [showToast]);

  const dismissSwUpdate = useCallback(() => {
    setSwUpdateDismissed(true);
  }, []);

  const reverifyPrecache = useCallback(async () => {
    await swControllerRef.current?.reverifyPrecache();
  }, []);

  const value = useMemo<LibraryContextValue>(
    () => ({
      documents,
      templates,
      preferences,
      datasetGeneration,
      loading,
      error,
      isOnline,
      offlineReady: offlineStatus.offlineReady,
      offlineStatus,
      swUpdateAvailable,
      hasUnsavedDrafts,
      setHasUnsavedDrafts,
      applySwUpdate,
      dismissSwUpdate,
      reverifyPrecache,
      canInstallPwa: Boolean(deferredInstallPrompt),
      isStandalone,
      isIOS,
      installPwa,
      themeMode,
      theme,
      setThemeMode,
      globalSearch,
      setGlobalSearch,
      libraryCategory,
      setLibraryCategory,
      libraryStatus,
      setLibraryStatus,
      libraryViewMode,
      setLibraryViewMode,
      libraryOnlyFavorites,
      setLibraryOnlyFavorites,
      libraryOrigin,
      setLibraryOrigin,
      librarySortBy,
      setLibrarySortBy,
      libraryScrollYRef,
      resetLibraryFilters,
      saveLibraryFilter,
      renameLibraryFilter,
      deleteLibraryFilter,
      pendingReviewCount,
      refreshAll,
      saveDoc,
      deleteDoc,
      updatePreferences,
      toggleFavorite,
      recordRecent,
      restoreFromBackup,
      mergeBackup,
      resetDemo,
      toggleTheme,
      showToast,
      toast,
      dismissToast,
      lastDbChange,
    }),
    [
      documents,
      templates,
      preferences,
      datasetGeneration,
      loading,
      error,
      isOnline,
      offlineStatus,
      swUpdateAvailable,
      hasUnsavedDrafts,
      applySwUpdate,
      dismissSwUpdate,
      reverifyPrecache,
      deferredInstallPrompt,
      isStandalone,
      isIOS,
      installPwa,
      themeMode,
      theme,
      setThemeMode,
      globalSearch,
      libraryCategory,
      libraryStatus,
      libraryViewMode,
      libraryOnlyFavorites,
      libraryOrigin,
      librarySortBy,
      resetLibraryFilters,
      saveLibraryFilter,
      renameLibraryFilter,
      deleteLibraryFilter,
      pendingReviewCount,
      refreshAll,
      saveDoc,
      deleteDoc,
      updatePreferences,
      toggleFavorite,
      recordRecent,
      restoreFromBackup,
      mergeBackup,
      resetDemo,
      toggleTheme,
      showToast,
      toast,
      dismissToast,
      lastDbChange,
    ]
  );

  return (
    <LibraryContext.Provider value={value}>{children}</LibraryContext.Provider>
  );
}

export function useLibrary(): LibraryContextValue {
  const ctx = useContext(LibraryContext);
  if (!ctx) {
    throw new Error('useLibrary deve ser usado dentro de LibraryProvider.');
  }
  return ctx;
}
