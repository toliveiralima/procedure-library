import {
  AlertCircle,
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BadgeCheck,
  Check,
  CheckSquare,
  CloudOff,
  Copy,
  Download,
  FileText,
  Lock,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { ConfirmDialog } from '../components/ConfirmDialog.tsx';
import { ExportModal } from '../components/ExportModal.tsx';
import { StatusBadge } from '../components/StatusBadge.tsx';
import { useLibrary } from '../context/LibraryContext.tsx';
import type {
  DocParam,
  DocStep,
  ProcedureDocument,
} from '../types/procedure.ts';
import {
  archiveDocument,
  detectVersionConflict,
  duplicateDocument,
  formatPtBrDateTime,
  generateId,
  isChecklistActive,
  publishDocumentLocally,
  reorderSteps,
  revertDocumentToDraft,
  saveDraftDocument,
} from '../utils/procedureLogic.ts';

interface ValidationErrorItem {
  fieldId: string;
  message: string;
}

export function EditorPage() {
  const { docId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const {
    documents,
    preferences,
    saveDoc,
    showToast,
    loading,
    isOnline,
    lastDbChange,
    setHasUnsavedDrafts,
  } = useLibrary();

  const targetId = docId
    ? decodeURIComponent(docId)
    : documents.find((d) => d.id === 'CHK-MNT-019')?.id ??
      documents.find((d) => d.status === 'Em revisão' || d.status === 'Rascunho')
        ?.id ??
      documents[0]?.id;

  const sourceDoc = documents.find((d) => d.id === targetId);
  const fromState = (location.state as { from?: string } | null)?.from;

  const backTarget =
    fromState === 'overview'
      ? { to: '/', label: 'Voltar para Visão geral' }
      : fromState === 'revisoes'
        ? { to: '/revisoes', label: 'Voltar para Revisões' }
        : fromState === 'acervo-pcm'
          ? { to: '/acervo-pcm', label: 'Voltar para Acervo PCM' }
          : fromState === 'detalhe' && targetId
            ? {
                to: `/detalhe/${encodeURIComponent(targetId)}`,
                label: `Voltar para ${targetId}`,
              }
            : { to: '/biblioteca', label: 'Voltar para Biblioteca' };

  const [draft, setDraft] = useState<ProcedureDocument | null>(null);
  const [isDirty, setIsDirty] = useState(false);
  const [activeTab, setActiveTab] = useState<'blocos' | 'preview'>('blocos');
  const [conflictInfo, setConflictInfo] = useState<{
    version: string;
    simulated: boolean;
  } | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const [reorderAnnouncement, setReorderAnnouncement] = useState('');
  const [changeNote, setChangeNote] = useState('');
  const [validationErrors, setValidationErrors] = useState<
    ValidationErrorItem[]
  >([]);
  const [pendingNavTo, setPendingNavTo] = useState<string | null>(null);
  const [archiveConfirmOpen, setArchiveConfirmOpen] = useState(false);
  const [publishConfirmOpen, setPublishConfirmOpen] = useState(false);
  const [activeBlock, setActiveBlock] = useState<
    'bloco-meta' | 'bloco-risco' | 'bloco-etapas'
  >('bloco-meta');

  const errorSummaryRef = useRef<HTMLDivElement | null>(null);
  const loadedDocIdRef = useRef<string | null>(null);
  const loadedRevTokenRef = useRef<number>(0);

  // Sync loaded document into local editor state when docId changes
  useEffect(() => {
    if (!sourceDoc) return;
    if (loadedDocIdRef.current !== sourceDoc.id) {
      setDraft(structuredClone(sourceDoc));
      loadedDocIdRef.current = sourceDoc.id;
      loadedRevTokenRef.current = sourceDoc.revisionToken;
      setIsDirty(false);
      setConflictInfo(null);
      setChangeNote('');
      setValidationErrors([]);
    }
  }, [sourceDoc]);

  // Detect real cross-tab version conflict via BroadcastChannel message
  useEffect(() => {
    if (
      !lastDbChange ||
      lastDbChange.type !== 'doc-updated' ||
      !draft ||
      lastDbChange.docId !== draft.id
    ) {
      return;
    }
    if (
      typeof lastDbChange.revisionToken === 'number' &&
      detectVersionConflict(loadedRevTokenRef.current, lastDbChange.revisionToken)
    ) {
      setConflictInfo({
        version: lastDbChange.version ?? 'mais recente',
        simulated: false,
      });
    }
  }, [lastDbChange, draft]);

  // Sync unsaved draft state to LibraryContext so SW updates never reload over dirty edits
  useEffect(() => {
    const dirtyEditable =
      Boolean(draft) &&
      draft?.status !== 'Publicado' &&
      draft?.status !== 'Arquivado' &&
      isDirty;
    setHasUnsavedDrafts(dirtyEditable);
    return () => setHasUnsavedDrafts(false);
  }, [draft, isDirty, setHasUnsavedDrafts]);

  // Prevent accidental loss of unsaved edits when closing/refreshing tab
  useEffect(() => {
    if (!isDirty) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [isDirty]);

  const handleSaveDraftRef = useRef<() => void>(() => {});

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.isComposing || e.defaultPrevented) return;
      if (
        (e.ctrlKey || e.metaKey) &&
        !e.altKey &&
        !e.shiftKey &&
        e.key.toLowerCase() === 's'
      ) {
        if (document.querySelector('[aria-modal="true"]')) return;
        e.preventDefault();
        handleSaveDraftRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  if (loading) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-lg"
      >
        <span className="font-body text-body-md text-light-primary dark:text-dark-primary">
          Carregando editor local...
        </span>
      </div>
    );
  }

  if (!draft) {
    return (
      <div className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-xl text-center">
        <h1 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
          Nenhum procedimento disponível para edição
        </h1>
      </div>
    );
  }

  const isLocked = draft.status === 'Publicado' || draft.status === 'Arquivado';
  const isFicha = draft.category === 'ficha';
  const checklistOn = isChecklistActive(draft);
  const checkedCount = draft.steps.filter((s) => Boolean(s.checked)).length;
  const checkPct =
    draft.steps.length > 0
      ? Math.round((checkedCount / draft.steps.length) * 100)
      : 0;

  const validateDocument = (doc: ProcedureDocument): ValidationErrorItem[] => {
    const errs: ValidationErrorItem[] = [];
    if (!doc.title.trim()) {
      errs.push({
        fieldId: 'field-title',
        message: 'Informe o título do procedimento.',
      });
    }
    if (!doc.author.trim()) {
      errs.push({
        fieldId: 'field-author',
        message: 'Informe o responsável declarado.',
      });
    }
    if (!doc.safetySummary.trim()) {
      errs.push({
        fieldId: 'field-safety',
        message:
          'Descreva o alerta e os pré-requisitos de segurança antes de publicar.',
      });
    }
    doc.steps.forEach((step, idx) => {
      if (!step.title.trim()) {
        errs.push({
          fieldId: `step-title-${idx}`,
          message: `Preencha o título da etapa ${idx + 1}.`,
        });
      }
    });
    return errs;
  };

  const focusField = (fieldId: string) => {
    setActiveTab('blocos');
    window.setTimeout(() => {
      const el = document.getElementById(fieldId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el.focus();
      }
    }, 30);
  };

  const scrollToBlock = (
    elementId: string,
    blockKey: 'bloco-meta' | 'bloco-risco' | 'bloco-etapas'
  ) => {
    setActiveBlock(blockKey);
    setActiveTab('blocos');
    window.setTimeout(() => {
      document
        .getElementById(elementId)
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 30);
  };

  const runValidation = (): boolean => {
    const errs = validateDocument(draft);
    setValidationErrors(errs);
    if (errs.length > 0) {
      window.setTimeout(() => errorSummaryRef.current?.focus(), 20);
      return false;
    }
    return true;
  };

  const getFieldError = (fieldId: string) =>
    validationErrors.find((e) => e.fieldId === fieldId)?.message;

  const updateDraft = (updater: (prev: ProcedureDocument) => ProcedureDocument) => {
    if (isLocked) return;
    setDraft((prev) => (prev ? updater(prev) : prev));
    setIsDirty(true);
  };

  const clearFieldError = (fieldId: string) => {
    setValidationErrors((prev) =>
      prev.length > 0 ? prev.filter((e) => e.fieldId !== fieldId) : prev
    );
  };

  const handleRequestNavigate = (to: string) => {
    if (isDirty) {
      setPendingNavTo(to);
      return;
    }
    loadedDocIdRef.current = null;
    navigate(to);
  };

  const handleSaveDraft = async () => {
    if (isLocked) return;
    // Require only title & author when saving draft; safety/steps checked strictly on publish
    const draftErrs = validateDocument(draft).filter(
      (e) => e.fieldId === 'field-title' || e.fieldId === 'field-author'
    );
    if (draftErrs.length > 0) {
      setValidationErrors(draftErrs);
      window.setTimeout(() => errorSummaryRef.current?.focus(), 20);
      return;
    }
    setValidationErrors([]);
    const summary =
      changeNote.trim() || 'Rascunho atualizado manualmente no editor em blocos.';
    const updated = saveDraftDocument(draft, summary);
    try {
      await saveDoc(updated, {
        mode: 'update',
        expectedRevisionToken: loadedRevTokenRef.current ?? draft.revisionToken,
      });
      setDraft(updated);
      loadedRevTokenRef.current = updated.revisionToken;
      setIsDirty(false);
      setChangeNote('');
      showToast('Rascunho salvo localmente no IndexedDB.');
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : 'Falha ao salvar o rascunho localmente.',
        'error'
      );
    }
  };
  handleSaveDraftRef.current = () => {
    if (isLocked) {
      showToast(
        `Versão ${draft.status} é imutável. Reverta para rascunho ou duplique antes de salvar.`,
        'warning'
      );
      return;
    }
    void handleSaveDraft();
  };

  const handleRequestPublish = () => {
    if (!runValidation()) return;
    setPublishConfirmOpen(true);
  };

  const handleConfirmPublish = async () => {
    const summary =
      changeNote.trim() ||
      `Publicação local explícita (${draft.version} → versão imutável).`;
    const published = publishDocumentLocally(draft, summary);
    try {
      await saveDoc(published, {
        mode: 'update',
        expectedRevisionToken: loadedRevTokenRef.current ?? draft.revisionToken,
        allowImmutableTransition: true,
      });
      setDraft(published);
      loadedRevTokenRef.current = published.revisionToken;
      setIsDirty(false);
      setConflictInfo(null);
      setChangeNote('');
      setValidationErrors([]);
      setPublishConfirmOpen(false);
      showToast('Publicado localmente como versão imutável (reversível).');
    } catch (err) {
      setPublishConfirmOpen(false);
      showToast(
        err instanceof Error
          ? err.message
          : 'Falha ao publicar a versão localmente.',
        'error'
      );
    }
  };

  const handleRevert = async () => {
    const reverted = revertDocumentToDraft(draft);
    try {
      await saveDoc(reverted, {
        mode: 'update',
        expectedRevisionToken: loadedRevTokenRef.current ?? draft.revisionToken,
        allowImmutableTransition: true,
      });
      setDraft(reverted);
      loadedRevTokenRef.current = reverted.revisionToken;
      setIsDirty(false);
      showToast('Revertido localmente para Rascunho.');
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : 'Falha ao reverter o documento para rascunho.',
        'error'
      );
    }
  };

  const handleConfirmArchive = async () => {
    const archived = archiveDocument(draft);
    try {
      await saveDoc(archived, {
        mode: 'update',
        expectedRevisionToken: loadedRevTokenRef.current ?? draft.revisionToken,
        allowImmutableTransition: true,
      });
      setDraft(archived);
      loadedRevTokenRef.current = archived.revisionToken;
      setIsDirty(false);
      setArchiveConfirmOpen(false);
      showToast('Documento marcado como Arquivado.', 'warning');
    } catch (err) {
      setArchiveConfirmOpen(false);
      showToast(
        err instanceof Error
          ? err.message
          : 'Falha ao arquivar o documento localmente.',
        'error'
      );
    }
  };

  const handleDuplicate = async () => {
    const copy = duplicateDocument(draft, documents, preferences.defaultAuthor);
    try {
      await saveDoc(copy, { mode: 'create' });
      loadedDocIdRef.current = null;
      showToast(`Cópia ${copy.id} criada como rascunho local.`);
      navigate(`/editor/${encodeURIComponent(copy.id)}`, {
        state: { from: 'biblioteca' },
      });
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : 'Falha ao duplicar o documento localmente.',
        'error'
      );
    }
  };

  const handleToggleSampleDoc = () => {
    const nextId = draft.category === 'ficha' ? 'CHK-MNT-019' : 'PROC-EQP-042';
    const nextDoc = documents.find((d) => d.id === nextId);
    if (nextDoc) {
      handleRequestNavigate(`/editor/${encodeURIComponent(nextDoc.id)}`);
    }
  };

  const handleKeepMine = () => {
    setConflictInfo(null);
    showToast('Cópia local mantida para revisão antes de publicar.', 'warning');
  };

  const handleLoadNewer = () => {
    if (conflictInfo?.simulated) {
      const simulatedVersion = 'v1.2-local';
      setDraft((prev) =>
        prev
          ? {
              ...prev,
              version: simulatedVersion,
              updatedAt: new Date().toISOString(),
            }
          : prev
      );
      setConflictInfo(null);
      setIsDirty(false);
      showToast(`Versão ${simulatedVersion} carregada localmente.`);
      return;
    }
    if (sourceDoc) {
      setDraft(structuredClone(sourceDoc));
      loadedRevTokenRef.current = sourceDoc.revisionToken;
      setIsDirty(false);
      setConflictInfo(null);
      setValidationErrors([]);
      showToast(`Versão ${sourceDoc.version} carregada do armazenamento local.`);
    }
  };

  const handleMoveStep = (index: number, direction: -1 | 1) => {
    if (isLocked) return;
    const nextSteps = reorderSteps(draft.steps, index, direction);
    if (nextSteps === draft.steps) return;
    updateDraft((prev) => ({ ...prev, steps: nextSteps }));
    const label = direction === -1 ? 'para cima' : 'para baixo';
    setReorderAnnouncement(
      `Etapa ${index + 1} movida ${label}. Agora na posição ${index + direction + 1}.`
    );
  };

  const handleStepKeyDown = (
    e: React.KeyboardEvent<HTMLElement>,
    index: number
  ) => {
    if (isLocked || !e.altKey) return;
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      handleMoveStep(index, -1);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      handleMoveStep(index, 1);
    }
  };

  const handleAddStep = () => {
    if (isLocked) return;
    const idx = draft.steps.length + 1;
    const newStep: DocStep = {
      id: generateId('st'),
      title: `${idx}. Nova etapa adicionada`,
      detail: 'Preencher pré-requisito e critério técnico.',
      checked: false,
    };
    updateDraft((prev) => ({ ...prev, steps: [...prev.steps, newStep] }));
    setReorderAnnouncement(`Nova etapa ${idx} adicionada.`);
  };

  const handleUpdateStep = (stepId: string, patch: Partial<DocStep>) => {
    updateDraft((prev) => ({
      ...prev,
      steps: prev.steps.map((s) => (s.id === stepId ? { ...s, ...patch } : s)),
    }));
  };

  const handleDeleteStep = (stepId: string) => {
    updateDraft((prev) => ({
      ...prev,
      steps: prev.steps.filter((s) => s.id !== stepId),
    }));
    setReorderAnnouncement('Etapa removida do documento.');
  };

  const handleDuplicateStep = (stepId: string) => {
    if (isLocked) return;
    let duplicatedPos = -1;
    updateDraft((prev) => {
      const idx = prev.steps.findIndex((s) => s.id === stepId);
      if (idx < 0) return prev;
      const source = prev.steps[idx];
      const baseTitle = source.title.replace(/\(cópia\)$/i, '').trimEnd();
      const cloned: DocStep = {
        ...source,
        id: generateId('st'),
        title: `${baseTitle} (cópia)`,
        checked: false,
      };
      const nextSteps = [...prev.steps];
      nextSteps.splice(idx + 1, 0, cloned);
      duplicatedPos = idx + 2;
      return { ...prev, steps: nextSteps };
    });
    if (duplicatedPos > 0) {
      setReorderAnnouncement(`Etapa duplicada na posição ${duplicatedPos}.`);
    }
  };

  const handleAddParam = () => {
    if (isLocked) return;
    const newParam: DocParam = {
      id: generateId('p'),
      label: 'Novo parâmetro',
      value: 'Valor nominal',
    };
    updateDraft((prev) => ({ ...prev, params: [...prev.params, newParam] }));
  };

  const handleUpdateParam = (id: string, patch: Partial<DocParam>) => {
    updateDraft((prev) => ({
      ...prev,
      params: prev.params.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    }));
  };

  const handleDeleteParam = (id: string) => {
    updateDraft((prev) => ({
      ...prev,
      params: prev.params.filter((p) => p.id !== id),
    }));
  };

  const lockedFieldClass =
    'bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant border-light-outline-variant dark:border-dark-outline-variant cursor-not-allowed opacity-90';
  const editableFieldClass =
    'bg-light-surface-container-lowest dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface border-light-outline-variant dark:border-dark-outline-variant hover:border-light-outline dark:hover:border-dark-outline focus:border-light-primary dark:focus:border-dark-primary placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant';
  const errorBorderClass = 'border-light-error dark:border-dark-error';

  return (
    <div className="flex flex-col gap-gutter-md min-w-0">
      {/* Contextual Back Button */}
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <button
          type="button"
          onClick={() => handleRequestNavigate(backTarget.to)}
          className="inline-flex items-center gap-gutter-xs min-h-[44px] text-light-primary dark:text-dark-primary hover:underline font-label text-label-sm"
        >
          <ArrowLeft className="w-[16px] h-[16px] shrink-0" aria-hidden="true" />
          <span>{backTarget.label}</span>
        </button>

        {!isOnline && (
          <span className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded border border-light-warning/40 dark:border-dark-warning/45 bg-light-warning-container dark:bg-dark-warning-container text-light-on-warning-container dark:text-dark-on-warning-container font-label text-label-sm">
            <CloudOff className="w-[14px] h-[14px] shrink-0" aria-hidden="true" />
            <span>Captura offline ativa (salvamento local)</span>
          </span>
        )}
      </div>

      {/* GOV.UK-style Error Summary */}
      {validationErrors.length > 0 && (
        <div
          ref={errorSummaryRef}
          tabIndex={-1}
          role="alert"
          aria-labelledby="editor-error-summary-title"
          className="p-gutter-md rounded-lg border-2 border-light-error dark:border-dark-error bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container flex flex-col gap-gutter-xs"
        >
          <div className="flex items-center gap-gutter-sm">
            <AlertCircle className="w-[20px] h-[20px] shrink-0" aria-hidden="true" />
            <h2
              id="editor-error-summary-title"
              className="font-title text-title-md"
            >
              Corrija os seguintes itens antes de continuar
            </h2>
          </div>
          <ul className="list-disc pl-gutter-lg flex flex-col gap-1 font-body text-body-md">
            {validationErrors.map((err) => (
              <li key={err.fieldId}>
                <button
                  type="button"
                  onClick={() => focusField(err.fieldId)}
                  className="underline text-left font-medium hover:opacity-80"
                >
                  {err.message}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Locked/Immutable banner when Published or Archived */}
      {isLocked && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-gutter-md p-gutter-md rounded-lg border border-light-secondary/40 dark:border-dark-secondary/45 bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container"
        >
          <div className="flex items-start gap-gutter-sm min-w-0 flex-1">
            <Lock className="w-[20px] h-[20px] shrink-0 mt-0.5" aria-hidden="true" />
            <span className="font-body text-body-md">
              <strong>Versão imutável ({draft.status}):</strong>{' '}
              <span className="font-mono">{draft.version}</span> está protegida
              contra edição direta. Reverta para rascunho ou duplique este
              documento para alterar o conteúdo.
            </span>
          </div>
          <button
            type="button"
            onClick={() => void handleRevert()}
            className="min-h-[44px] px-gutter-md rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:bg-light-primary-container dark:hover:bg-dark-primary-container hover:text-light-on-primary-container dark:hover:text-dark-on-primary-container font-label text-label-lg shrink-0 transition-colors"
          >
            Reverter para rascunho
          </button>
        </div>
      )}

      {/* Unsaved changes alert */}
      {isDirty && !isLocked && (
        <div
          role="status"
          aria-live="polite"
          className="flex flex-wrap items-center justify-between gap-gutter-md p-gutter-sm px-gutter-md rounded-lg border border-light-warning dark:border-dark-warning bg-light-warning-container dark:bg-dark-warning-container text-light-on-warning-container dark:text-dark-on-warning-container"
        >
          <div className="flex items-center gap-gutter-sm min-w-0">
            <AlertTriangle className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
            <span className="font-body text-body-md">
              <strong>Alterações locais não salvas:</strong> salve o rascunho
              para registrar no IndexedDB.
            </span>
          </div>
          <button
            type="button"
            onClick={() => void handleSaveDraft()}
            className="min-h-[40px] px-gutter-md rounded border border-light-warning/60 dark:border-dark-warning/60 bg-light-surface-container-lowest dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container font-label text-label-sm shrink-0 transition-colors"
          >
            Salvar rascunho agora
          </button>
        </div>
      )}

      {/* Conflict alert */}
      {conflictInfo && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-gutter-md p-gutter-md rounded-lg border border-light-error dark:border-dark-error bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container"
        >
          <div className="flex items-start gap-gutter-sm min-w-0 flex-1">
            <RefreshCw className="w-[20px] h-[20px] shrink-0 mt-0.5" aria-hidden="true" />
            <span className="font-body text-body-md">
              <strong>Conflito de versão detectado:</strong> uma revisão mais
              recente (<span className="font-mono">{conflictInfo.version}</span>)
              foi gravada em outra aba. Escolha qual cópia manter antes de
              publicar.
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <button
              type="button"
              onClick={handleKeepMine}
              className="min-h-[44px] px-gutter-md rounded border border-light-outline dark:border-dark-outline bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container font-label text-label-sm transition-colors"
            >
              Manter minha cópia
            </button>
            <button
              type="button"
              onClick={handleLoadNewer}
              className="min-h-[44px] px-gutter-md rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:bg-light-primary-container dark:hover:bg-dark-primary-container hover:text-light-on-primary-container dark:hover:text-dark-on-primary-container font-label text-label-sm transition-colors"
            >
              Carregar {conflictInfo.version}
            </button>
          </div>
        </div>
      )}

      {/* Compact Editor Context Bar — single primary CTA */}
      <div className="flex flex-wrap items-center justify-between gap-gutter-md rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-md">
        <div className="flex flex-col gap-1 min-w-0">
          <div className="flex flex-wrap items-center gap-gutter-sm min-w-0">
            <span className="font-mono text-mono-md px-gutter-sm py-gutter-xs rounded-sm border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface tabular-nums">
              {draft.id}
            </span>
            <span className="font-mono text-mono-md px-gutter-sm py-gutter-xs rounded-sm border border-light-secondary/25 dark:border-dark-secondary/35 bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container tabular-nums">
              {draft.version}
            </span>
            <StatusBadge status={draft.status} />
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              {isDirty
                ? 'Alterações locais pendentes'
                : `Salvo localmente · ${formatPtBrDateTime(draft.updatedAt)}`}
            </span>
          </div>
          <h1 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface truncate">
            {draft.title || 'Editor de Procedimento'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-xs">
          <button
            type="button"
            disabled={isLocked}
            onClick={() => void handleSaveDraft()}
            className="min-h-[44px] px-gutter-md rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high font-label text-label-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Salvar rascunho
          </button>

          <button
            type="button"
            onClick={() => void handleDuplicate()}
            className="inline-flex items-center gap-gutter-xs min-h-[44px] px-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high font-label text-label-sm transition-colors"
          >
            <Copy className="w-[16px] h-[16px] shrink-0" aria-hidden="true" />
            <span>Duplicar</span>
          </button>

          <button
            type="button"
            onClick={() => setExportOpen(true)}
            className="inline-flex items-center gap-gutter-xs min-h-[44px] px-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high font-label text-label-sm transition-colors"
          >
            <Download className="w-[16px] h-[16px] shrink-0" aria-hidden="true" />
            <span>Exportar</span>
          </button>

          {draft.status !== 'Arquivado' && (
            <button
              type="button"
              onClick={() => setArchiveConfirmOpen(true)}
              className="min-h-[44px] px-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high font-label text-label-sm transition-colors"
            >
              Arquivar
            </button>
          )}

          {draft.status !== 'Publicado' ? (
            <button
              type="button"
              onClick={handleRequestPublish}
              className="min-h-[44px] px-gutter-lg rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:bg-light-primary-container dark:hover:bg-dark-primary-container hover:text-light-on-primary-container dark:hover:text-dark-on-primary-container font-label text-label-lg transition-colors"
            >
              Publicar localmente
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void handleRevert()}
              className="min-h-[44px] px-gutter-md rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:bg-light-primary-container dark:hover:bg-dark-primary-container hover:text-light-on-primary-container dark:hover:text-dark-on-primary-container font-label text-label-lg transition-colors"
            >
              Reverter para rascunho
            </button>
          )}
        </div>
      </div>

      {/* Main Split: Block Outline + Editor / Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md lg:gap-gutter-lg items-start min-w-0">
        <aside
          aria-label="Índice de blocos e etapas"
          className="lg:col-span-3 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-md flex flex-col gap-gutter-sm lg:sticky lg:top-gutter-lg"
        >
          <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
            Estrutura de blocos
          </h2>
          <nav aria-label="Navegação rápida de blocos e etapas" className="flex flex-col gap-gutter-xs">
            <button
              type="button"
              onClick={() => scrollToBlock('bloco-meta', 'bloco-meta')}
              aria-current={activeBlock === 'bloco-meta' ? 'location' : undefined}
              className={`w-full text-left min-h-[44px] sm:min-h-[40px] px-gutter-sm rounded flex items-center gap-gutter-sm transition-colors ${
                activeBlock === 'bloco-meta'
                  ? 'border border-light-secondary/25 dark:border-dark-secondary/35 bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container font-label text-label-sm'
                  : 'text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container font-body text-body-md'
              }`}
            >
              <BadgeCheck className="w-[16px] h-[16px] shrink-0" aria-hidden="true" />
              <span>1. Metadados e ID</span>
            </button>
            <button
              type="button"
              onClick={() => scrollToBlock('bloco-risco', 'bloco-risco')}
              aria-current={activeBlock === 'bloco-risco' ? 'location' : undefined}
              className={`w-full text-left min-h-[44px] sm:min-h-[40px] px-gutter-sm rounded flex items-center gap-gutter-sm transition-colors ${
                activeBlock === 'bloco-risco'
                  ? 'border border-light-secondary/25 dark:border-dark-secondary/35 bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container font-label text-label-sm'
                  : 'text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container font-body text-body-md'
              }`}
            >
              <AlertTriangle className="w-[16px] h-[16px] shrink-0" aria-hidden="true" />
              <span>2. Segurança</span>
            </button>
            <button
              type="button"
              onClick={() => scrollToBlock('bloco-etapas', 'bloco-etapas')}
              aria-current={activeBlock === 'bloco-etapas' ? 'location' : undefined}
              className={`w-full text-left min-h-[44px] sm:min-h-[40px] px-gutter-sm rounded flex items-center gap-gutter-sm transition-colors ${
                activeBlock === 'bloco-etapas'
                  ? 'border border-light-secondary/25 dark:border-dark-secondary/35 bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container font-label text-label-sm'
                  : 'text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container font-body text-body-md'
              }`}
            >
              {checklistOn ? (
                <CheckSquare className="w-[16px] h-[16px] shrink-0" aria-hidden="true" />
              ) : (
                <FileText className="w-[16px] h-[16px] shrink-0" aria-hidden="true" />
              )}
              <span>
                {checklistOn ? '3. Itens' : '3. Etapas'} ({draft.steps.length})
              </span>
            </button>

            {/* Step-level outline */}
            {draft.steps.length > 0 && (
              <ul className="pl-gutter-md flex flex-col gap-0.5 max-h-[220px] overflow-y-auto">
                {draft.steps.map((step, i) => (
                  <li key={`outline-${step.id}`}>
                    <button
                      type="button"
                      onClick={() =>
                        scrollToBlock(`step-block-${i}`, 'bloco-etapas')
                      }
                      className="w-full text-left min-h-[44px] lg:min-h-[36px] px-gutter-xs rounded flex items-center gap-gutter-xs text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-dark-primary hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container font-label text-label-sm transition-colors"
                    >
                      {checklistOn && step.checked ? (
                        <Check
                          className="w-[13px] h-[13px] text-light-success dark:text-dark-success shrink-0"
                          aria-hidden="true"
                        />
                      ) : (
                        <span className="font-mono tabular-nums text-[11px] shrink-0 w-[16px]">
                          {i + 1}.
                        </span>
                      )}
                      <span className="truncate">
                        {step.title || `Etapa ${i + 1}`}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </nav>

          <label className="pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Nota da revisão (opcional)
            </span>
            <input
              type="text"
              value={changeNote}
              disabled={isLocked}
              onChange={(e) => setChangeNote(e.target.value)}
              placeholder="Ex.: Ajuste de faixa de pressão..."
              className={`min-h-[44px] px-gutter-sm rounded border font-body text-body-md ${
                isLocked ? lockedFieldClass : editableFieldClass
              }`}
            />
          </label>

          <div className="pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-xs">
            <button
              type="button"
              onClick={handleToggleSampleDoc}
              className="min-h-[44px] lg:min-h-[36px] px-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container font-label text-label-sm text-left transition-colors"
            >
              {isFicha ? 'Abrir exemplo: Checklist' : 'Abrir exemplo: Ficha'}
            </button>
            <button
              type="button"
              onClick={() =>
                setConflictInfo({ version: 'v1.2-local', simulated: true })
              }
              className="min-h-[44px] lg:min-h-[36px] px-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container font-label text-label-sm text-left transition-colors"
            >
              Simular conflito de aba
            </button>
          </div>

          <div className="pt-gutter-xs border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-1">
            <span className="font-label text-[11px] font-semibold text-light-on-surface-variant dark:text-[#929292]">
              Preenchimento dos blocos
            </span>
            <ul className="flex flex-col gap-0.5 font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              <li className="flex items-center justify-between gap-2">
                <span>Metadados</span>
                <span className="font-mono text-[11px]">
                  {draft.title.trim() && draft.author.trim() ? 'OK' : 'Pendente'}
                </span>
              </li>
              <li className="flex items-center justify-between gap-2">
                <span>Segurança</span>
                <span className="font-mono text-[11px]">
                  {draft.safetySummary.trim() ? 'OK' : 'Pendente'}
                </span>
              </li>
              <li className="flex items-center justify-between gap-2">
                <span>{checklistOn ? 'Itens' : 'Etapas'}</span>
                <span className="font-mono text-[11px] tabular-nums">
                  {checklistOn
                    ? `${checkedCount}/${draft.steps.length} (${checkPct}%)`
                    : `${draft.steps.length} etapa(s)`}
                </span>
              </li>
            </ul>
          </div>

          <p className="font-label text-label-sm text-light-on-surface-variant dark:text-[#929292]">
            Teclado: Ctrl/Cmd+S salva o rascunho · Alt + Seta cima/baixo reordena etapas.
          </p>
        </aside>

        {/* Central area */}
        <section className="lg:col-span-9 flex flex-col gap-gutter-md min-w-0">
          <div
            role="tablist"
            aria-label="Modos do editor"
            className="flex flex-wrap items-center gap-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant"
          >
            <button
              role="tab"
              type="button"
              id="tab-blocos"
              tabIndex={activeTab === 'blocos' ? 0 : -1}
              aria-selected={activeTab === 'blocos'}
              aria-controls="panel-blocos"
              onClick={() => setActiveTab('blocos')}
              onKeyDown={(e) => {
                if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
                  e.preventDefault();
                  setActiveTab('preview');
                  document.getElementById('tab-preview')?.focus();
                }
              }}
              className={`min-h-[44px] px-gutter-sm border-b-2 font-label text-label-lg whitespace-nowrap transition-colors ${
                activeTab === 'blocos'
                  ? 'border-light-primary dark:border-dark-primary text-light-primary dark:text-dark-primary'
                  : 'border-transparent text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
              }`}
            >
              Editor em blocos
            </button>
            <button
              role="tab"
              type="button"
              id="tab-preview"
              tabIndex={activeTab === 'preview' ? 0 : -1}
              aria-selected={activeTab === 'preview'}
              aria-controls="panel-preview"
              onClick={() => setActiveTab('preview')}
              onKeyDown={(e) => {
                if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
                  e.preventDefault();
                  setActiveTab('blocos');
                  document.getElementById('tab-blocos')?.focus();
                }
              }}
              className={`min-h-[44px] px-gutter-sm border-b-2 font-label text-label-lg whitespace-nowrap transition-colors ${
                activeTab === 'preview'
                  ? 'border-light-primary dark:border-dark-primary text-light-primary dark:text-dark-primary'
                  : 'border-transparent text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
              }`}
            >
              Pré-visualização (papel claro)
            </button>
          </div>

          {activeTab === 'blocos' ? (
            <div
              role="tabpanel"
              id="panel-blocos"
              aria-labelledby="tab-blocos"
              className="flex flex-col gap-gutter-md"
            >
              {/* Block 1: Metadata & Locked fields */}
              <div
                id="bloco-meta"
                className="scroll-mt-6 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-md md:p-gutter-lg flex flex-col gap-gutter-md"
              >
                <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                  <span className="font-label text-label-sm text-light-primary dark:text-dark-primary">
                    Bloco 1: Identificação e campos bloqueados
                  </span>
                  <span className="inline-flex items-center gap-1 font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    <Lock className="w-[14px] h-[14px]" aria-hidden="true" />
                    <span>Código, versão e modelo são somente leitura</span>
                  </span>
                </div>

                {/* Locked metadata fields */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm">
                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant inline-flex items-center gap-1">
                      <Lock className="w-[12px] h-[12px]" aria-hidden="true" />
                      <span>Código (bloqueado)</span>
                    </span>
                    <input
                      type="text"
                      readOnly
                      value={draft.id}
                      className={`min-h-[44px] px-gutter-sm rounded border font-mono text-mono-md tabular-nums ${lockedFieldClass}`}
                    />
                  </label>
                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant inline-flex items-center gap-1">
                      <Lock className="w-[12px] h-[12px]" aria-hidden="true" />
                      <span>Versão atual (bloqueada)</span>
                    </span>
                    <input
                      type="text"
                      readOnly
                      value={draft.version}
                      className={`min-h-[44px] px-gutter-sm rounded border font-mono text-mono-md tabular-nums ${lockedFieldClass}`}
                    />
                  </label>
                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant inline-flex items-center gap-1">
                      <Lock className="w-[12px] h-[12px]" aria-hidden="true" />
                      <span>Modelo de origem (bloqueado)</span>
                    </span>
                    <input
                      type="text"
                      readOnly
                      value={draft.originTemplate}
                      className={`min-h-[44px] px-gutter-sm rounded border font-mono text-mono-md ${lockedFieldClass}`}
                    />
                  </label>
                </div>

                {/* Editable metadata fields with GOV.UK inline errors */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
                      Título do procedimento
                    </span>
                    <input
                      id="field-title"
                      type="text"
                      readOnly={isLocked}
                      disabled={isLocked}
                      aria-invalid={Boolean(getFieldError('field-title'))}
                      aria-describedby={
                        getFieldError('field-title')
                          ? 'field-title-err'
                          : undefined
                      }
                      value={draft.title}
                      onChange={(e) => {
                        updateDraft((prev) => ({ ...prev, title: e.target.value }));
                        if (e.target.value.trim()) clearFieldError('field-title');
                      }}
                      className={`min-h-[44px] px-gutter-md rounded border font-body text-body-md ${
                        isLocked
                          ? lockedFieldClass
                          : getFieldError('field-title')
                            ? `${editableFieldClass} ${errorBorderClass}`
                            : editableFieldClass
                      }`}
                    />
                    {getFieldError('field-title') && (
                      <span
                        id="field-title-err"
                        role="alert"
                        className="font-label text-label-sm text-light-error dark:text-dark-error"
                      >
                        {getFieldError('field-title')}
                      </span>
                    )}
                  </label>
                  <label className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
                      Responsável declarado
                    </span>
                    <input
                      id="field-author"
                      type="text"
                      readOnly={isLocked}
                      disabled={isLocked}
                      aria-invalid={Boolean(getFieldError('field-author'))}
                      aria-describedby={
                        getFieldError('field-author')
                          ? 'field-author-err'
                          : undefined
                      }
                      value={draft.author}
                      onChange={(e) => {
                        updateDraft((prev) => ({ ...prev, author: e.target.value }));
                        if (e.target.value.trim()) clearFieldError('field-author');
                      }}
                      className={`min-h-[44px] px-gutter-md rounded border font-body text-body-md ${
                        isLocked
                          ? lockedFieldClass
                          : getFieldError('field-author')
                            ? `${editableFieldClass} ${errorBorderClass}`
                            : editableFieldClass
                      }`}
                    />
                    {getFieldError('field-author') && (
                      <span
                        id="field-author-err"
                        role="alert"
                        className="font-label text-label-sm text-light-error dark:text-dark-error"
                      >
                        {getFieldError('field-author')}
                      </span>
                    )}
                  </label>
                </div>

                {/* Parameters Editor */}
                <div className="pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-sm">
                  <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                    <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Parâmetros nominais ({draft.params.length})
                    </span>
                    <button
                      type="button"
                      disabled={isLocked}
                      onClick={handleAddParam}
                      className="inline-flex items-center gap-gutter-xs min-h-[44px] px-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high font-label text-label-sm disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                      <Plus className="w-[14px] h-[14px]" aria-hidden="true" />
                      <span>Adicionar parâmetro</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                    {draft.params.map((p, pIdx) => (
                      <div key={p.id} className="flex items-center gap-gutter-xs">
                        <input
                          type="text"
                          disabled={isLocked}
                          aria-label={`Nome do parâmetro ${pIdx + 1}`}
                          value={p.label}
                          onChange={(e) =>
                            handleUpdateParam(p.id, { label: e.target.value })
                          }
                          className={`w-2/5 min-w-0 min-h-[44px] px-gutter-sm rounded border font-label text-label-sm ${
                            isLocked ? lockedFieldClass : editableFieldClass
                          }`}
                        />
                        <input
                          type="text"
                          disabled={isLocked}
                          aria-label={`Valor do parâmetro ${pIdx + 1} (${p.label || 'sem nome'})`}
                          value={p.value}
                          onChange={(e) =>
                            handleUpdateParam(p.id, { value: e.target.value })
                          }
                          className={`flex-1 min-w-0 min-h-[44px] px-gutter-sm rounded border font-mono text-mono-md ${
                            isLocked ? lockedFieldClass : editableFieldClass
                          }`}
                        />
                        <button
                          type="button"
                          disabled={isLocked}
                          onClick={() => handleDeleteParam(p.id)}
                          aria-label={`Remover parâmetro ${pIdx + 1}: ${p.label || 'sem nome'}`}
                          className="w-[44px] h-[44px] rounded border border-transparent flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-error dark:hover:text-dark-error hover:bg-light-error-container/50 dark:hover:bg-dark-error-container/60 shrink-0 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                        >
                          <Trash2 className="w-[16px] h-[16px]" aria-hidden="true" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Block 2: Safety */}
              <div
                id="bloco-risco"
                className="scroll-mt-6 rounded-lg border border-light-warning dark:border-dark-warning bg-light-warning-container dark:bg-dark-warning-container text-light-on-warning-container dark:text-dark-on-warning-container p-gutter-md md:p-gutter-lg flex flex-col gap-gutter-sm"
              >
                <div className="flex items-center gap-gutter-sm">
                  <AlertTriangle className="w-[20px] h-[20px] shrink-0" aria-hidden="true" />
                  <span className="font-title text-title-md">
                    Bloco de Segurança (Revisão técnica obrigatória)
                  </span>
                </div>
                <label className="flex flex-col gap-gutter-xs">
                  <span className="sr-only">
                    Instruções de segurança e pré-requisitos
                  </span>
                  <textarea
                    id="field-safety"
                    rows={3}
                    readOnly={isLocked}
                    disabled={isLocked}
                    aria-invalid={Boolean(getFieldError('field-safety'))}
                    aria-describedby={
                      getFieldError('field-safety')
                        ? 'field-safety-err'
                        : undefined
                    }
                    value={draft.safetySummary}
                    onChange={(e) => {
                      updateDraft((prev) => ({
                        ...prev,
                        safetySummary: e.target.value,
                      }));
                      if (e.target.value.trim()) clearFieldError('field-safety');
                    }}
                    className={`w-full p-gutter-sm rounded border font-body text-body-md leading-relaxed ${
                      isLocked
                        ? lockedFieldClass
                        : getFieldError('field-safety')
                          ? 'border-light-error dark:border-dark-error bg-light-surface-container-lowest dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface'
                          : 'border-light-warning/60 dark:border-dark-warning/60 bg-light-surface-container-lowest dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface'
                    }`}
                  />
                  {getFieldError('field-safety') && (
                    <span
                      id="field-safety-err"
                      role="alert"
                      className="font-label text-label-sm text-light-error dark:text-dark-error"
                    >
                      {getFieldError('field-safety')}
                    </span>
                  )}
                </label>
              </div>

              {/* Block 3: Steps / Checklist Items */}
              <div
                id="bloco-etapas"
                className="scroll-mt-6 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-md md:p-gutter-lg flex flex-col gap-gutter-md"
              >
                <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                  <div className="flex flex-wrap items-center gap-gutter-sm">
                    <span className="font-label text-label-sm text-light-primary dark:text-dark-primary">
                      {checklistOn
                        ? 'Bloco: Itens de Verificação'
                        : 'Bloco: Parâmetros e Etapas da Ficha'}
                    </span>
                    {checklistOn && (
                      <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                        {checkedCount} de {draft.steps.length} verificados
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-gutter-xs">
                    {draft.category !== 'checklist' && (
                      <button
                        type="button"
                        disabled={isLocked}
                        aria-pressed={checklistOn}
                        onClick={() =>
                          updateDraft((prev) => ({
                            ...prev,
                            checklistEnabled: !Boolean(prev.checklistEnabled),
                          }))
                        }
                        className={`inline-flex items-center gap-gutter-xs min-h-[44px] px-gutter-sm rounded border font-label text-label-sm disabled:opacity-50 disabled:cursor-not-allowed transition-colors ${
                          checklistOn
                            ? 'border-light-primary dark:border-dark-primary bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container'
                            : 'border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high'
                        }`}
                      >
                        <CheckSquare className="w-[15px] h-[15px]" aria-hidden="true" />
                        <span>Lista verificável</span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={isLocked}
                      onClick={handleAddStep}
                      className="inline-flex items-center gap-gutter-xs min-h-[44px] px-gutter-md rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high font-label text-label-sm disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                      <Plus className="w-[16px] h-[16px]" aria-hidden="true" />
                      <span>Adicionar etapa</span>
                    </button>
                  </div>
                </div>

                {checklistOn && draft.steps.length > 0 && (
                  <div className="flex flex-wrap items-center gap-gutter-sm py-gutter-xs border-y border-light-outline-variant dark:border-dark-outline-variant">
                    <div
                      role="progressbar"
                      aria-label="Progresso de verificação das etapas"
                      aria-valuemin={0}
                      aria-valuemax={draft.steps.length}
                      aria-valuenow={checkedCount}
                      className="flex-1 min-w-[140px] h-2 rounded-full bg-light-surface-container dark:bg-dark-surface-container overflow-hidden"
                    >
                      <div
                        className="h-full bg-light-primary dark:bg-dark-primary transition-all"
                        style={{ width: `${checkPct}%` }}
                      />
                    </div>
                    <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                      {checkPct}%
                    </span>
                    <button
                      type="button"
                      disabled={isLocked || checkedCount === draft.steps.length}
                      onClick={() =>
                        updateDraft((prev) => ({
                          ...prev,
                          steps: prev.steps.map((s) => ({ ...s, checked: true })),
                        }))
                      }
                      className="min-h-[40px] px-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high font-label text-label-sm disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
                    >
                      Marcar todos
                    </button>
                    <button
                      type="button"
                      disabled={isLocked || checkedCount === 0}
                      onClick={() =>
                        updateDraft((prev) => ({
                          ...prev,
                          steps: prev.steps.map((s) => ({ ...s, checked: false })),
                        }))
                      }
                      className="min-h-[40px] px-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high font-label text-label-sm disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
                    >
                      Limpar
                    </button>
                  </div>
                )}

                <div className="sr-only" aria-live="polite">
                  {reorderAnnouncement}
                </div>

                <div className="flex flex-col gap-gutter-sm">
                  {draft.steps.map((step, index) => {
                    const stepErr = getFieldError(`step-title-${index}`);
                    return (
                      <div
                        id={`step-block-${index}`}
                        key={step.id}
                        className="scroll-mt-6 p-gutter-md rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface flex flex-col md:flex-row md:items-start justify-between gap-gutter-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary dark:focus-visible:outline-dark-primary"
                      >
                        <div className="flex items-start gap-gutter-md flex-1 min-w-0">
                          {checklistOn && (
                            <input
                              onKeyDown={(e) => handleStepKeyDown(e, index)}
                              type="checkbox"
                              disabled={isLocked}
                              checked={Boolean(step.checked)}
                              onChange={(e) =>
                                handleUpdateStep(step.id, {
                                  checked: e.target.checked,
                                })
                              }
                              aria-label={`Item ${index + 1} verificado`}
                              className="mt-2.5 w-5 h-5 rounded border-light-outline dark:border-dark-outline accent-light-primary dark:accent-dark-primary shrink-0 disabled:cursor-not-allowed"
                            />
                          )}
                          <div className="flex-1 min-w-0 flex flex-col gap-gutter-xs">
                            <input
                              onKeyDown={(e) => handleStepKeyDown(e, index)}
                              id={`step-title-${index}`}
                              aria-keyshortcuts="Alt+ArrowUp Alt+ArrowDown"
                              type="text"
                              readOnly={isLocked}
                              disabled={isLocked}
                              aria-label={`Título da etapa ${index + 1}`}
                              aria-invalid={Boolean(stepErr)}
                              aria-describedby={
                                stepErr ? `step-title-err-${index}` : undefined
                              }
                              value={step.title}
                              onChange={(e) => {
                                handleUpdateStep(step.id, {
                                  title: e.target.value,
                                });
                                if (e.target.value.trim()) {
                                  clearFieldError(`step-title-${index}`);
                                }
                              }}
                              className={`w-full min-h-[44px] px-gutter-sm rounded border font-title text-title-md ${
                                isLocked
                                  ? lockedFieldClass
                                  : stepErr
                                    ? `${errorBorderClass} bg-transparent text-light-on-surface dark:text-dark-on-surface`
                                    : 'border-transparent hover:border-light-outline-variant dark:hover:border-dark-outline-variant focus:border-light-primary dark:focus:border-dark-primary bg-transparent text-light-on-surface dark:text-dark-on-surface'
                              }`}
                            />
                            {stepErr && (
                              <span
                                id={`step-title-err-${index}`}
                                role="alert"
                                className="font-label text-label-sm text-light-error dark:text-dark-error px-gutter-sm"
                              >
                                {stepErr}
                              </span>
                            )}
                            <textarea
                              onKeyDown={(e) => handleStepKeyDown(e, index)}
                              rows={2}
                              readOnly={isLocked}
                              disabled={isLocked}
                              aria-label={`Detalhes da etapa ${index + 1}`}
                              value={step.detail}
                              onChange={(e) =>
                                handleUpdateStep(step.id, {
                                  detail: e.target.value,
                                })
                              }
                              className={`w-full px-gutter-sm py-gutter-xs rounded border font-body text-body-md leading-relaxed ${
                                isLocked
                                  ? lockedFieldClass
                                  : 'border-transparent hover:border-light-outline-variant dark:hover:border-dark-outline-variant focus:border-light-primary dark:focus:border-dark-primary bg-transparent text-light-on-surface-variant dark:text-dark-on-surface-variant'
                              }`}
                            />
                            <input
                              onKeyDown={(e) => handleStepKeyDown(e, index)}
                              type="text"
                              readOnly={isLocked}
                              disabled={isLocked}
                              aria-label={`Observação ou leitura de inspeção da etapa ${index + 1}`}
                              placeholder="Observação / leitura de inspeção (opcional)"
                              value={step.note ?? ''}
                              onChange={(e) =>
                                handleUpdateStep(step.id, {
                                  note: e.target.value,
                                })
                              }
                              className={`w-full min-h-[44px] px-gutter-sm rounded border font-body text-body-md ${
                                isLocked
                                  ? lockedFieldClass
                                  : 'border-light-outline-variant/70 dark:border-dark-outline-variant/80 hover:border-light-outline dark:hover:border-dark-outline focus:border-light-primary dark:focus:border-dark-primary bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant'
                              }`}
                            />
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-gutter-xs shrink-0 self-end md:self-start">
                          <button
                            onKeyDown={(e) => handleStepKeyDown(e, index)}
                            type="button"
                            disabled={isLocked || index === 0}
                            onClick={() => handleMoveStep(index, -1)}
                            aria-label={`Mover etapa ${index + 1} para cima`}
                            className="min-h-[44px] px-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high inline-flex items-center gap-1 font-label text-label-sm disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                          >
                            <ArrowUp className="w-[14px] h-[14px]" aria-hidden="true" />
                            <span>Subir</span>
                          </button>
                          <button
                            onKeyDown={(e) => handleStepKeyDown(e, index)}
                            type="button"
                            disabled={isLocked || index === draft.steps.length - 1}
                            onClick={() => handleMoveStep(index, 1)}
                            aria-label={`Mover etapa ${index + 1} para baixo`}
                            className="min-h-[44px] px-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high inline-flex items-center gap-1 font-label text-label-sm disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                          >
                            <ArrowDown className="w-[14px] h-[14px]" aria-hidden="true" />
                            <span>Descer</span>
                          </button>
                          <button
                            onKeyDown={(e) => handleStepKeyDown(e, index)}
                            type="button"
                            disabled={isLocked}
                            onClick={() => handleDuplicateStep(step.id)}
                            aria-label={`Duplicar etapa ${index + 1}`}
                            title="Duplicar etapa"
                            className="min-h-[44px] px-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high inline-flex items-center gap-1 font-label text-label-sm disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                          >
                            <Copy className="w-[14px] h-[14px]" aria-hidden="true" />
                            <span>Duplicar</span>
                          </button>
                          <button
                            onKeyDown={(e) => handleStepKeyDown(e, index)}
                            type="button"
                            disabled={isLocked}
                            onClick={() => handleDeleteStep(step.id)}
                            aria-label={`Remover etapa ${index + 1}`}
                            className="min-h-[44px] w-[44px] rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-error-container/60 dark:hover:bg-dark-error-container hover:text-light-error dark:hover:text-dark-error inline-flex items-center justify-center disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                          >
                            <Trash2 className="w-[16px] h-[16px]" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            /* Reading / Export Preview — ALWAYS light paper, never inherits dark mode */
            <div
              role="tabpanel"
              id="panel-preview"
              aria-labelledby="tab-preview"
              className="paper-sheet rounded-lg border border-[#CBD5E1] p-gutter-md md:p-gutter-xl flex flex-col gap-gutter-md"
            >
              <div className="flex flex-wrap items-center gap-gutter-sm">
                <span className="font-mono text-mono-md px-gutter-sm py-gutter-xs rounded-sm bg-[#EDF2FA] border border-[#CBD5E1] text-[#0F172A] tabular-nums">
                  {draft.id}
                </span>
                <span className="font-mono text-mono-md px-gutter-sm py-gutter-xs rounded-sm bg-[#E8EAFF] border border-[#C7D2FE] text-[#241C8E] tabular-nums">
                  {draft.version}
                </span>
                <StatusBadge status={draft.status} forceLightPaper />
              </div>

              <h2 className="font-headline text-headline-md text-[#0F172A] break-words">
                {draft.title} ({draft.version})
              </h2>
              <p className="font-body text-body-md text-[#445066] max-w-prose">
                Pré-visualização em papel claro para impressão em PDF,
                exportação DOCX ou leitura técnica. Responsável declarado:{' '}
                <strong className="text-[#0F172A]">{draft.author}</strong>.
              </p>

              <div className="p-gutter-md rounded border border-[#B45309] bg-[#FEF3C7] text-[#78350F] font-body text-body-md">
                <strong>Aviso de segurança:</strong> {draft.safetySummary}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-sm">
                {draft.params.map((p) => (
                  <div
                    key={p.id}
                    className="p-gutter-sm rounded border border-[#CBD5E1] bg-[#F4F7FC]"
                  >
                    <span className="block font-label text-label-sm text-[#445066]">
                      {p.label}
                    </span>
                    <span className="font-mono text-mono-md text-[#0F172A] break-words">
                      {p.value}
                    </span>
                  </div>
                ))}
              </div>

              <ol className="list-decimal pl-gutter-lg flex flex-col gap-gutter-sm text-[#0F172A]">
                {draft.steps.map((s) => (
                  <li key={s.id} className="font-body text-body-lg">
                    <strong>
                      {checklistOn ? `[${s.checked ? '✓' : ' '}] ` : ''}
                      {s.title}
                    </strong>
                    <p className="font-body text-body-md text-[#445066] max-w-prose">
                      {s.detail}
                    </p>
                    {s.note?.trim() && (
                      <p className="font-body text-body-md text-[#1E3A5F] mt-1 max-w-prose">
                        <strong>Observação de inspeção:</strong> {s.note}
                      </p>
                    )}
                  </li>
                ))}
              </ol>

              {draft.lastApproval && (
                <div className="pt-gutter-sm border-t border-[#CBD5E1] font-body text-body-md text-[#445066]">
                  <strong className="text-[#0F172A]">
                    Última revisão local declarada:
                  </strong>{' '}
                  {draft.lastApproval.decision} · {draft.lastApproval.reviewer} ·{' '}
                  <span className="tabular-nums">
                    {formatPtBrDateTime(draft.lastApproval.decidedAt)}
                  </span>
                  {draft.lastApproval.comment
                    ? ` — ${draft.lastApproval.comment}`
                    : ''}
                  <span className="block font-label text-label-sm mt-0.5">
                    Registro local sem autenticação; não substitui aprovação
                    técnica formal.
                  </span>
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      <ExportModal
        doc={draft}
        isOpen={exportOpen}
        defaultFormat={preferences.defaultExportFormat}
        onClose={() => setExportOpen(false)}
      />

      <ConfirmDialog
        isOpen={pendingNavTo !== null}
        variant="danger"
        title="Descartar alterações não salvas?"
        description="Existem edições locais pendentes neste documento. Se sair agora sem salvar o rascunho, essas alterações serão perdidas."
        confirmLabel="Sair sem salvar"
        cancelLabel="Continuar editando"
        onConfirm={() => {
          const to = pendingNavTo;
          setPendingNavTo(null);
          if (to) {
            setIsDirty(false);
            loadedDocIdRef.current = null;
            navigate(to);
          }
        }}
        onCancel={() => setPendingNavTo(null)}
      />

      <ConfirmDialog
        isOpen={archiveConfirmOpen}
        variant="danger"
        title={`Arquivar ${draft.id}?`}
        description="O documento será marcado como Arquivado e ficará protegido contra edição direta. O histórico de revisões permanecerá preservado."
        confirmLabel="Arquivar documento"
        onConfirm={() => void handleConfirmArchive()}
        onCancel={() => setArchiveConfirmOpen(false)}
      />

      <ConfirmDialog
        isOpen={publishConfirmOpen}
        title={`Publicar ${draft.id} localmente?`}
        description={`A versão atual (${draft.version}) será gravada como snapshot imutável no armazenamento local. Edições futuras exigirão uma nova revisão ou reversão para rascunho.`}
        confirmLabel="Publicar localmente"
        onConfirm={() => void handleConfirmPublish()}
        onCancel={() => setPublishConfirmOpen(false)}
      />
    </div>
  );
}
