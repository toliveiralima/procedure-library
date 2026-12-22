import {
  DEFAULT_PREFERENCES,
  SEED_DOCUMENTS,
  SEED_TEMPLATES,
} from '../data/seedData.ts';
import type {
  AppPreferences,
  LibraryBackupPayload,
  ProcedureDocument,
  ProcedureTemplate,
} from '../types/procedure.ts';
import { mergeBackupWithLocal } from '../utils/importBackup.ts';

const DB_NAME = 'procedure_library_db';
const DB_VERSION = 1;
const STORE_DOCS = 'documents';
const STORE_TEMPLATES = 'templates';
const STORE_PREFS = 'preferences';
const META_PREFS_ID = '__meta__';
const CHANNEL_NAME = 'procedure_library_sync';

export type PersistenceErrorCode =
  | 'CONFLICT'
  | 'IMMUTABLE'
  | 'NOT_FOUND'
  | 'DUPLICATE'
  | 'QUOTA'
  | 'BLOCKED'
  | 'INVALID'
  | 'ABORTED';

export class PersistenceError extends Error {
  readonly code: PersistenceErrorCode;

  constructor(code: PersistenceErrorCode, message: string) {
    super(message);
    this.name = 'PersistenceError';
    this.code = code;
  }
}

export interface DatasetMetaRecord {
  id: typeof META_PREFS_ID;
  datasetGeneration: number;
  updatedAt: string;
}

export interface DocumentWriteOptions {
  mode?: 'create' | 'update' | 'upsert';
  expectedRevisionToken?: number;
  expectedGeneration?: number;
  allowImmutableTransition?: boolean;
}

export interface DocumentDeleteOptions {
  expectedRevisionToken?: number;
  expectedGeneration?: number;
}

export interface DbChangeMessage {
  type: 'doc-updated' | 'doc-deleted' | 'db-restored' | 'prefs-updated';
  docId?: string;
  revisionToken?: number;
  version?: string;
  datasetGeneration?: number;
  tabId: string;
}

export interface AtomicMergeResult {
  addedDocs: number;
  copiedConflicts: number;
  addedTemplates: number;
  datasetGeneration: number;
  merged: LibraryBackupPayload;
}

export const TAB_ID =
  typeof globalThis.crypto?.randomUUID === 'function'
    ? globalThis.crypto.randomUUID()
    : globalThis.crypto?.getRandomValues
      ? 'tab-' + globalThis.crypto.getRandomValues(new Uint32Array(4)).join('-')
      : `tab-${Date.now()}-${globalThis.performance?.now() ?? 0}`;

let dbInstance: IDBDatabase | null = null;
let broadcastChannel: BroadcastChannel | null = null;

function hasContentChanged(
  existing: ProcedureDocument,
  incoming: ProcedureDocument
): boolean {
  return (
    existing.title !== incoming.title ||
    existing.version !== incoming.version ||
    existing.category !== incoming.category ||
    existing.safetySummary !== incoming.safetySummary ||
    JSON.stringify(existing.params) !== JSON.stringify(incoming.params) ||
    JSON.stringify(existing.safetyItems) !==
      JSON.stringify(incoming.safetyItems) ||
    JSON.stringify(existing.steps) !== JSON.stringify(incoming.steps)
  );
}

/**
 * Pure concurrency & domain policy check executed inside the IndexedDB
 * readwrite transaction before writing any document.
 */
export function evaluateDocumentWritePolicy(
  existing: ProcedureDocument | undefined,
  incoming: ProcedureDocument,
  currentGeneration: number,
  options: DocumentWriteOptions = {}
): { ok: true } | { ok: false; code: PersistenceErrorCode; message: string } {
  const mode = options.mode ?? 'upsert';

  if (
    options.expectedGeneration !== undefined &&
    currentGeneration !== options.expectedGeneration
  ) {
    return {
      ok: false,
      code: 'CONFLICT',
      message:
        'A base local foi restaurada ou substituída por outra aba. Recarregue os dados antes de gravar para evitar sobrescrita silenciosa.',
    };
  }

  if (mode === 'create' && existing) {
    return {
      ok: false,
      code: 'DUPLICATE',
      message: `Já existe um procedimento com o código ${incoming.id} neste navegador.`,
    };
  }

  if (mode === 'update' && !existing) {
    return {
      ok: false,
      code: 'NOT_FOUND',
      message: `O procedimento ${incoming.id} foi removido ou substituído por outra aba antes do salvamento.`,
    };
  }

  if (
    existing &&
    options.expectedRevisionToken !== undefined &&
    existing.revisionToken !== options.expectedRevisionToken
  ) {
    return {
      ok: false,
      code: 'CONFLICT',
      message: `O procedimento ${incoming.id} foi alterado em outra aba (revisão local #${options.expectedRevisionToken}, atual no banco #${existing.revisionToken}). Recarregue antes de sobrescrever.`,
    };
  }

  if (
    existing &&
    (existing.status === 'Publicado' || existing.status === 'Arquivado') &&
    !options.allowImmutableTransition &&
    (incoming.status !== existing.status ||
      hasContentChanged(existing, incoming))
  ) {
    return {
      ok: false,
      code: 'IMMUTABLE',
      message: `O procedimento ${incoming.id} está ${existing.status.toLowerCase()} e não pode ser sobrescrito diretamente. Abra uma nova revisão ou reverta para rascunho.`,
    };
  }

  return { ok: true };
}

function getChannel(): BroadcastChannel | null {
  if (typeof BroadcastChannel === 'undefined') return null;
  if (!broadcastChannel) {
    broadcastChannel = new BroadcastChannel(CHANNEL_NAME);
  }
  return broadcastChannel;
}

export function formatPersistenceError(err: unknown): Error {
  if (err instanceof PersistenceError) return err;
  const name =
    err && typeof err === 'object' && 'name' in err
      ? String((err as { name: unknown }).name)
      : '';
  const msg = err instanceof Error ? err.message : String(err ?? '');
  if (
    name === 'QuotaExceededError' ||
    name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    /quota/i.test(msg)
  ) {
    return new PersistenceError(
      'QUOTA',
      'Limite de armazenamento local atingido neste navegador. Exporte um backup JSON ou libere espaço antes de gravar.'
    );
  }
  if (name === 'SecurityError') {
    return new PersistenceError(
      'BLOCKED',
      'O acesso ao armazenamento local (IndexedDB) está bloqueado pelas permissões do navegador.'
    );
  }
  if (name === 'AbortError' || name === 'InvalidStateError') {
    return new PersistenceError(
      'ABORTED',
      'A gravação no armazenamento local foi interrompida antes da conclusão. Tente novamente.'
    );
  }
  if (err instanceof Error) return err;
  return new PersistenceError(
    'ABORTED',
    'Falha ao gravar dados no armazenamento local IndexedDB.'
  );
}

export function subscribeDbChanges(
  handler: (msg: DbChangeMessage) => void
): () => void {
  const ch = getChannel();
  if (!ch) return () => {};
  const listener = (ev: MessageEvent<DbChangeMessage>) => {
    if (ev.data && typeof ev.data === 'object' && ev.data.tabId !== TAB_ID) {
      handler(ev.data);
    }
  };
  ch.addEventListener('message', listener);
  return () => ch.removeEventListener('message', listener);
}

function broadcast(msg: Omit<DbChangeMessage, 'tabId'>) {
  const ch = getChannel();
  if (!ch) return;
  try {
    ch.postMessage({ ...msg, tabId: TAB_ID });
  } catch {
    // Ignore broadcast errors in restricted contexts
  }
}

function openDatabase(): Promise<IDBDatabase> {
  if (dbInstance) return Promise.resolve(dbInstance);
  if (typeof indexedDB === 'undefined') {
    return Promise.reject(
      new PersistenceError(
        'BLOCKED',
        'IndexedDB não está disponível neste navegador.'
      )
    );
  }

  return new Promise((resolve, reject) => {
    let blocked = false;
    const req = indexedDB.open(DB_NAME, DB_VERSION);

    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_DOCS)) {
        const docsStore = db.createObjectStore(STORE_DOCS, { keyPath: 'id' });
        docsStore.createIndex('category', 'category', { unique: false });
        docsStore.createIndex('status', 'status', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_TEMPLATES)) {
        db.createObjectStore(STORE_TEMPLATES, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_PREFS)) {
        db.createObjectStore(STORE_PREFS, { keyPath: 'id' });
      }
    };

    req.onsuccess = () => {
      const db = req.result;
      if (blocked || dbInstance) {
        db.close();
        if (!blocked && dbInstance) resolve(dbInstance);
        return;
      }
      dbInstance = db;
      db.onclose = () => {
        if (dbInstance === db) dbInstance = null;
      };
      db.onversionchange = () => {
        db.close();
        if (dbInstance === db) dbInstance = null;
      };
      resolve(db);
    };

    req.onblocked = () => {
      blocked = true;
      reject(
        new PersistenceError(
          'BLOCKED',
          'O banco local está bloqueado por outra aba aberta. Feche outras abas do app e tente novamente.'
        )
      );
    };

    req.onerror = () => {
      reject(formatPersistenceError(req.error));
    };
  });
}

function requestToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(formatPersistenceError(req.error));
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(formatPersistenceError(tx.error));
    tx.onabort = () =>
      reject(
        formatPersistenceError(
          tx.error ?? new Error('Transação local abortada.')
        )
      );
  });
}

function readGenerationFromStore(
  prefsStore: IDBObjectStore
): Promise<number> {
  return requestToPromise<DatasetMetaRecord | undefined>(
    prefsStore.get(META_PREFS_ID)
  ).then((meta) =>
    meta &&
    typeof meta.datasetGeneration === 'number' &&
    Number.isFinite(meta.datasetGeneration)
      ? Math.max(1, Math.floor(meta.datasetGeneration))
      : 1
  );
}

function writeGenerationToStore(
  prefsStore: IDBObjectStore,
  datasetGeneration: number
): void {
  const record: DatasetMetaRecord = {
    id: META_PREFS_ID,
    datasetGeneration,
    updatedAt: new Date().toISOString(),
  };
  prefsStore.put(record);
}

export async function ensureSeeded(): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(
    [STORE_DOCS, STORE_TEMPLATES, STORE_PREFS],
    'readwrite'
  );
  const docsStore = tx.objectStore(STORE_DOCS);
  const tplStore = tx.objectStore(STORE_TEMPLATES);
  const prefsStore = tx.objectStore(STORE_PREFS);

  const [docCount, tplCount, existingPrefs, existingMeta] = await Promise.all([
    requestToPromise(docsStore.count()),
    requestToPromise(tplStore.count()),
    requestToPromise(prefsStore.get('default')),
    requestToPromise<DatasetMetaRecord | undefined>(
      prefsStore.get(META_PREFS_ID)
    ),
  ]);

  // An empty collection is valid after a restore or deletion.
  // Seed only a completely new database, before preferences exist.
  if (!existingPrefs && docCount === 0 && tplCount === 0) {
    for (const doc of SEED_DOCUMENTS) {
      docsStore.put(doc);
    }
    for (const tpl of SEED_TEMPLATES) {
      tplStore.put(tpl);
    }
  }
  if (!existingPrefs) {
    prefsStore.put(DEFAULT_PREFERENCES);
  }
  if (!existingMeta) {
    writeGenerationToStore(prefsStore, 1);
  }

  await txDone(tx);
}

export async function getDatasetGeneration(): Promise<number> {
  await ensureSeeded();
  const db = await openDatabase();
  const tx = db.transaction(STORE_PREFS, 'readonly');
  return readGenerationFromStore(tx.objectStore(STORE_PREFS));
}

export async function getAllDocuments(): Promise<ProcedureDocument[]> {
  await ensureSeeded();
  const db = await openDatabase();
  const tx = db.transaction(STORE_DOCS, 'readonly');
  const docs = await requestToPromise<ProcedureDocument[]>(
    tx.objectStore(STORE_DOCS).getAll()
  );
  return docs.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function getDocumentById(
  id: string
): Promise<ProcedureDocument | undefined> {
  await ensureSeeded();
  const db = await openDatabase();
  const tx = db.transaction(STORE_DOCS, 'readonly');
  return requestToPromise<ProcedureDocument | undefined>(
    tx.objectStore(STORE_DOCS).get(id)
  );
}

export async function saveDocument(
  doc: ProcedureDocument,
  options: DocumentWriteOptions = {}
): Promise<ProcedureDocument> {
  await ensureSeeded();
  const db = await openDatabase();
  const tx = db.transaction([STORE_DOCS, STORE_PREFS], 'readwrite');
  const docsStore = tx.objectStore(STORE_DOCS);
  const prefsStore = tx.objectStore(STORE_PREFS);

  const [existing, currentGeneration] = await Promise.all([
    requestToPromise<ProcedureDocument | undefined>(docsStore.get(doc.id)),
    readGenerationFromStore(prefsStore),
  ]);

  const policy = evaluateDocumentWritePolicy(
    existing,
    doc,
    currentGeneration,
    options
  );
  if (!policy.ok) {
    tx.abort();
    await txDone(tx).catch(() => {});
    throw new PersistenceError(policy.code, policy.message);
  }

  docsStore.put(doc);
  await txDone(tx);

  broadcast({
    type: 'doc-updated',
    docId: doc.id,
    revisionToken: doc.revisionToken,
    version: doc.version,
    datasetGeneration: currentGeneration,
  });
  return doc;
}

export async function createDocument(
  doc: ProcedureDocument,
  expectedGeneration?: number
): Promise<ProcedureDocument> {
  return saveDocument(doc, { mode: 'create', expectedGeneration });
}

export async function deleteDocument(
  id: string,
  options: DocumentDeleteOptions = {}
): Promise<void> {
  await ensureSeeded();
  const db = await openDatabase();
  const tx = db.transaction([STORE_DOCS, STORE_PREFS], 'readwrite');
  const docsStore = tx.objectStore(STORE_DOCS);
  const prefsStore = tx.objectStore(STORE_PREFS);

  const [existing, currentGeneration] = await Promise.all([
    requestToPromise<ProcedureDocument | undefined>(docsStore.get(id)),
    readGenerationFromStore(prefsStore),
  ]);

  if (
    options.expectedGeneration !== undefined &&
    currentGeneration !== options.expectedGeneration
  ) {
    tx.abort();
    await txDone(tx).catch(() => {});
    throw new PersistenceError(
      'CONFLICT',
      'A base local foi restaurada ou substituída por outra aba. Recarregue antes de excluir.'
    );
  }

  if (!existing) {
    tx.abort();
    await txDone(tx).catch(() => {});
    throw new PersistenceError(
      'NOT_FOUND',
      `O procedimento ${id} não foi encontrado ou já foi removido.`
    );
  }

  if (
    options.expectedRevisionToken !== undefined &&
    existing.revisionToken !== options.expectedRevisionToken
  ) {
    tx.abort();
    await txDone(tx).catch(() => {});
    throw new PersistenceError(
      'CONFLICT',
      `O procedimento ${id} foi modificado por outra aba antes da exclusão. Recarregue antes de confirmar.`
    );
  }

  docsStore.delete(id);
  await txDone(tx);
  broadcast({
    type: 'doc-deleted',
    docId: id,
    datasetGeneration: currentGeneration,
  });
}

export async function getAllTemplates(): Promise<ProcedureTemplate[]> {
  await ensureSeeded();
  const db = await openDatabase();
  const tx = db.transaction(STORE_TEMPLATES, 'readonly');
  return requestToPromise<ProcedureTemplate[]>(
    tx.objectStore(STORE_TEMPLATES).getAll()
  );
}

export async function getPreferences(): Promise<AppPreferences> {
  await ensureSeeded();
  const db = await openDatabase();
  const tx = db.transaction(STORE_PREFS, 'readonly');
  const prefs = await requestToPromise<AppPreferences | undefined>(
    tx.objectStore(STORE_PREFS).get('default')
  );
  return prefs ?? DEFAULT_PREFERENCES;
}

export async function savePreferences(
  prefs: AppPreferences
): Promise<AppPreferences> {
  await ensureSeeded();
  const db = await openDatabase();
  const tx = db.transaction(STORE_PREFS, 'readwrite');
  const prefsStore = tx.objectStore(STORE_PREFS);
  const current = await requestToPromise<AppPreferences | undefined>(
    prefsStore.get('default')
  );
  const updated: AppPreferences = {
    ...(current ?? DEFAULT_PREFERENCES),
    ...prefs,
    id: 'default',
    updatedAt: new Date().toISOString(),
  };
  prefsStore.put(updated);
  await txDone(tx);
  broadcast({ type: 'prefs-updated' });
  return updated;
}

export async function patchPreferences(
  patch: Partial<Omit<AppPreferences, 'id' | 'updatedAt'>>
): Promise<AppPreferences> {
  await ensureSeeded();
  const db = await openDatabase();
  const tx = db.transaction(STORE_PREFS, 'readwrite');
  const prefsStore = tx.objectStore(STORE_PREFS);
  const current = await requestToPromise<AppPreferences | undefined>(
    prefsStore.get('default')
  );
  const updated: AppPreferences = {
    ...(current ?? DEFAULT_PREFERENCES),
    ...patch,
    id: 'default',
    updatedAt: new Date().toISOString(),
  };
  prefsStore.put(updated);
  await txDone(tx);
  broadcast({ type: 'prefs-updated' });
  return updated;
}

export async function replaceAllData(payload: {
  documents: ProcedureDocument[];
  templates: ProcedureTemplate[];
  preferences: AppPreferences;
}): Promise<number> {
  await ensureSeeded();
  const db = await openDatabase();
  const tx = db.transaction(
    [STORE_DOCS, STORE_TEMPLATES, STORE_PREFS],
    'readwrite'
  );
  const docsStore = tx.objectStore(STORE_DOCS);
  const tplStore = tx.objectStore(STORE_TEMPLATES);
  const prefsStore = tx.objectStore(STORE_PREFS);

  const currentGeneration = await readGenerationFromStore(prefsStore);
  const nextGeneration = currentGeneration + 1;

  // A synchronous put() failure must also roll back the preceding clear() calls.
  try {
    docsStore.clear();
    tplStore.clear();
    prefsStore.clear();

    for (const doc of payload.documents) {
      docsStore.put(doc);
    }
    for (const tpl of payload.templates) {
      tplStore.put(tpl);
    }
    prefsStore.put({ ...payload.preferences, id: 'default' });
    writeGenerationToStore(prefsStore, nextGeneration);
  } catch (error) {
    tx.abort();
    throw formatPersistenceError(error);
  }

  await txDone(tx);
  broadcast({ type: 'db-restored', datasetGeneration: nextGeneration });
  return nextGeneration;
}

export async function mergeBackupAtomic(params: {
  payload: LibraryBackupPayload;
  duplicateConflicts?: boolean;
  expectedGeneration?: number;
  localPreferenceOverrides?: Partial<Omit<AppPreferences, 'id' | 'updatedAt'>>;
}): Promise<AtomicMergeResult> {
  await ensureSeeded();
  const db = await openDatabase();
  const tx = db.transaction(
    [STORE_DOCS, STORE_TEMPLATES, STORE_PREFS],
    'readwrite'
  );
  const docsStore = tx.objectStore(STORE_DOCS);
  const tplStore = tx.objectStore(STORE_TEMPLATES);
  const prefsStore = tx.objectStore(STORE_PREFS);

  const [liveDocs, liveTemplates, livePrefs, currentGeneration] =
    await Promise.all([
      requestToPromise<ProcedureDocument[]>(docsStore.getAll()),
      requestToPromise<ProcedureTemplate[]>(tplStore.getAll()),
      requestToPromise<AppPreferences | undefined>(prefsStore.get('default')),
      readGenerationFromStore(prefsStore),
    ]);

  if (
    params.expectedGeneration !== undefined &&
    currentGeneration !== params.expectedGeneration
  ) {
    tx.abort();
    await txDone(tx).catch(() => {});
    throw new PersistenceError(
      'CONFLICT',
      'A base local foi alterada ou restaurada por outra aba durante a análise do backup. Recarregue antes de mesclar.'
    );
  }

  const effectivePrefs: AppPreferences = {
    ...(livePrefs ?? DEFAULT_PREFERENCES),
    ...(params.localPreferenceOverrides ?? {}),
    id: 'default',
  };

  const result = mergeBackupWithLocal({
    payload: params.payload,
    localDocs: liveDocs,
    localTemplates: liveTemplates,
    localPreferences: effectivePrefs,
    duplicateConflicts: Boolean(params.duplicateConflicts),
  });

  const nextGeneration = currentGeneration + 1;
  try {
    docsStore.clear();
    tplStore.clear();
    for (const doc of result.merged.documents) {
      docsStore.put(doc);
    }
    for (const tpl of result.merged.templates) {
      tplStore.put(tpl);
    }
    prefsStore.put({ ...result.merged.preferences, id: 'default' });
    writeGenerationToStore(prefsStore, nextGeneration);
  } catch (error) {
    tx.abort();
    throw formatPersistenceError(error);
  }

  await txDone(tx);
  broadcast({ type: 'db-restored', datasetGeneration: nextGeneration });
  return {
    addedDocs: result.addedDocs,
    copiedConflicts: result.copiedConflicts,
    addedTemplates: result.addedTemplates,
    datasetGeneration: nextGeneration,
    merged: result.merged,
  };
}

export async function resetDemoData(): Promise<number> {
  return replaceAllData({
    documents: SEED_DOCUMENTS,
    templates: SEED_TEMPLATES,
    preferences: DEFAULT_PREFERENCES,
  });
}
