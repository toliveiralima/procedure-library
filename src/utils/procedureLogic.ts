import type {
  ApprovalDecision,
  DocCategory,
  DocStatus,
  DocStep,
  DocumentDiff,
  LocalApprovalRecord,
  ParamDiffEntry,
  ProcedureDocument,
  ProcedureSnapshot,
  ProcedureTemplate,
  SafetyDiffEntry,
  StepDiffEntry,
} from '../types/procedure.ts';

export function formatPtBrDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
}

export function formatPtBrDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function getCategoryLabel(category: DocCategory): string {
  switch (category) {
    case 'ficha':
      return 'Ficha de equipamento';
    case 'checklist':
      return 'Checklist';
    case 'seguranca':
      return 'Segurança operacional';
  }
}

export function isChecklistActive(
  doc: Pick<ProcedureDocument, 'category' | 'checklistEnabled'>
): boolean {
  return doc.category === 'checklist' || Boolean(doc.checklistEnabled);
}

export function stripUnsafeControlChars(value: string): string {
  // Strip ASCII control chars (including XML-invalid 0x00-0x08, 0x0B, 0x0C, 0x0E-0x1F, 0x7F) while preserving \t, \n, \r
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');
}

export function isSafeReferenceUrl(url: string): boolean {
  const cleaned = stripUnsafeControlChars(url).trim();
  if (!cleaned) return false;
  const compact = cleaned.replace(/[\s]+/g, '').toLowerCase();
  if (
    compact.startsWith('javascript:') ||
    compact.startsWith('data:') ||
    compact.startsWith('vbscript:') ||
    compact.startsWith('file:')
  ) {
    return false;
  }
  return true;
}

export function generateId(prefix = 'id'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function generateNextCode(
  prefix: string,
  existingDocs: Pick<ProcedureDocument, 'id'>[]
): string {
  const regex = new RegExp(`^${prefix}-(\\d+)$`);
  let maxNum = 0;
  for (const doc of existingDocs) {
    const match = doc.id.match(regex);
    if (match) {
      const n = Number.parseInt(match[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }
  const next = String(maxNum + 1).padStart(3, '0');
  return `${prefix}-${next}`;
}

export function cloneSteps(steps: DocStep[]): DocStep[] {
  return steps.map((s) => ({ ...s }));
}

export function createSnapshot(
  doc: ProcedureDocument,
  changeSummary: string,
  immutable: boolean,
  approval?: LocalApprovalRecord
): ProcedureSnapshot {
  return {
    version: doc.version,
    status: doc.status,
    title: doc.title,
    author: doc.author,
    category: doc.category,
    updatedAt: doc.updatedAt,
    safetySummary: doc.safetySummary,
    params: doc.params.map((p) => ({ ...p })),
    safetyItems: doc.safetyItems.map((s) => ({ ...s })),
    steps: cloneSteps(doc.steps),
    changeSummary,
    immutable,
    ...(approval ? { approval } : {}),
  };
}

export function recordLocalApproval(
  doc: ProcedureDocument,
  input: {
    reviewer: string;
    decision: ApprovalDecision;
    comment: string;
  }
): ProcedureDocument {
  const now = new Date().toISOString();
  const cleanReviewer = stripUnsafeControlChars(input.reviewer).trim() || doc.author;
  const cleanComment = stripUnsafeControlChars(input.comment).trim();
  const approval: LocalApprovalRecord = {
    reviewer: cleanReviewer,
    decision: input.decision,
    comment: cleanComment,
    decidedAt: now,
  };
  const nextStatus: DocStatus =
    input.decision === 'Ajustes solicitados' && doc.status !== 'Publicado'
      ? 'Em revisão'
      : doc.status;
  const nextDoc: ProcedureDocument = {
    ...doc,
    status: nextStatus,
    updatedAt: now,
    revisionToken: doc.revisionToken + 1,
    lastApproval: approval,
  };
  const summary = cleanComment
    ? `${input.decision} por ${cleanReviewer}: ${cleanComment}`
    : `${input.decision} por ${cleanReviewer} (registro local declarado).`;
  const snap = createSnapshot(
    nextDoc,
    summary,
    doc.status === 'Publicado',
    approval
  );
  return {
    ...nextDoc,
    history: [snap, ...doc.history],
  };
}

export function parseVersionNumbers(version: string): {
  major: number;
  minor: number;
} {
  const match = version.match(/(?:^|\D)(\d+)\.(\d+)/);
  if (!match) return { major: 1, minor: 0 };
  return {
    major: Number.parseInt(match[1], 10),
    minor: Number.parseInt(match[2], 10),
  };
}

export function bumpDraftVersion(currentVersion: string): string {
  const { major, minor } = parseVersionNumbers(currentVersion);
  if (currentVersion.includes('-draft') || currentVersion.includes('-rev')) {
    return currentVersion;
  }
  return `v${major}.${minor + 1}-draft`;
}

export function bumpPublishedVersion(currentVersion: string): string {
  const { major, minor } = parseVersionNumbers(currentVersion);
  if (currentVersion.includes('-draft') || currentVersion.includes('-rev')) {
    return `v${major}.${minor}`;
  }
  return `v${major}.${minor}`;
}

export function createDocumentFromTemplate(
  template: ProcedureTemplate,
  existingDocs: Pick<ProcedureDocument, 'id'>[],
  defaultAuthor: string
): ProcedureDocument {
  const now = new Date().toISOString();
  const id = generateNextCode(template.codePrefix, existingDocs);
  const baseDoc: ProcedureDocument = {
    id,
    category: template.category,
    status: 'Rascunho',
    version: 'v1.0-draft',
    title: `${template.title}: Novo Procedimento`,
    author: defaultAuthor || 'Autor local não informado',
    originTemplate: template.id,
    createdAt: now,
    updatedAt: now,
    revisionToken: 1,
    isDemoData: false,
    safetySummary: template.safetySummary,
    params: template.params.map((p, i) => ({
      ...p,
      id: `${id}-p-${i + 1}`,
    })),
    safetyItems: template.safetyItems.map((s, i) => ({
      ...s,
      id: `${id}-s-${i + 1}`,
    })),
    steps: template.steps.map((s, i) => ({
      ...s,
      id: `${id}-st-${i + 1}`,
    })),
    history: [],
  };
  baseDoc.history = [
    createSnapshot(
      baseDoc,
      `Rascunho criado a partir do modelo ${template.id} (${template.title}).`,
      false
    ),
  ];
  return baseDoc;
}

export function duplicateDocument(
  source: ProcedureDocument,
  existingDocs: Pick<ProcedureDocument, 'id'>[],
  defaultAuthor?: string
): ProcedureDocument {
  const prefix =
    source.category === 'checklist'
      ? 'CHK-MNT'
      : source.category === 'seguranca'
        ? 'PROC-SEG'
        : 'PROC-EQP';
  const id = generateNextCode(prefix, existingDocs);
  const now = new Date().toISOString();
  const copy: ProcedureDocument = {
    ...source,
    id,
    status: 'Rascunho',
    version: 'v1.0-draft',
    title: `${source.title} (Cópia)`,
    author: defaultAuthor || source.author,
    originTemplate: source.id,
    createdAt: now,
    updatedAt: now,
    revisionToken: 1,
    isDemoData: source.isDemoData,
    params: source.params.map((p, i) => ({ ...p, id: `${id}-p-${i + 1}` })),
    safetyItems: source.safetyItems.map((s, i) => ({
      ...s,
      id: `${id}-s-${i + 1}`,
    })),
    steps: source.steps.map((s, i) => ({ ...s, id: `${id}-st-${i + 1}` })),
    history: [],
    lastApproval: undefined,
  };
  delete copy.lastApproval;
  copy.history = [
    createSnapshot(
      copy,
      `Duplicado localmente a partir de ${source.id} (${source.version}).`,
      false
    ),
  ];
  return copy;
}

export function saveDraftDocument(
  doc: ProcedureDocument,
  summary = 'Rascunho atualizado localmente.'
): ProcedureDocument {
  const now = new Date().toISOString();
  const nextDoc: ProcedureDocument = {
    ...doc,
    updatedAt: now,
    revisionToken: doc.revisionToken + 1,
    version:
      doc.status === 'Publicado' ? bumpDraftVersion(doc.version) : doc.version,
    status: doc.status === 'Publicado' ? 'Rascunho' : doc.status,
  };
  delete nextDoc.lastApproval;
  const snap = createSnapshot(nextDoc, summary, false);
  const existingIdx = nextDoc.history.findIndex(
    (h) => h.version === nextDoc.version && !h.immutable
  );
  const history = [...nextDoc.history];
  if (existingIdx >= 0) {
    history[existingIdx] = snap;
  } else {
    history.unshift(snap);
  }
  return { ...nextDoc, history };
}

export function publishDocumentLocally(
  doc: ProcedureDocument,
  summary = 'Publicação local explícita (versão imutável).'
): ProcedureDocument {
  const now = new Date().toISOString();
  const publishedVersion = bumpPublishedVersion(doc.version);
  const nextDoc: ProcedureDocument = {
    ...doc,
    status: 'Publicado',
    version: publishedVersion,
    updatedAt: now,
    revisionToken: doc.revisionToken + 1,
  };
  const immutableSnap = createSnapshot(nextDoc, summary, true);
  // Keep all previously immutable published versions intact
  const history = [
    immutableSnap,
    ...doc.history.filter(
      (h) => h.immutable || h.version !== publishedVersion
    ),
  ];
  return { ...nextDoc, history };
}

export function revertDocumentToDraft(
  doc: ProcedureDocument,
  summary = 'Revertido localmente para Rascunho (versão publicada preservada no histórico).'
): ProcedureDocument {
  const now = new Date().toISOString();
  const draftVersion =
    doc.status === 'Publicado' ? bumpDraftVersion(doc.version) : doc.version;
  const nextDoc: ProcedureDocument = {
    ...doc,
    status: 'Rascunho',
    version: draftVersion,
    updatedAt: now,
    revisionToken: doc.revisionToken + 1,
  };
  delete nextDoc.lastApproval;
  const snap = createSnapshot(nextDoc, summary, false);
  return {
    ...nextDoc,
    history: [snap, ...doc.history],
  };
}

export function restoreSnapshotAsNewRevision(
  doc: ProcedureDocument,
  snapshot: ProcedureSnapshot,
  author?: string
): ProcedureDocument {
  const now = new Date().toISOString();
  const candidates = [doc.version, ...doc.history.map((h) => h.version)];
  let maxMajor = 1;
  let maxMinor = 0;
  for (const v of candidates) {
    const parsed = parseVersionNumbers(v);
    if (
      parsed.major > maxMajor ||
      (parsed.major === maxMajor && parsed.minor > maxMinor)
    ) {
      maxMajor = parsed.major;
      maxMinor = parsed.minor;
    }
  }
  const nextVersion = `v${maxMajor}.${maxMinor + 1}-rev`;
  const nextDoc: ProcedureDocument = {
    ...doc,
    status: 'Em revisão',
    version: nextVersion,
    title: snapshot.title,
    author: author?.trim() || snapshot.author || doc.author,
    category: snapshot.category,
    safetySummary: snapshot.safetySummary,
    params: snapshot.params.map((p) => ({ ...p })),
    safetyItems: snapshot.safetyItems.map((s) => ({ ...s })),
    steps: cloneSteps(snapshot.steps),
    updatedAt: now,
    revisionToken: doc.revisionToken + 1,
  };
  delete nextDoc.lastApproval;
  const restoredSnap = createSnapshot(
    nextDoc,
    `Restaurado de forma não destrutiva a partir de ${snapshot.version} (versões anteriores preservadas).`,
    false
  );
  // Preserve current head if not already present in history (e.g. if mutated outside snapshot creation)
  const hasCurrentHead = doc.history.some(
    (h) => h.version === doc.version && h.updatedAt === doc.updatedAt
  );
  const preservedHistory = hasCurrentHead
    ? doc.history
    : [
        createSnapshot(
          doc,
          `Estado anterior preservado antes da restauração de ${snapshot.version}.`,
          doc.status === 'Publicado'
        ),
        ...doc.history,
      ];
  return {
    ...nextDoc,
    history: [restoredSnap, ...preservedHistory],
  };
}

export function createNewRevisionFromPublished(
  doc: ProcedureDocument,
  author?: string
): ProcedureDocument {
  const now = new Date().toISOString();
  const { major, minor } = parseVersionNumbers(doc.version);
  const revVersion = `v${major}.${minor + 1}-rev`;
  const nextDoc: ProcedureDocument = {
    ...doc,
    status: 'Em revisão',
    version: revVersion,
    author: author || doc.author,
    updatedAt: now,
    revisionToken: doc.revisionToken + 1,
  };
  delete nextDoc.lastApproval;
  const snap = createSnapshot(
    nextDoc,
    `Nova revisão aberta a partir de ${doc.version} (versão publicada preservada).`,
    false
  );
  return {
    ...nextDoc,
    history: [snap, ...doc.history],
  };
}

export function archiveDocument(
  doc: ProcedureDocument,
  summary = 'Documento marcado como Arquivado no acervo local.'
): ProcedureDocument {
  const now = new Date().toISOString();
  const nextDoc: ProcedureDocument = {
    ...doc,
    status: 'Arquivado',
    updatedAt: now,
    revisionToken: doc.revisionToken + 1,
  };
  const snap = createSnapshot(nextDoc, summary, doc.status === 'Publicado');
  return {
    ...nextDoc,
    history: [snap, ...doc.history],
  };
}

export function reorderSteps(
  steps: DocStep[],
  index: number,
  direction: -1 | 1
): DocStep[] {
  const target = index + direction;
  if (target < 0 || target >= steps.length) return steps;
  const next = [...steps];
  const [moved] = next.splice(index, 1);
  next.splice(target, 0, moved);
  return next;
}

export function filterDocuments(
  docs: ProcedureDocument[],
  options: {
    query?: string;
    category?: 'all' | DocCategory;
    status?: 'all' | DocStatus;
  }
): ProcedureDocument[] {
  const q = searchKey((options.query ?? '').trim());
  const category = options.category ?? 'all';
  const status = options.status ?? 'all';

  return docs.filter((doc) => {
    if (category !== 'all' && doc.category !== category) return false;
    if (status !== 'all' && doc.status !== status) return false;
    if (!q) return true;

    const haystack = searchKey([
      doc.id,
      doc.title,
      doc.author,
      doc.version,
      doc.status,
      doc.originTemplate,
      getCategoryLabel(doc.category),
      ...doc.params.map((p) => `${p.label} ${p.value}`),
      ...doc.steps.map((s) => `${s.title} ${s.detail}`),
    ]
      .join(' '));

    return haystack.includes(q);
  });
}

export function findComparisonPair(doc: ProcedureDocument): {
  baseline: ProcedureSnapshot | null;
  current: ProcedureSnapshot;
} {
  const currentSnap = createSnapshot(
    doc,
    'Versão atual no acervo local',
    doc.status === 'Publicado'
  );
  // Look for latest immutable published snapshot older than current or different version
  const publishedSnapshots = doc.history.filter(
    (h) => h.immutable && h.version !== doc.version
  );
  if (publishedSnapshots.length > 0) {
    return { baseline: publishedSnapshots[0], current: currentSnap };
  }
  const olderSnapshots = doc.history.filter((h) => h.version !== doc.version);
  if (olderSnapshots.length > 0) {
    return { baseline: olderSnapshots[0], current: currentSnap };
  }
  return { baseline: null, current: currentSnap };
}

export function computeDocumentDiff(
  baseline: ProcedureSnapshot | null,
  current: ProcedureSnapshot
): DocumentDiff {
  if (!baseline) {
    return {
      leftVersion: current.version,
      rightVersion: 'Sem revisão aberta',
      titleChanged: false,
      authorChanged: false,
      safetyChanged: false,
      paramsChanged: false,
      safetyItemsChanged: false,
      params: current.params.map((param) => ({
        kind: 'same',
        paramId: param.id,
        before: param,
        after: param,
      })),
      safetyItems: current.safetyItems.map((item) => ({
        kind: 'same',
        itemId: item.id,
        before: item,
        after: item,
      })),
      steps: current.steps.map((step, i) => ({
        kind: 'same',
        stepId: step.id,
        before: step,
        after: step,
        indexLabel: `Etapa ${String(i + 1).padStart(2, '0')}`,
      })),
    };
  }

  const diffParams: ParamDiffEntry[] = [];
  const beforeParams = new Map(baseline.params.map((p) => [p.id, p]));
  const afterParams = new Map(current.params.map((p) => [p.id, p]));
  const seenParams = new Set<string>();
  for (const bp of baseline.params) {
    seenParams.add(bp.id);
    const ap = afterParams.get(bp.id);
    if (!ap) {
      diffParams.push({ kind: 'removed', paramId: bp.id, before: bp });
    } else if (ap.label !== bp.label || ap.value !== bp.value) {
      diffParams.push({ kind: 'modified', paramId: bp.id, before: bp, after: ap });
    } else {
      diffParams.push({ kind: 'same', paramId: bp.id, before: bp, after: ap });
    }
  }
  for (const ap of current.params) {
    if (!seenParams.has(ap.id) && !beforeParams.has(ap.id)) {
      diffParams.push({ kind: 'added', paramId: ap.id, after: ap });
    }
  }

  const diffSafety: SafetyDiffEntry[] = [];
  const beforeSafety = new Map(baseline.safetyItems.map((s) => [s.id, s]));
  const afterSafety = new Map(current.safetyItems.map((s) => [s.id, s]));
  const seenSafety = new Set<string>();
  for (const bs of baseline.safetyItems) {
    seenSafety.add(bs.id);
    const as = afterSafety.get(bs.id);
    if (!as) {
      diffSafety.push({ kind: 'removed', itemId: bs.id, before: bs });
    } else if (as.label !== bs.label || as.text !== bs.text) {
      diffSafety.push({ kind: 'modified', itemId: bs.id, before: bs, after: as });
    } else {
      diffSafety.push({ kind: 'same', itemId: bs.id, before: bs, after: as });
    }
  }
  for (const as of current.safetyItems) {
    if (!seenSafety.has(as.id) && !beforeSafety.has(as.id)) {
      diffSafety.push({ kind: 'added', itemId: as.id, after: as });
    }
  }

  const diffSteps: StepDiffEntry[] = [];
  const beforeMap = new Map(baseline.steps.map((s, i) => [s.id, { s, i }]));
  const afterMap = new Map(current.steps.map((s, i) => [s.id, { s, i }]));
  const seen = new Set<string>();

  let stepOrderChanged = false;
  const commonBeforeOrder = baseline.steps
    .map((s) => s.id)
    .filter((id) => afterMap.has(id));
  const commonAfterOrder = current.steps
    .map((s) => s.id)
    .filter((id) => beforeMap.has(id));
  if (
    commonBeforeOrder.length === commonAfterOrder.length &&
    commonBeforeOrder.some((id, idx) => id !== commonAfterOrder[idx])
  ) {
    stepOrderChanged = true;
  }

  baseline.steps.forEach((bStep, i) => {
    seen.add(bStep.id);
    const match = afterMap.get(bStep.id);
    const indexLabel = `Etapa ${String(i + 1).padStart(2, '0')}`;
    if (!match) {
      diffSteps.push({
        kind: 'removed',
        stepId: bStep.id,
        before: bStep,
        indexLabel,
      });
    } else {
      const movedMeta =
        stepOrderChanged && match.i !== i
          ? { movedFrom: i + 1, movedTo: match.i + 1 }
          : {};
      if (
        match.s.title !== bStep.title ||
        match.s.detail !== bStep.detail ||
        (match.s.note ?? '') !== (bStep.note ?? '')
      ) {
        diffSteps.push({
          kind: 'modified',
          stepId: bStep.id,
          before: bStep,
          after: match.s,
          indexLabel,
          ...movedMeta,
        });
      } else {
        diffSteps.push({
          kind: 'same',
          stepId: bStep.id,
          before: bStep,
          after: match.s,
          indexLabel,
          ...movedMeta,
        });
      }
    }
  });

  current.steps.forEach((aStep, i) => {
    if (!seen.has(aStep.id) && !beforeMap.has(aStep.id)) {
      diffSteps.push({
        kind: 'added',
        stepId: aStep.id,
        after: aStep,
        indexLabel: `Etapa ${String(i + 1).padStart(2, '0')}`,
      });
    }
  });

  return {
    leftVersion: baseline.version,
    rightVersion: current.version,
    titleChanged: baseline.title !== current.title,
    authorChanged: baseline.author !== current.author,
    safetyChanged: baseline.safetySummary !== current.safetySummary,
    paramsChanged: diffParams.some((p) => p.kind !== 'same'),
    safetyItemsChanged: diffSafety.some((s) => s.kind !== 'same'),
    stepOrderChanged,
    params: diffParams,
    safetyItems: diffSafety,
    steps: diffSteps,
  };
}

export function detectVersionConflict(
  localRevisionToken: number,
  storedRevisionToken: number
): boolean {
  return storedRevisionToken > localRevisionToken;
}

// Apenas para busca livre. Preserve a grafia original nos registros e nas exportações.
function searchKey(value: string): string {
  return value.toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u2010-\u2014\u2212]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
}
