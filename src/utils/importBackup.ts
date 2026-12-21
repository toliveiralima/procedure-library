import { SCHEMA_VERSION } from '../data/seedData.ts';
import type {
  AppLanguage,
  AppPreferences,
  ApprovalDecision,
  DocCategory,
  DocParam,
  DocSafetyItem,
  DocStatus,
  DocStep,
  ExportFormat,
  ImportValidationResult,
  LibraryBackupPayload,
  LocalApprovalRecord,
  PcmDiretoSnapshot,
  PcmDiretoSnapshotItem,
  ProcedureDocument,
  ProcedureSnapshot,
  ProcedureTemplate,
  SavedLibraryFilter,
  ThemeMode,
} from '../types/procedure.ts';
import {
  bumpDraftVersion,
  createSnapshot,
  generateNextCode,
  isSafeReferenceUrl,
  stripUnsafeControlChars,
} from './procedureLogic.ts';

export const MAX_IMPORT_BYTES = 5 * 1024 * 1024; // 5 MB

function getUtf8ByteLength(text: string): number {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(text).byteLength;
  }
  return text.length * 2;
}

const UNSAFE_OBJECT_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function stripBom(raw: string): string {
  return raw.replace(/^\uFEFF/, '');
}

function hasUnsafeKeys(val: unknown, depth = 0): boolean {
  if (depth > 20 || !val || typeof val !== 'object') return false;
  if (Array.isArray(val)) {
    return val.some((item) => hasUnsafeKeys(item, depth + 1));
  }
  const obj = val as Record<string, unknown>;
  for (const key of Object.getOwnPropertyNames(obj)) {
    if (UNSAFE_OBJECT_KEYS.has(key)) return true;
    if (hasUnsafeKeys(obj[key], depth + 1)) return true;
  }
  return false;
}

function isValidIsoDate(val: unknown): val is string {
  if (typeof val !== 'string' || !val.trim()) return false;
  const parsed = Date.parse(val);
  return Number.isFinite(parsed);
}

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

function isValidCategory(val: unknown): val is DocCategory {
  return val === 'ficha' || val === 'checklist' || val === 'seguranca';
}

function isValidStatus(val: unknown): val is DocStatus {
  return (
    val === 'Publicado' ||
    val === 'Em revisão' ||
    val === 'Rascunho' ||
    val === 'Arquivado'
  );
}

function isValidTheme(val: unknown): val is ThemeMode {
  return val === 'light' || val === 'dark' || val === 'system';
}

function isValidLanguage(val: unknown): val is AppLanguage {
  return val === 'pt-BR' || val === 'en';
}

function isValidExportFormat(val: unknown): val is ExportFormat {
  return val === 'docx' || val === 'pdf' || val === 'md';
}

function cleanStr(val: unknown, fallback = ''): string {
  if (typeof val !== 'string') return fallback;
  return stripUnsafeControlChars(val);
}

function sanitizeApproval(raw: unknown): LocalApprovalRecord | undefined {
  if (!isPlainObject(raw)) return undefined;
  const decision: ApprovalDecision | null =
    raw.decision === 'Aprovado localmente' || raw.decision === 'Ajustes solicitados'
      ? raw.decision
      : null;
  if (!decision || typeof raw.reviewer !== 'string' || !raw.reviewer.trim()) {
    return undefined;
  }
  return {
    reviewer: cleanStr(raw.reviewer).trim(),
    decision,
    comment: cleanStr(raw.comment).trim(),
    decidedAt:
      typeof raw.decidedAt === 'string' && raw.decidedAt.trim()
        ? cleanStr(raw.decidedAt).trim()
        : new Date().toISOString(),
  };
}

function validateAndSanitizeParams(
  raw: unknown,
  contextLabel: string
): { ok: true; items: DocParam[] } | { ok: false; error: string } {
  if (!Array.isArray(raw)) {
    return {
      ok: false,
      error: `${contextLabel}: lista de parâmetros inválida.`,
    };
  }
  const items: DocParam[] = [];
  const seenIds = new Set<string>();
  for (let i = 0; i < raw.length; i++) {
    const p = raw[i];
    if (!isPlainObject(p) || typeof p.label !== 'string' || typeof p.value !== 'string') {
      return {
        ok: false,
        error: `${contextLabel}: parâmetro #${i + 1} com estrutura inválida.`,
      };
    }
    const id = cleanStr(p.id).trim() || `p-${i + 1}`;
    if (seenIds.has(id)) {
      return {
        ok: false,
        error: `${contextLabel}: ID de parâmetro duplicado (${id}).`,
      };
    }
    seenIds.add(id);
    items.push({
      id,
      label: cleanStr(p.label).trim() || 'Parâmetro',
      value: cleanStr(p.value),
    });
  }
  return { ok: true, items };
}

function validateAndSanitizeSafetyItems(
  raw: unknown,
  contextLabel: string
): { ok: true; items: DocSafetyItem[] } | { ok: false; error: string } {
  if (!Array.isArray(raw)) {
    return {
      ok: false,
      error: `${contextLabel}: lista de itens de segurança inválida.`,
    };
  }
  const items: DocSafetyItem[] = [];
  const seenIds = new Set<string>();
  for (let i = 0; i < raw.length; i++) {
    const s = raw[i];
    if (!isPlainObject(s) || typeof s.label !== 'string' || typeof s.text !== 'string') {
      return {
        ok: false,
        error: `${contextLabel}: item de segurança #${i + 1} com estrutura inválida.`,
      };
    }
    const id = cleanStr(s.id).trim() || `s-${i + 1}`;
    if (seenIds.has(id)) {
      return {
        ok: false,
        error: `${contextLabel}: ID de item de segurança duplicado (${id}).`,
      };
    }
    seenIds.add(id);
    items.push({
      id,
      label: cleanStr(s.label).trim() || 'Segurança',
      text: cleanStr(s.text),
    });
  }
  return { ok: true, items };
}

function validateAndSanitizeSteps(
  raw: unknown,
  contextLabel: string
): { ok: true; items: DocStep[] } | { ok: false; error: string } {
  if (!Array.isArray(raw)) {
    return {
      ok: false,
      error: `${contextLabel}: lista de etapas inválida.`,
    };
  }
  const items: DocStep[] = [];
  const seenIds = new Set<string>();
  for (let i = 0; i < raw.length; i++) {
    const st = raw[i];
    if (!isPlainObject(st) || typeof st.title !== 'string') {
      return {
        ok: false,
        error: `${contextLabel}: etapa #${i + 1} com estrutura inválida.`,
      };
    }
    const id = cleanStr(st.id).trim() || `st-${i + 1}`;
    if (seenIds.has(id)) {
      return {
        ok: false,
        error: `${contextLabel}: ID de etapa duplicado (${id}).`,
      };
    }
    seenIds.add(id);
    const step: DocStep = {
      id,
      title: cleanStr(st.title),
      detail: typeof st.detail === 'string' ? cleanStr(st.detail) : '',
    };
    if (typeof st.checked === 'boolean') step.checked = st.checked;
    if (typeof st.note === 'string') step.note = cleanStr(st.note);
    items.push(step);
  }
  return { ok: true, items };
}

export function parseAndValidatePcmSnapshot(rawJson: string): {
  ok: boolean;
  snapshot?: PcmDiretoSnapshot;
  error?: string;
} {
  if (typeof rawJson !== 'string') {
    return {
      ok: false,
      error: 'O arquivo de snapshot está vazio.',
    };
  }

  if (getUtf8ByteLength(rawJson) > MAX_IMPORT_BYTES) {
    return {
      ok: false,
      error: 'O snapshot excede o limite máximo de 5 MB para importação local.',
    };
  }

  const sanitizedRaw = stripBom(rawJson);
  if (!sanitizedRaw.trim()) {
    return {
      ok: false,
      error: 'O arquivo de snapshot está vazio.',
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(sanitizedRaw);
  } catch {
    return {
      ok: false,
      error: 'O arquivo não contém JSON válido. Verifique a codificação e tente novamente.',
    };
  }

  if (!isPlainObject(parsed) || hasUnsafeKeys(parsed)) {
    return {
      ok: false,
      error: 'Estrutura inválida: esperado objeto JSON seguro de snapshot.',
    };
  }

  const obj = parsed;
  if (
    obj.schemaVersion !== undefined &&
    (typeof obj.schemaVersion !== 'number' ||
      !Number.isInteger(obj.schemaVersion) ||
      obj.schemaVersion < 1 ||
      obj.schemaVersion > SCHEMA_VERSION)
  ) {
    return {
      ok: false,
      error: `Versão de schema do snapshot desconhecida (${String(obj.schemaVersion)}). Esperado v${SCHEMA_VERSION}.`,
    };
  }

  if (!Array.isArray(obj.items) || obj.items.length === 0) {
    return {
      ok: false,
      error: 'O snapshot não possui a lista "items" ou está vazio.',
    };
  }

  const normalizedItems: PcmDiretoSnapshotItem[] = [];
  for (let i = 0; i < obj.items.length; i++) {
    const raw = obj.items[i];
    if (
      !isPlainObject(raw) ||
      typeof raw.id !== 'string' ||
      typeof raw.title !== 'string'
    ) {
      return {
        ok: false,
        error: `Item #${i + 1} inválido: campos obrigatórios "id" e "title" ausentes.`,
      };
    }
    const cleanId = cleanStr(raw.id).trim();
    const cleanTitle = cleanStr(raw.title).trim();
    if (!cleanId || !cleanTitle) {
      return {
        ok: false,
        error: `Item #${i + 1} inválido: "id" e "title" não podem ser vazios.`,
      };
    }

    const originUrl =
      typeof raw.originUrl === 'string' && raw.originUrl.trim()
        ? cleanStr(raw.originUrl).trim()
        : `pcm-direto.local/acervo/${cleanId.toLowerCase()}`;
    if (!isSafeReferenceUrl(originUrl)) {
      return {
        ok: false,
        error: `Item #${i + 1} (${cleanId}) bloqueado: URL de origem não confiável.`,
      };
    }

    const paramsRes =
      raw.params === undefined
        ? { ok: true as const, items: [] as DocParam[] }
        : validateAndSanitizeParams(raw.params, `Item ${cleanId}`);
    if (!paramsRes.ok) return { ok: false, error: paramsRes.error };

    const safetyRes =
      raw.safetyItems === undefined
        ? { ok: true as const, items: [] as DocSafetyItem[] }
        : validateAndSanitizeSafetyItems(raw.safetyItems, `Item ${cleanId}`);
    if (!safetyRes.ok) return { ok: false, error: safetyRes.error };

    const stepsRes =
      raw.steps === undefined
        ? { ok: true as const, items: [] as DocStep[] }
        : validateAndSanitizeSteps(raw.steps, `Item ${cleanId}`);
    if (!stepsRes.ok) return { ok: false, error: stepsRes.error };

    normalizedItems.push({
      id: cleanId,
      version:
        typeof raw.version === 'string' && raw.version.trim()
          ? cleanStr(raw.version).trim()
          : 'v1.0',
      title: cleanTitle,
      category: isValidCategory(raw.category) ? raw.category : 'ficha',
      originUrl,
      formats: Array.isArray(raw.formats)
        ? raw.formats.filter(
            (f): f is 'MD' | 'PDF' | 'DOCX' =>
              f === 'MD' || f === 'PDF' || f === 'DOCX'
          )
        : ['MD', 'PDF'],
      author:
        typeof raw.author === 'string' && raw.author.trim()
          ? cleanStr(raw.author).trim()
          : 'Acervo PCM Direto',
      safetySummary:
        typeof raw.safetySummary === 'string' && raw.safetySummary.trim()
          ? cleanStr(raw.safetySummary)
          : 'Importado do acervo PCM Direto. Exige revisão técnica qualificada.',
      params: paramsRes.items,
      safetyItems: safetyRes.items,
      steps: stepsRes.items,
    });
  }

  return {
    ok: true,
    snapshot: {
      source: 'PCM Direto',
      snapshotName:
        typeof obj.snapshotName === 'string' && obj.snapshotName.trim()
          ? cleanStr(obj.snapshotName).trim()
          : 'snapshot-importado.json',
      exportedAt:
        typeof obj.exportedAt === 'string' && obj.exportedAt.trim()
          ? cleanStr(obj.exportedAt).trim()
          : new Date().toISOString(),
      schemaVersion:
        typeof obj.schemaVersion === 'number' ? obj.schemaVersion : 1,
      items: normalizedItems,
    },
  };
}

export function validatePcmItemsAgainstDocs(
  items: PcmDiretoSnapshotItem[],
  existingDocs: ProcedureDocument[]
): ImportValidationResult[] {
  const existingMap = new Map(existingDocs.map((d) => [d.id, d]));
  const seenSnapshotIds = new Set<string>();

  return items.map((item) => {
    if (!item.id || !item.title) {
      return {
        item,
        status: 'invalid',
        reason: 'Código ou título ausente no registro de origem.',
        resolution: 'skip',
      };
    }

    if (seenSnapshotIds.has(item.id)) {
      return {
        item,
        status: 'duplicate',
        reason: `Código duplicado dentro do próprio snapshot (${item.id}).`,
        resolution: 'skip',
      };
    }
    seenSnapshotIds.add(item.id);

    const existing = existingMap.get(item.id);
    if (existing) {
      return {
        item,
        status: 'conflict',
        reason: `Código já existe localmente (${existing.version} ${existing.status.toLowerCase()}).`,
        existingDocVersion: existing.version,
        existingDocStatus: existing.status,
        resolution: 'skip',
      };
    }

    return {
      item,
      status: 'compatible',
      reason: 'Pronto para importação como rascunho local isolado.',
      resolution: 'copy',
    };
  });
}

export function mapPcmItemToDocument(
  result: ImportValidationResult,
  existingDocs: ProcedureDocument[]
): ProcedureDocument | null {
  if (result.resolution === 'skip' || result.status === 'invalid') {
    return null;
  }

  const now = new Date().toISOString();
  const { item } = result;
  const existing = existingDocs.find((d) => d.id === item.id);

  if (result.resolution === 'new_revision' && existing) {
    const revVer = bumpDraftVersion(existing.version);
    const updated: ProcedureDocument = {
      ...existing,
      title: cleanStr(item.title),
      status: 'Em revisão',
      version: revVer,
      originUrl: item.originUrl,
      updatedAt: now,
      revisionToken: existing.revisionToken + 1,
      safetySummary: cleanStr(item.safetySummary),
      params: item.params.length > 0 ? item.params : existing.params,
      safetyItems:
        item.safetyItems.length > 0 ? item.safetyItems : existing.safetyItems,
      steps: item.steps.length > 0 ? item.steps : existing.steps,
    };
    updated.history = [
      createSnapshot(
        updated,
        `Nova revisão criada via importação PCM Direto (${item.originUrl}).`,
        false
      ),
      ...existing.history,
    ];
    return updated;
  }

  // Import as isolated draft copy (new code if conflict)
  const prefix =
    item.category === 'checklist'
      ? 'CHK-MNT'
      : item.category === 'seguranca'
        ? 'PROC-SEG'
        : 'PROC-EQP';
  const docId = existing ? generateNextCode(prefix, existingDocs) : item.id;
  const importedDoc: ProcedureDocument = {
    id: docId,
    category: item.category,
    status: 'Rascunho',
    version: item.version.includes('-draft')
      ? item.version
      : `${item.version}-draft`,
    title: existing ? `${cleanStr(item.title)} (Cópia PCM)` : cleanStr(item.title),
    author: cleanStr(item.author),
    originTemplate: 'PCM-DIRETO-JSON',
    originUrl: item.originUrl,
    subtitle: `Importado de PCM Direto · Origem: ${item.originUrl}`,
    createdAt: now,
    updatedAt: now,
    revisionToken: 1,
    isDemoData: true,
    safetySummary: cleanStr(item.safetySummary),
    params: item.params.map((p, i) => ({ ...p, id: `${docId}-p-${i + 1}` })),
    safetyItems: item.safetyItems.map((s, i) => ({
      ...s,
      id: `${docId}-s-${i + 1}`,
    })),
    steps: item.steps.map((s, i) => ({ ...s, id: `${docId}-st-${i + 1}` })),
    history: [],
  };
  importedDoc.history = [
    createSnapshot(
      importedDoc,
      `Cópia local importada do snapshot PCM Direto (${item.originUrl}).`,
      false
    ),
  ];
  return importedDoc;
}

export function createBackupPayload(params: {
  documents: ProcedureDocument[];
  templates: ProcedureTemplate[];
  preferences: AppPreferences;
}): LibraryBackupPayload {
  const revisionsCount = params.documents.reduce(
    (sum, d) => sum + d.history.length,
    0
  );
  return {
    app: 'Procedure Library',
    schemaVersion: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    counts: {
      documents: params.documents.length,
      templates: params.templates.length,
      revisions: revisionsCount,
    },
    documents: params.documents,
    templates: params.templates,
    preferences: params.preferences,
  };
}

export function parseAndValidateBackup(rawJson: string): {
  ok: boolean;
  payload?: LibraryBackupPayload;
  error?: string;
} {
  if (typeof rawJson !== 'string') {
    return {
      ok: false,
      error: 'O arquivo de backup está vazio.',
    };
  }

  if (getUtf8ByteLength(rawJson) > MAX_IMPORT_BYTES) {
    return {
      ok: false,
      error: 'O arquivo de backup excede o limite máximo de 5 MB para restauração local.',
    };
  }

  const sanitizedRaw = stripBom(rawJson);
  if (!sanitizedRaw.trim()) {
    return {
      ok: false,
      error: 'O arquivo de backup está vazio.',
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(sanitizedRaw);
  } catch {
    return {
      ok: false,
      error: 'Arquivo JSON inválido ou corrompido.',
    };
  }

  if (!isPlainObject(parsed) || hasUnsafeKeys(parsed)) {
    return {
      ok: false,
      error: 'Estrutura de backup inválida ou com chaves não permitidas.',
    };
  }

  const obj = parsed;
  if (obj.app !== 'Procedure Library') {
    return {
      ok: false,
      error: 'Este arquivo não é um backup válido do Procedure Library.',
    };
  }

  if (
    typeof obj.schemaVersion !== 'number' ||
    !Number.isInteger(obj.schemaVersion) ||
    obj.schemaVersion < 1 ||
    obj.schemaVersion > SCHEMA_VERSION
  ) {
    return {
      ok: false,
      error: `Versão de schema desconhecida ou incompatível (${String(obj.schemaVersion)}). Esperado v${SCHEMA_VERSION}.`,
    };
  }

  if (!Array.isArray(obj.documents) || !Array.isArray(obj.templates)) {
    return {
      ok: false,
      error: 'Listas obrigatórias "documents" ou "templates" ausentes no backup.',
    };
  }

  const sanitizedTemplates: ProcedureTemplate[] = [];
  const seenTemplateIds = new Set<string>();
  for (let i = 0; i < obj.templates.length; i++) {
    const rawTpl = obj.templates[i];
    if (
      !isPlainObject(rawTpl) ||
      typeof rawTpl.id !== 'string' ||
      !rawTpl.id.trim() ||
      typeof rawTpl.title !== 'string' ||
      !rawTpl.title.trim() ||
      typeof rawTpl.codePrefix !== 'string' ||
      !rawTpl.codePrefix.trim() ||
      !isValidCategory(rawTpl.category)
    ) {
      return {
        ok: false,
        error: `Modelo #${i + 1} no backup possui estrutura inválida.`,
      };
    }
    const tplId = cleanStr(rawTpl.id).trim();
    if (seenTemplateIds.has(tplId)) {
      return {
        ok: false,
        error: `ID de modelo duplicado no backup (${tplId}).`,
      };
    }
    seenTemplateIds.add(tplId);

    const pRes = validateAndSanitizeParams(rawTpl.params ?? [], `Modelo ${tplId}`);
    if (!pRes.ok) return { ok: false, error: pRes.error };
    const sRes = validateAndSanitizeSafetyItems(rawTpl.safetyItems ?? [], `Modelo ${tplId}`);
    if (!sRes.ok) return { ok: false, error: sRes.error };
    const stRes = validateAndSanitizeSteps(rawTpl.steps ?? [], `Modelo ${tplId}`);
    if (!stRes.ok) return { ok: false, error: stRes.error };

    sanitizedTemplates.push({
      id: tplId,
      codePrefix: cleanStr(rawTpl.codePrefix).trim(),
      category: rawTpl.category,
      title: cleanStr(rawTpl.title).trim(),
      description: cleanStr(rawTpl.description),
      blockLabel: cleanStr(rawTpl.blockLabel, '3 blocos padrão'),
      safetySummary: cleanStr(rawTpl.safetySummary),
      params: pRes.items,
      safetyItems: sRes.items,
      steps: stRes.items,
    });
  }

  const sanitizedDocs: ProcedureDocument[] = [];
  const seenDocIds = new Set<string>();
  for (let i = 0; i < obj.documents.length; i++) {
    const doc = obj.documents[i];
    if (
      !isPlainObject(doc) ||
      typeof doc.id !== 'string' ||
      !doc.id.trim() ||
      typeof doc.title !== 'string' ||
      !doc.title.trim() ||
      typeof doc.version !== 'string' ||
      !doc.version.trim() ||
      typeof doc.author !== 'string' ||
      !doc.author.trim() ||
      !isValidCategory(doc.category) ||
      !isValidStatus(doc.status) ||
      !Array.isArray(doc.steps) ||
      !Array.isArray(doc.history)
    ) {
      return {
        ok: false,
        error: `Documento #${i + 1} no backup possui estrutura incompleta ou inválida.`,
      };
    }

    const docId = cleanStr(doc.id).trim();
    if (seenDocIds.has(docId)) {
      return {
        ok: false,
        error: `ID de documento duplicado no backup (${docId}).`,
      };
    }
    seenDocIds.add(docId);

    const originTemplate =
      typeof doc.originTemplate === 'string' && doc.originTemplate.trim()
        ? cleanStr(doc.originTemplate).trim()
        : '';
    if (!originTemplate) {
      return {
        ok: false,
        error: `Documento ${docId} sem referência "originTemplate".`,
      };
    }
    if (
      originTemplate.startsWith('MOD-') &&
      !seenTemplateIds.has(originTemplate)
    ) {
      return {
        ok: false,
        error: `Referência órfã em ${docId}: modelo de origem "${originTemplate}" não existe no backup.`,
      };
    }

    let originUrl: string | undefined;
    if (doc.originUrl !== undefined) {
      if (typeof doc.originUrl !== 'string' || !isSafeReferenceUrl(doc.originUrl)) {
        return {
          ok: false,
          error: `Documento ${docId} contém URL de origem não confiável.`,
        };
      }
      originUrl = cleanStr(doc.originUrl).trim();
    }

    const pRes = validateAndSanitizeParams(doc.params ?? [], `Documento ${docId}`);
    if (!pRes.ok) return { ok: false, error: pRes.error };
    const sRes = validateAndSanitizeSafetyItems(doc.safetyItems ?? [], `Documento ${docId}`);
    if (!sRes.ok) return { ok: false, error: sRes.error };
    const stRes = validateAndSanitizeSteps(doc.steps, `Documento ${docId}`);
    if (!stRes.ok) return { ok: false, error: stRes.error };

    const sanitizedHistory: ProcedureSnapshot[] = [];
    for (let j = 0; j < doc.history.length; j++) {
      const snap = doc.history[j];
      if (
        !isPlainObject(snap) ||
        typeof snap.version !== 'string' ||
        !snap.version.trim() ||
        !isValidStatus(snap.status) ||
        !isValidCategory(snap.category) ||
        typeof snap.title !== 'string' ||
        !Array.isArray(snap.steps)
      ) {
        return {
          ok: false,
          error: `Revisão #${j + 1} do documento ${docId} possui estrutura inválida.`,
        };
      }
      const hpRes = validateAndSanitizeParams(snap.params ?? [], `Revisão ${snap.version} de ${docId}`);
      if (!hpRes.ok) return { ok: false, error: hpRes.error };
      const hsRes = validateAndSanitizeSafetyItems(snap.safetyItems ?? [], `Revisão ${snap.version} de ${docId}`);
      if (!hsRes.ok) return { ok: false, error: hsRes.error };
      const hstRes = validateAndSanitizeSteps(snap.steps, `Revisão ${snap.version} de ${docId}`);
      if (!hstRes.ok) return { ok: false, error: hstRes.error };

      const snapApproval = sanitizeApproval(snap.approval);
      sanitizedHistory.push({
        version: cleanStr(snap.version).trim(),
        status: snap.status,
        title: cleanStr(snap.title).trim(),
        author: cleanStr(snap.author, doc.author).trim(),
        category: snap.category,
        updatedAt:
          typeof snap.updatedAt === 'string' && snap.updatedAt.trim()
            ? cleanStr(snap.updatedAt).trim()
            : new Date().toISOString(),
        safetySummary: cleanStr(snap.safetySummary),
        params: hpRes.items,
        safetyItems: hsRes.items,
        steps: hstRes.items,
        changeSummary: cleanStr(snap.changeSummary, 'Snapshot restaurado do backup.'),
        immutable: Boolean(snap.immutable),
        ...(snapApproval ? { approval: snapApproval } : {}),
      });
    }

    const docApproval = sanitizeApproval(doc.lastApproval);
    sanitizedDocs.push({
      id: docId,
      category: doc.category,
      status: doc.status,
      version: cleanStr(doc.version).trim(),
      title: cleanStr(doc.title).trim(),
      author: cleanStr(doc.author).trim(),
      originTemplate,
      ...(originUrl ? { originUrl } : {}),
      ...(typeof doc.subtitle === 'string'
        ? { subtitle: cleanStr(doc.subtitle) }
        : {}),
      createdAt:
        typeof doc.createdAt === 'string' && doc.createdAt.trim()
          ? cleanStr(doc.createdAt).trim()
          : new Date().toISOString(),
      updatedAt:
        typeof doc.updatedAt === 'string' && doc.updatedAt.trim()
          ? cleanStr(doc.updatedAt).trim()
          : new Date().toISOString(),
      revisionToken:
        typeof doc.revisionToken === 'number' &&
        Number.isFinite(doc.revisionToken) &&
        doc.revisionToken >= 1
          ? Math.floor(doc.revisionToken)
          : 1,
      isDemoData: Boolean(doc.isDemoData),
      ...(typeof doc.checklistEnabled === 'boolean'
        ? { checklistEnabled: doc.checklistEnabled }
        : {}),
      safetySummary: cleanStr(doc.safetySummary),
      params: pRes.items,
      safetyItems: sRes.items,
      steps: stRes.items,
      history: sanitizedHistory,
      ...(docApproval ? { lastApproval: docApproval } : {}),
    });
  }

  const prefsObj = obj.preferences;
  if (
    !isPlainObject(prefsObj) ||
    typeof prefsObj.defaultAuthor !== 'string' ||
    !prefsObj.defaultAuthor.trim() ||
    !isValidLanguage(prefsObj.language) ||
    !isValidExportFormat(prefsObj.defaultExportFormat) ||
    !isValidTheme(prefsObj.theme)
  ) {
    return {
      ok: false,
      error: 'Preferências locais inválidas ou ausentes no backup.',
    };
  }

  const sanitizedFavorites = Array.isArray(prefsObj.favorites)
    ? Array.from(
        new Set(
          prefsObj.favorites
            .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
            .map((v) => cleanStr(v).trim())
        )
      ).slice(0, 200)
    : undefined;

  const sanitizedRecents = Array.isArray(prefsObj.recents)
    ? prefsObj.recents
        .filter(
          (item): item is { key: string; openedAt: string } =>
            isPlainObject(item) &&
            typeof item.key === 'string' &&
            item.key.trim().length > 0 &&
            isValidIsoDate(item.openedAt)
        )
        .map((item) => ({
          key: cleanStr(item.key).trim(),
          openedAt: cleanStr(item.openedAt).trim(),
        }))
        .slice(0, 50)
    : undefined;

  const sanitizedSavedFilters: SavedLibraryFilter[] | undefined = Array.isArray(
    prefsObj.savedFilters
  )
    ? prefsObj.savedFilters
        .filter((item): item is Record<string, unknown> => {
          if (!isPlainObject(item)) return false;
          const validCat = item.category === 'all' || isValidCategory(item.category);
          const validStatus = item.status === 'all' || isValidStatus(item.status);
          const validOrigin =
            item.origin === 'all' || item.origin === 'real' || item.origin === 'demo';
          const validSort =
            item.sortBy === 'updated-desc' ||
            item.sortBy === 'code-asc' ||
            item.sortBy === 'title-asc';
          return (
            typeof item.id === 'string' &&
            item.id.trim().length > 0 &&
            typeof item.name === 'string' &&
            item.name.trim().length > 0 &&
            validCat &&
            validStatus &&
            validOrigin &&
            validSort &&
            typeof item.onlyFavorites === 'boolean'
          );
        })
        .slice(0, 20)
        .map((item) => ({
          id: cleanStr(item.id).trim(),
          name: cleanStr(item.name).trim().slice(0, 60),
          category: item.category as 'all' | DocCategory,
          status: item.status as 'all' | DocStatus,
          origin: item.origin as 'all' | 'real' | 'demo',
          onlyFavorites: Boolean(item.onlyFavorites),
          sortBy: item.sortBy as 'updated-desc' | 'code-asc' | 'title-asc',
          ...(typeof item.query === 'string' && item.query.trim()
            ? { query: cleanStr(item.query).trim().slice(0, 120) }
            : {}),
        }))
    : undefined;

  const sanitizedPrefs: AppPreferences = {
    id: 'default',
    defaultAuthor: cleanStr(prefsObj.defaultAuthor).trim(),
    language: prefsObj.language,
    defaultExportFormat: prefsObj.defaultExportFormat,
    theme: prefsObj.theme,
    updatedAt: isValidIsoDate(prefsObj.updatedAt)
      ? cleanStr(prefsObj.updatedAt).trim()
      : new Date().toISOString(),
    ...(sanitizedFavorites ? { favorites: sanitizedFavorites } : {}),
    ...(sanitizedRecents ? { recents: sanitizedRecents } : {}),
    ...(sanitizedSavedFilters ? { savedFilters: sanitizedSavedFilters } : {}),
  };

  const revisionsCount = sanitizedDocs.reduce(
    (acc, d) => acc + d.history.length,
    0
  );

  // Legacy files without a counts section remain readable.
  if (obj.counts !== undefined) {
    const totals = obj.counts;
    if (!isPlainObject(totals) || totals.documents !== sanitizedDocs.length ||
        totals.templates !== sanitizedTemplates.length || totals.revisions !== revisionsCount) {
      return { ok: false, error: 'Os totais do backup não conferem com os documentos, modelos ou revisões. Confira o arquivo original antes de restaurar.' };
    }
  }

  return {
    ok: true,
    payload: {
      app: 'Procedure Library',
      schemaVersion: obj.schemaVersion,
      exportedAt:
        typeof obj.exportedAt === 'string' && obj.exportedAt.trim()
          ? cleanStr(obj.exportedAt).trim()
          : new Date().toISOString(),
      counts: {
        documents: sanitizedDocs.length,
        templates: sanitizedTemplates.length,
        revisions: revisionsCount,
      },
      documents: sanitizedDocs,
      templates: sanitizedTemplates,
      preferences: sanitizedPrefs,
    },
  };
}

export function validateBackupForExport(
  payload: LibraryBackupPayload
): { ok: true; json: string; payload: LibraryBackupPayload } | { ok: false; error: string } {
  let json: string;
  try {
    json = JSON.stringify(payload);
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? `Falha ao serializar o backup: ${err.message}`
          : 'Falha ao serializar o backup em JSON.',
    };
  }
  const validation = parseAndValidateBackup(json);
  if (!validation.ok || !validation.payload) {
    return {
      ok: false,
      error: validation.error ?? 'Backup gerado falhou na validação de restauração.',
    };
  }
  return { ok: true, json, payload: validation.payload };
}

function computeDocFingerprint(doc: ProcedureDocument): string {
  return JSON.stringify({
    id: doc.id,
    category: doc.category,
    status: doc.status,
    version: doc.version,
    title: doc.title,
    author: doc.author,
    safetySummary: doc.safetySummary,
    params: doc.params,
    safetyItems: doc.safetyItems,
    steps: doc.steps,
    checklistEnabled: Boolean(doc.checklistEnabled),
  });
}

export interface BackupComparisonSummary {
  newDocs: number;
  matchingDocs: number;
  identicalDocs: number;
  divergentDocs: number;
  localOnlyDocs: number;
  newTemplates: number;
  matchingTemplates: number;
  matchingDocIds: string[];
}

export function analyzeBackupAgainstLocal(
  payload: LibraryBackupPayload,
  localDocs: ProcedureDocument[],
  localTemplates: ProcedureTemplate[]
): BackupComparisonSummary {
  const localDocMap = new Map(localDocs.map((d) => [d.id, d]));
  const localTemplateIds = new Set(localTemplates.map((t) => t.id));
  const backupDocIds = new Set(payload.documents.map((d) => d.id));

  const matchingDocIds: string[] = [];
  let identicalDocs = 0;
  let divergentDocs = 0;
  for (const incoming of payload.documents) {
    const existing = localDocMap.get(incoming.id);
    if (existing) {
      matchingDocIds.push(incoming.id);
      if (computeDocFingerprint(existing) === computeDocFingerprint(incoming)) {
        identicalDocs += 1;
      } else {
        divergentDocs += 1;
      }
    }
  }
  const newDocs = payload.documents.length - matchingDocIds.length;
  const localOnlyDocs = localDocs.filter((d) => !backupDocIds.has(d.id)).length;
  const newTemplates = payload.templates.filter(
    (t) => !localTemplateIds.has(t.id)
  ).length;
  const matchingTemplates = payload.templates.length - newTemplates;

  return {
    newDocs,
    matchingDocs: matchingDocIds.length,
    identicalDocs,
    divergentDocs,
    localOnlyDocs,
    newTemplates,
    matchingTemplates,
    matchingDocIds,
  };
}

export function mergeBackupWithLocal(params: {
  payload: LibraryBackupPayload;
  localDocs: ProcedureDocument[];
  localTemplates: ProcedureTemplate[];
  localPreferences: AppPreferences;
  duplicateConflicts?: boolean;
}): {
  merged: LibraryBackupPayload;
  addedDocs: number;
  copiedConflicts: number;
  addedTemplates: number;
} {
  const { payload, localDocs, localTemplates, localPreferences } = params;
  const duplicateConflicts = Boolean(params.duplicateConflicts);

  const nextTemplates = [...localTemplates];
  const tplIds = new Set(localTemplates.map((t) => t.id));
  let addedTemplates = 0;
  for (const tpl of payload.templates) {
    if (!tplIds.has(tpl.id)) {
      nextTemplates.push(tpl);
      tplIds.add(tpl.id);
      addedTemplates += 1;
    }
  }

  const nextDocs = [...localDocs];
  const docIds = new Set(localDocs.map((d) => d.id));
  let addedDocs = 0;
  let copiedConflicts = 0;

  for (const incoming of payload.documents) {
    if (!docIds.has(incoming.id)) {
      nextDocs.push(incoming);
      docIds.add(incoming.id);
      addedDocs += 1;
    } else if (duplicateConflicts) {
      const prefix =
        incoming.category === 'checklist'
          ? 'CHK-MNT'
          : incoming.category === 'seguranca'
            ? 'PROC-SEG'
            : 'PROC-EQP';
      const copyId = generateNextCode(prefix, nextDocs);
      const copyDoc: ProcedureDocument = {
        ...incoming,
        id: copyId,
        status: 'Rascunho',
        version: incoming.version.includes('-draft')
          ? incoming.version
          : `${incoming.version}-draft`,
        title: `${incoming.title} (Cópia Backup)`,
        originTemplate: incoming.id,
        revisionToken: 1,
        params: incoming.params.map((p, i) => ({ ...p, id: `${copyId}-p-${i + 1}` })),
        safetyItems: incoming.safetyItems.map((s, i) => ({
          ...s,
          id: `${copyId}-s-${i + 1}`,
        })),
        steps: incoming.steps.map((s, i) => ({ ...s, id: `${copyId}-st-${i + 1}` })),
        history: [
          createSnapshot(
            {
              ...incoming,
              id: copyId,
              status: 'Rascunho',
              title: `${incoming.title} (Cópia Backup)`,
            },
            `Mesclado como cópia isolada de ${incoming.id} (${incoming.version}) a partir de backup JSON.`,
            false
          ),
          ...incoming.history,
        ],
      };
      delete copyDoc.lastApproval;
      nextDocs.push(copyDoc);
      docIds.add(copyId);
      copiedConflicts += 1;
    }
  }

  const revisionsCount = nextDocs.reduce((sum, d) => sum + d.history.length, 0);
  return {
    merged: {
      app: 'Procedure Library',
      schemaVersion: SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      counts: {
        documents: nextDocs.length,
        templates: nextTemplates.length,
        revisions: revisionsCount,
      },
      documents: nextDocs,
      templates: nextTemplates,
      preferences: localPreferences,
    },
    addedDocs,
    copiedConflicts,
    addedTemplates,
  };
}
