export type DocCategory = 'ficha' | 'checklist' | 'seguranca';

export type DocStatus = 'Publicado' | 'Em revisão' | 'Rascunho' | 'Arquivado';

export type ExportFormat = 'docx' | 'pdf' | 'md';

export type AppLanguage = 'pt-BR' | 'en';

export interface DocParam {
  id: string;
  label: string;
  value: string;
}

export interface DocSafetyItem {
  id: string;
  label: string;
  text: string;
}

export interface DocStep {
  id: string;
  title: string;
  detail: string;
  checked?: boolean;
  note?: string;
}

export type ApprovalDecision = 'Aprovado localmente' | 'Ajustes solicitados';

export interface LocalApprovalRecord {
  reviewer: string;
  decision: ApprovalDecision;
  comment: string;
  decidedAt: string; // ISO string
}

export interface ProcedureSnapshot {
  version: string;
  status: DocStatus;
  title: string;
  author: string;
  category: DocCategory;
  updatedAt: string; // ISO string
  safetySummary: string;
  params: DocParam[];
  safetyItems: DocSafetyItem[];
  steps: DocStep[];
  changeSummary: string;
  immutable: boolean;
  approval?: LocalApprovalRecord;
}

export interface ProcedureDocument {
  id: string; // e.g. PROC-EQP-042
  category: DocCategory;
  status: DocStatus;
  version: string; // e.g. v1.0, v1.1-rev, v1.2-draft
  title: string;
  author: string;
  originTemplate: string; // e.g. MOD-EQP-01 or PCM-DIRETO-XML
  originUrl?: string;
  subtitle?: string;
  createdAt: string; // ISO string
  updatedAt: string; // ISO string
  revisionToken: number; // Incremented on every save for conflict detection
  isDemoData: boolean;
  checklistEnabled?: boolean;
  safetySummary: string;
  params: DocParam[];
  safetyItems: DocSafetyItem[];
  steps: DocStep[];
  history: ProcedureSnapshot[];
  lastApproval?: LocalApprovalRecord;
}

export interface ProcedureTemplate {
  id: string; // e.g. MOD-EQP-01
  codePrefix: string; // e.g. PROC-EQP
  category: DocCategory;
  title: string;
  description: string;
  blockLabel: string;
  safetySummary: string;
  params: DocParam[];
  safetyItems: DocSafetyItem[];
  steps: DocStep[];
}

export type ThemeMode = 'light' | 'dark' | 'system';

export interface RecentItemEntry {
  key: string; // e.g. 'doc:PROC-EQP-001', 'pcm:PCM-MAN-001', 'tpl:MOD-EQP-01'
  openedAt: string; // ISO string
}

export interface SavedLibraryFilter {
  id: string;
  name: string;
  category: 'all' | DocCategory;
  status: 'all' | DocStatus;
  origin: 'all' | 'real' | 'demo';
  onlyFavorites: boolean;
  sortBy: 'updated-desc' | 'code-asc' | 'title-asc';
  query?: string;
}

export interface AppPreferences {
  id: 'default';
  defaultAuthor: string;
  language: AppLanguage;
  defaultExportFormat: ExportFormat;
  theme: ThemeMode;
  updatedAt: string;
  favorites?: string[];
  recents?: RecentItemEntry[];
  savedFilters?: SavedLibraryFilter[];
}

export interface PcmDiretoSnapshotItem {
  id: string;
  version: string;
  title: string;
  category: DocCategory;
  originUrl: string;
  formats: Array<'MD' | 'PDF' | 'DOCX'>;
  author: string;
  safetySummary: string;
  params: DocParam[];
  safetyItems: DocSafetyItem[];
  steps: DocStep[];
}

export interface PcmDiretoSnapshot {
  source: 'PCM Direto';
  snapshotName: string;
  exportedAt: string;
  schemaVersion: number;
  items: PcmDiretoSnapshotItem[];
}

export interface ImportValidationResult {
  item: PcmDiretoSnapshotItem;
  status: 'compatible' | 'conflict' | 'duplicate' | 'invalid';
  reason: string;
  existingDocVersion?: string;
  existingDocStatus?: DocStatus;
  resolution: 'skip' | 'copy' | 'new_revision';
}

export interface LibraryBackupPayload {
  app: 'Procedure Library';
  schemaVersion: number;
  exportedAt: string;
  counts: {
    documents: number;
    templates: number;
    revisions: number;
  };
  documents: ProcedureDocument[];
  templates: ProcedureTemplate[];
  preferences: AppPreferences;
}

export interface StepDiffEntry {
  kind: 'same' | 'added' | 'removed' | 'modified';
  stepId: string;
  before?: DocStep;
  after?: DocStep;
  indexLabel: string;
  movedFrom?: number;
  movedTo?: number;
}

export interface ParamDiffEntry {
  kind: 'same' | 'added' | 'removed' | 'modified';
  paramId: string;
  before?: DocParam;
  after?: DocParam;
}

export interface SafetyDiffEntry {
  kind: 'same' | 'added' | 'removed' | 'modified';
  itemId: string;
  before?: DocSafetyItem;
  after?: DocSafetyItem;
}

export interface DocumentDiff {
  leftVersion: string;
  rightVersion: string;
  titleChanged: boolean;
  authorChanged: boolean;
  safetyChanged: boolean;
  paramsChanged?: boolean;
  safetyItemsChanged?: boolean;
  stepOrderChanged?: boolean;
  params?: ParamDiffEntry[];
  safetyItems?: SafetyDiffEntry[];
  steps: StepDiffEntry[];
}
