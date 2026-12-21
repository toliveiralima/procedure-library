import {
  ArrowLeft,
  ArrowLeftRight,
  Edit,
  Equal,
  History,
  Info,
  Lock,
  Minus,
  PenLine,
  Plus,
  ShieldAlert,
  Undo2,
  Upload,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { ConfirmDialog } from '../components/ConfirmDialog.tsx';
import { StatusBadge } from '../components/StatusBadge.tsx';
import { useLibrary } from '../context/LibraryContext.tsx';
import type {
  ApprovalDecision,
  ProcedureSnapshot,
} from '../types/procedure.ts';
import {
  computeDocumentDiff,
  createSnapshot,
  findComparisonPair,
  formatPtBrDate,
  formatPtBrDateTime,
  publishDocumentLocally,
  recordLocalApproval,
  restoreSnapshotAsNewRevision,
  revertDocumentToDraft,
} from '../utils/procedureLogic.ts';

export function RevisionsPage() {
  const { documents, preferences, saveDoc, globalSearch, showToast } =
    useLibrary();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const requestedId = searchParams.get('doc');
  const fromState = (location.state as { from?: string } | null)?.from;

  const queueDocs = useMemo(() => {
    const sorted = [...documents].sort((a, b) => {
      const priority = (s: string) =>
        s === 'Em revisão' ? 0 : s === 'Rascunho' ? 1 : s === 'Publicado' ? 2 : 3;
      return priority(a.status) - priority(b.status);
    });
    const q = globalSearch.trim().toLowerCase();
    if (!q) return sorted;
    return sorted.filter((d) =>
      `${d.id} ${d.title} ${d.version} ${d.author}`.toLowerCase().includes(q)
    );
  }, [documents, globalSearch]);

  const [selectedId, setSelectedId] = useState<string>(
    requestedId || ''
  );

  useEffect(() => {
    if (requestedId) {
      setSelectedId(requestedId);
    }
  }, [requestedId]);

  const [mobileDiffSide, setMobileDiffSide] = useState<'before' | 'after'>(
    'after'
  );
  const [restoreTarget, setRestoreTarget] =
    useState<ProcedureSnapshot | null>(null);
  const [publishConfirmOpen, setPublishConfirmOpen] = useState(false);

  const [leftKey, setLeftKey] = useState<string>('');
  const [rightKey, setRightKey] = useState<string>('head');
  const [reviewerName, setReviewerName] = useState<string>(
    preferences.defaultAuthor
  );
  const [approvalDecision, setApprovalDecision] = useState<ApprovalDecision>(
    'Aprovado localmente'
  );
  const [approvalComment, setApprovalComment] = useState<string>('');

  useEffect(() => {
    setReviewerName(preferences.defaultAuthor);
  }, [preferences.defaultAuthor]);

  const selectedDoc =
    queueDocs.find((d) => d.id === selectedId) ??
    documents.find((d) => d.id === selectedId) ??
    queueDocs[0] ??
    documents[0];

  const versionOptions = useMemo(() => {
    if (!selectedDoc) return [];
    const headSnap = createSnapshot(
      selectedDoc,
      'Versão atual no acervo local',
      selectedDoc.status === 'Publicado'
    );
    const items: Array<{ key: string; label: string; snap: ProcedureSnapshot }> =
      [
        {
          key: 'head',
          label: `${selectedDoc.version} (Atual · ${selectedDoc.status})`,
          snap: headSnap,
        },
      ];
    selectedDoc.history.forEach((h, idx) => {
      items.push({
        key: `hist-${idx}`,
        label: `${h.version} (${h.immutable && h.status === 'Publicado' ? 'Publicada · Imutável' : h.status} · ${formatPtBrDate(h.updatedAt)})`,
        snap: h,
      });
    });
    return items;
  }, [selectedDoc]);

  useEffect(() => {
    if (!selectedDoc) return;
    const { baseline } = findComparisonPair(selectedDoc);
    if (baseline) {
      const idx = selectedDoc.history.indexOf(baseline);
      setLeftKey(idx >= 0 ? `hist-${idx}` : 'head');
    } else {
      setLeftKey(selectedDoc.history.length > 0 ? 'hist-0' : '');
    }
    setRightKey('head');
  }, [selectedDoc?.id]);

  const comparison = useMemo(() => {
    if (!selectedDoc) return null;
    const defaultPair = findComparisonPair(selectedDoc);
    const leftEntry = versionOptions.find((o) => o.key === leftKey);
    const rightEntry = versionOptions.find((o) => o.key === rightKey);

    const baseline =
      leftKey === ''
        ? defaultPair.baseline
        : (leftEntry?.snap ?? defaultPair.baseline);
    const current = rightEntry?.snap ?? defaultPair.current;
    const diff = computeDocumentDiff(baseline, current);
    return { baseline, current, diff };
  }, [selectedDoc, versionOptions, leftKey, rightKey]);

  const handleRecordApproval = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDoc) return;
    const updated = recordLocalApproval(selectedDoc, {
      reviewer: reviewerName.trim() || preferences.defaultAuthor,
      decision: approvalDecision,
      comment: approvalComment,
    });
    try {
      await saveDoc(updated, {
        mode: 'update',
        expectedRevisionToken: selectedDoc.revisionToken,
        allowImmutableTransition: true,
      });
      setApprovalComment('');
      showToast(
        `Parecer local "${approvalDecision}" registrado no histórico de ${updated.id}.`
      );
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : 'Falha ao registrar parecer local.',
        'error'
      );
    }
  };

  const handleConfirmPublishLocal = async () => {
    if (!selectedDoc) return;
    const updated = publishDocumentLocally(
      selectedDoc,
      'Publicação local realizada a partir da tela de Revisões.'
    );
    try {
      await saveDoc(updated, {
        mode: 'update',
        expectedRevisionToken: selectedDoc.revisionToken,
        allowImmutableTransition: true,
      });
      setPublishConfirmOpen(false);
      showToast(
        `Versão de ${updated.id} publicada localmente como imutável (${updated.version}).`
      );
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

  const handleRevertDraft = async () => {
    if (!selectedDoc) return;
    const updated = revertDocumentToDraft(
      selectedDoc,
      'Revisão revertida para o status Rascunho no acervo local.'
    );
    try {
      await saveDoc(updated, {
        mode: 'update',
        expectedRevisionToken: selectedDoc.revisionToken,
        allowImmutableTransition: true,
      });
      showToast(
        `Revisão de ${updated.id} revertida para o status Rascunho no acervo local.`
      );
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : 'Falha ao reverter a revisão para rascunho.',
        'error'
      );
    }
  };

  const handleConfirmRestoreSnapshot = async () => {
    if (!selectedDoc || !restoreTarget) return;
    const updated = restoreSnapshotAsNewRevision(
      selectedDoc,
      restoreTarget,
      preferences.defaultAuthor
    );
    try {
      await saveDoc(updated, {
        mode: 'update',
        expectedRevisionToken: selectedDoc.revisionToken,
        allowImmutableTransition: true,
      });
      const restoredVersion = restoreTarget.version;
      setRestoreTarget(null);
      showToast(
        `Versão ${restoredVersion} restaurada de forma não destrutiva como nova revisão ${updated.version}.`
      );
    } catch (err) {
      setRestoreTarget(null);
      showToast(
        err instanceof Error
          ? err.message
          : 'Falha ao restaurar a revisão localmente.',
        'error'
      );
    }
  };

  if (!selectedDoc || !comparison) {
    return (
      <div className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-xl text-center">
        <p className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
          Nenhum documento disponível para comparação de revisões.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-gutter-md min-w-0">
      {fromState === 'detalhe' && (
        <Link
          to={`/detalhe/${encodeURIComponent(selectedDoc.id)}`}
          className="inline-flex items-center gap-gutter-xs min-h-[44px] self-start text-light-primary dark:text-dark-primary hover:underline font-label text-label-sm"
        >
          <ArrowLeft className="w-[16px] h-[16px] shrink-0" aria-hidden="true" />
          <span>Voltar para {selectedDoc.id}</span>
        </Link>
      )}

      <div className="flex flex-wrap items-start justify-between gap-gutter-md">
        <div className="min-w-0">
          <h1 className="font-headline text-display-md-mobile md:text-headline-lg text-light-on-surface dark:text-dark-on-surface">
            Revisões e Comparação de Versões
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant mt-gutter-xs">
            Compare rascunhos com versões publicadas imutáveis ou restaure uma
            versão anterior como nova revisão não destrutiva.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <Link
            to={`/editor/${encodeURIComponent(selectedDoc.id)}`}
            state={{ from: 'revisoes' }}
            className="min-h-[44px] px-gutter-md rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high inline-flex items-center gap-gutter-xs font-label text-label-sm transition-colors"
          >
            <Edit className="w-[16px] h-[16px] shrink-0" aria-hidden="true" />
            <span>Abrir no Editor</span>
          </Link>
          {selectedDoc.status !== 'Rascunho' && (
            <button
              type="button"
              onClick={() => void handleRevertDraft()}
              className="min-h-[44px] px-gutter-md rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high inline-flex items-center gap-gutter-xs font-label text-label-sm transition-colors"
            >
              <Undo2 className="w-[16px] h-[16px] shrink-0" aria-hidden="true" />
              <span>Reverter para rascunho</span>
            </button>
          )}
          {selectedDoc.status !== 'Publicado' && (
            <button
              type="button"
              onClick={() => setPublishConfirmOpen(true)}
              className="min-h-[44px] px-gutter-lg rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:bg-light-primary-container dark:hover:bg-dark-primary-container hover:text-light-on-primary-container dark:hover:text-dark-on-primary-container inline-flex items-center gap-gutter-xs font-label text-label-lg transition-colors"
            >
              <Upload className="w-[17px] h-[17px] shrink-0" aria-hidden="true" />
              <span>Publicar localmente</span>
            </button>
          )}
        </div>
      </div>

      {/* Discrete Demo Note + Distinct Technical Review Alert */}
      <div
        role="note"
        className="flex flex-col sm:flex-row sm:items-center gap-gutter-sm sm:gap-gutter-md px-gutter-md py-gutter-xs rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant"
      >
        <div className="flex items-start gap-gutter-sm flex-1 min-w-0">
          <Info
            className="w-[16px] h-[16px] shrink-0 mt-0.5 text-light-info dark:text-dark-info"
            aria-hidden="true"
          />
          <span className="font-body text-body-md">
            {selectedDoc.isDemoData
              ? 'Registro de demonstração. '
              : 'Registro local. '}
            Publicação e restauração são sempre locais e não destrutivas.
          </span>
        </div>
        <div
          role="alert"
          className="flex items-start sm:items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded border border-light-warning/35 dark:border-dark-warning/45 bg-light-warning-container dark:bg-dark-warning-container text-light-on-warning-container dark:text-dark-on-warning-container shrink-0"
        >
          <ShieldAlert
            className="w-[15px] h-[15px] shrink-0 mt-0.5 sm:mt-0"
            aria-hidden="true"
          />
          <span className="font-label text-label-sm">
            Não substitui revisão técnica qualificada
          </span>
        </div>
      </div>

      {/* Queue + Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md lg:gap-gutter-lg items-start min-w-0">
        <aside
          aria-label="Documentos com revisão"
          className="lg:col-span-4 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-md flex flex-col gap-gutter-sm min-w-0"
        >
          <div className="flex items-center justify-between gap-gutter-xs px-gutter-xs">
            <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
              Fila de revisões
            </h2>
            <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              {queueDocs.length}
            </span>
          </div>
          {queueDocs.map((d) => {
            const active = d.id === selectedDoc.id;
            const prevPub = d.history.find(
              (h) => h.immutable && h.version !== d.version
            );
            return (
              <button
                key={d.id}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedId(d.id)}
                className={`text-left p-gutter-sm rounded-lg flex flex-col gap-gutter-xs min-h-[44px] transition-colors ${
                  active
                    ? 'border-2 border-light-primary dark:border-dark-primary bg-light-surface-container-low dark:bg-dark-surface-container'
                    : 'border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-gutter-xs w-full">
                  <span className="font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                    {d.id}
                  </span>
                  <StatusBadge status={d.status} />
                </div>
                <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface break-words">
                  {d.title}
                </span>
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {active ? 'Selecionado · ' : ''}
                  {prevPub
                    ? `${prevPub.version} → ${d.version}`
                    : `${d.version} (${d.status === 'Publicado' ? 'imutável' : 'em edição'})`}
                </span>
              </button>
            );
          })}
        </aside>

        <section className="lg:col-span-8 flex flex-col gap-gutter-md min-w-0">
          <div className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-md md:p-gutter-lg flex flex-col gap-gutter-md min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-light-outline-variant dark:border-dark-outline-variant pb-gutter-sm">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-gutter-sm">
                  <span className="font-mono text-mono-md px-gutter-sm py-gutter-xs rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface">
                    {selectedDoc.id}
                  </span>
                  <StatusBadge status={selectedDoc.status} />
                </div>
                <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface mt-gutter-xs break-words">
                  {selectedDoc.title}
                </h2>
              </div>
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                Atualizado em {formatPtBrDate(selectedDoc.updatedAt)} ·{' '}
                {selectedDoc.author}
              </span>
            </div>

            {/* Version Pair Selectors */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
              <label className="flex flex-col gap-1 min-w-0">
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Versão base (esquerda)
                </span>
                <select
                  value={leftKey}
                  onChange={(e) => setLeftKey(e.target.value)}
                  className="min-h-[44px] px-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-body text-body-md"
                >
                  <option value="">Automático (última publicada / anterior)</option>
                  {versionOptions.map((opt) => (
                    <option key={`l-${opt.key}`} value={opt.key}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1 min-w-0">
                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Versão comparada (direita)
                </span>
                <select
                  value={rightKey}
                  onChange={(e) => setRightKey(e.target.value)}
                  className="min-h-[44px] px-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-body text-body-md"
                >
                  {versionOptions.map((opt) => (
                    <option key={`r-${opt.key}`} value={opt.key}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {/* Diff legend (icon + symbol + text — never color alone) */}
            <div className="flex flex-wrap items-center gap-gutter-xs font-label text-label-sm">
              <span className="inline-flex items-center gap-1 px-gutter-sm py-gutter-xs rounded-sm border border-light-success/40 dark:border-dark-success/45 bg-light-success-container dark:bg-dark-success-container text-light-on-success-container dark:text-dark-on-success-container">
                <Plus className="w-[14px] h-[14px]" aria-hidden="true" />
                <span>+ Adicionada</span>
              </span>
              <span className="inline-flex items-center gap-1 px-gutter-sm py-gutter-xs rounded-sm border border-light-error/40 dark:border-dark-error/45 bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container">
                <Minus className="w-[14px] h-[14px]" aria-hidden="true" />
                <span>− Removida</span>
              </span>
              <span className="inline-flex items-center gap-1 px-gutter-sm py-gutter-xs rounded-sm border border-light-secondary/40 dark:border-dark-secondary/45 bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container">
                <PenLine className="w-[14px] h-[14px]" aria-hidden="true" />
                <span>~ Alterada</span>
              </span>
              <span className="inline-flex items-center gap-1 px-gutter-sm py-gutter-xs rounded-sm border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant">
                <Equal className="w-[14px] h-[14px]" aria-hidden="true" />
                <span>= Mantida</span>
              </span>
            </div>

            {comparison.baseline &&
              (comparison.diff.titleChanged ||
                comparison.diff.authorChanged ||
                comparison.diff.safetyChanged ||
                comparison.diff.paramsChanged ||
                comparison.diff.safetyItemsChanged ||
                comparison.diff.stepOrderChanged) && (
                <div className="flex flex-wrap items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded border border-light-secondary/35 dark:border-dark-secondary/45 bg-light-secondary-container/60 dark:bg-dark-secondary-container/60 text-light-on-secondary-container dark:text-dark-on-secondary-container font-label text-label-sm">
                  <PenLine className="w-[14px] h-[14px] shrink-0" aria-hidden="true" />
                  <span>
                    Campos alterados além das etapas:{' '}
                    {[
                      comparison.diff.titleChanged ? 'Título' : null,
                      comparison.diff.authorChanged ? 'Responsável' : null,
                      comparison.diff.safetyChanged ? 'Bloco de segurança' : null,
                      comparison.diff.paramsChanged ? 'Parâmetros' : null,
                      comparison.diff.safetyItemsChanged ? 'Itens de segurança/EPIs' : null,
                      comparison.diff.stepOrderChanged ? 'Ordem das etapas' : null,
                    ]
                      .filter(Boolean)
                      .join(', ')}
                    .
                  </span>
                </div>
              )}

            {/* Changed parameters & safety items details */}
            {comparison.baseline &&
              (comparison.diff.paramsChanged ||
                comparison.diff.safetyItemsChanged) && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-sm">
                  {comparison.diff.paramsChanged && comparison.diff.params && (
                    <div className="p-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container flex flex-col gap-1">
                      <span className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
                        Diferenças em parâmetros nominais
                      </span>
                      {comparison.diff.params
                        .filter((p) => p.kind !== 'same')
                        .map((p) => (
                          <div
                            key={`param-${p.paramId}`}
                            className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface break-words"
                          >
                            <span className="font-mono text-label-sm mr-1">
                              {p.kind === 'added'
                                ? '+'
                                : p.kind === 'removed'
                                  ? '−'
                                  : '~'}
                            </span>
                            {p.kind === 'removed' && (
                              <span className="line-through">
                                {p.before?.label}: {p.before?.value}
                              </span>
                            )}
                            {p.kind === 'added' && (
                              <span>
                                {p.after?.label}: {p.after?.value}
                              </span>
                            )}
                            {p.kind === 'modified' && (
                              <span>
                                <strong>{p.after?.label}:</strong>{' '}
                                <span className="line-through opacity-75">
                                  {p.before?.value}
                                </span>{' '}
                                → {p.after?.value}
                              </span>
                            )}
                          </div>
                        ))}
                    </div>
                  )}

                  {comparison.diff.safetyItemsChanged &&
                    comparison.diff.safetyItems && (
                      <div className="p-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container flex flex-col gap-1">
                        <span className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
                          Diferenças em segurança e EPIs
                        </span>
                        {comparison.diff.safetyItems
                          .filter((s) => s.kind !== 'same')
                          .map((s) => (
                            <div
                              key={`safe-${s.itemId}`}
                              className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface break-words"
                            >
                              <span className="font-mono text-label-sm mr-1">
                                {s.kind === 'added'
                                  ? '+'
                                  : s.kind === 'removed'
                                    ? '−'
                                    : '~'}
                              </span>
                              {s.kind === 'removed' && (
                                <span className="line-through">
                                  {s.before?.label}: {s.before?.text}
                                </span>
                              )}
                              {s.kind === 'added' && (
                                <span>
                                  {s.after?.label}: {s.after?.text}
                                </span>
                              )}
                              {s.kind === 'modified' && (
                                <span>
                                  <strong>{s.after?.label}:</strong>{' '}
                                  <span className="line-through opacity-75">
                                    {s.before?.text}
                                  </span>{' '}
                                  → {s.after?.text}
                                </span>
                              )}
                            </div>
                          ))}
                      </div>
                    )}
                </div>
              )}

            {/* Mobile Diff Switcher (< md) */}
            <div
              role="group"
              aria-label="Alternar versão na comparação mobile"
              className="grid grid-cols-2 gap-gutter-xs md:hidden"
            >
              <button
                type="button"
                aria-pressed={mobileDiffSide === 'before'}
                onClick={() => setMobileDiffSide('before')}
                className={`min-h-[44px] px-gutter-sm rounded border font-label text-label-sm transition-colors ${
                  mobileDiffSide === 'before'
                    ? 'border-light-primary dark:border-dark-primary bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                    : 'border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface'
                }`}
              >
                Anterior ({comparison.diff.leftVersion})
              </button>
              <button
                type="button"
                aria-pressed={mobileDiffSide === 'after'}
                onClick={() => setMobileDiffSide('after')}
                className={`min-h-[44px] px-gutter-sm rounded border font-label text-label-sm transition-colors ${
                  mobileDiffSide === 'after'
                    ? 'border-light-primary dark:border-dark-primary bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                    : 'border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface'
                }`}
              >
                Atual ({comparison.diff.rightVersion})
              </button>
            </div>

            {/* Side-by-side desktop / switchable mobile Diff */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
              <div
                className={`${
                  mobileDiffSide === 'before' ? 'flex' : 'hidden md:flex'
                } rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container p-gutter-md flex-col gap-gutter-sm min-w-0`}
              >
                <div className="flex items-center justify-between gap-gutter-xs">
                  <span className="font-mono text-mono-md font-bold text-light-on-surface dark:text-dark-on-surface break-words">
                    {comparison.diff.leftVersion}
                    {comparison.baseline?.immutable
                      ? ' (Publicada · Imutável)'
                      : ' (Anterior)'}
                  </span>
                  <Lock
                    className="w-[17px] h-[17px] text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0"
                    aria-hidden="true"
                  />
                </div>
                <div className="flex flex-col gap-gutter-sm text-body-md">
                  {comparison.diff.steps.map((entry) => {
                    if (entry.kind === 'added') return null;
                    const isRemoved = entry.kind === 'removed';
                    const isModified = entry.kind === 'modified';
                    const boxClass = isRemoved
                      ? 'bg-light-error-container dark:bg-dark-error-container border-light-error/50 dark:border-dark-error/55 text-light-on-error-container dark:text-dark-on-error-container'
                      : isModified
                        ? 'bg-light-secondary-container dark:bg-dark-secondary-container border-light-secondary/45 dark:border-dark-secondary/50 text-light-on-secondary-container dark:text-dark-on-secondary-container'
                        : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface';
                    const Icon = isRemoved ? Minus : isModified ? PenLine : Equal;
                    const statusLabel = isRemoved
                      ? '− Removida'
                      : isModified
                        ? '~ Alterada (antes)'
                        : '= Mantida';
                    return (
                      <div
                        key={`left-${entry.stepId}`}
                        className={`p-gutter-sm rounded border ${boxClass}`}
                      >
                        <span className="font-label text-label-sm inline-flex items-center gap-1 mb-0.5">
                          <Icon className="w-[14px] h-[14px] shrink-0" aria-hidden="true" />
                          <span>
                            {entry.indexLabel} · {statusLabel}
                          </span>
                        </span>
                        <p className={`font-medium break-words ${isRemoved ? 'line-through' : ''}`}>
                          {entry.before?.title}
                        </p>
                        {entry.before?.detail && (isRemoved || isModified) && (
                          <p className={`mt-1 text-body-md opacity-90 break-words ${isRemoved ? 'line-through' : ''}`}>
                            {entry.before.detail}
                          </p>
                        )}
                        {entry.before?.note?.trim() && (isRemoved || isModified) && (
                          <p className="mt-1 font-label text-label-sm opacity-90 break-words">
                            Observação: {entry.before.note}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div
                className={`${
                  mobileDiffSide === 'after' ? 'flex' : 'hidden md:flex'
                } rounded-lg border border-light-primary dark:border-dark-primary bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-md flex-col gap-gutter-sm min-w-0`}
              >
                <div className="flex items-center justify-between gap-gutter-xs">
                  <span className="font-mono text-mono-md font-bold text-light-primary dark:text-dark-primary break-words">
                    {comparison.diff.rightVersion}
                    {comparison.baseline ? ` (${comparison.current.status})` : ''}
                  </span>
                  <ArrowLeftRight
                    className="w-[17px] h-[17px] text-light-primary dark:text-dark-primary shrink-0"
                    aria-hidden="true"
                  />
                </div>
                <div className="flex flex-col gap-gutter-sm text-body-md">
                  {comparison.baseline ? (
                    comparison.diff.steps.map((entry) => {
                      if (entry.kind === 'removed') return null;
                      const isAdded = entry.kind === 'added';
                      const isModified = entry.kind === 'modified';
                      const boxClass = isAdded
                        ? 'bg-light-success-container dark:bg-dark-success-container border-light-success/50 dark:border-dark-success/55 text-light-on-success-container dark:text-dark-on-success-container'
                        : isModified
                          ? 'bg-light-secondary-container dark:bg-dark-secondary-container border-light-secondary/45 dark:border-dark-secondary/50 text-light-on-secondary-container dark:text-dark-on-secondary-container'
                          : 'bg-light-surface-container-low dark:bg-dark-surface-container border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface';
                      const Icon = isAdded ? Plus : isModified ? PenLine : Equal;
                      const statusLabel = isAdded
                        ? '+ Adicionada'
                        : isModified
                          ? '~ Atualizada'
                          : '= Mantida';
                      return (
                        <div
                          key={`right-${entry.stepId}`}
                          className={`p-gutter-sm rounded border ${boxClass}`}
                        >
                          <span className="font-label text-label-sm inline-flex flex-wrap items-center gap-1 mb-0.5">
                            <Icon className="w-[14px] h-[14px] shrink-0" aria-hidden="true" />
                            <span>
                              {entry.indexLabel} · {statusLabel}
                              {typeof entry.movedFrom === 'number' &&
                              typeof entry.movedTo === 'number' &&
                              entry.movedFrom !== entry.movedTo
                                ? ` · movida de #${entry.movedFrom} para #${entry.movedTo}`
                                : ''}
                            </span>
                          </span>
                          <p className="font-medium break-words">
                            {entry.after?.title}
                          </p>
                          {entry.after?.detail && (isAdded || isModified) && (
                            <p className="mt-1 text-body-md opacity-90 break-words">
                              {entry.after.detail}
                            </p>
                          )}
                          {entry.after?.note?.trim() && (isAdded || isModified) && (
                            <p className="mt-1 font-label text-label-sm opacity-90 break-words">
                              Observação: {entry.after.note}
                            </p>
                          )}
                        </div>
                      );
                    })
                  ) : (
                    <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Nenhuma revisão pendente aberta para este documento. Crie
                      uma nova revisão no editor para comparar alterações.
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Local Approval / Review Registration */}
          <form
            onSubmit={(e) => void handleRecordApproval(e)}
            className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-md md:p-gutter-lg flex flex-col gap-gutter-md min-w-0"
          >
            <div className="flex flex-col gap-0.5">
              <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
                Registrar revisão local
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Salva um parecer local declarado no histórico deste procedimento
                (sem autenticação; não substitui assinatura técnica formal).
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              <label className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
                  Revisor declarado
                </span>
                <input
                  type="text"
                  value={reviewerName}
                  onChange={(e) => setReviewerName(e.target.value)}
                  placeholder="Nome do responsável pela revisão"
                  className="min-h-[44px] px-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-body text-body-md"
                />
              </label>

              <fieldset className="flex flex-col gap-gutter-xs">
                <legend className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface mb-gutter-xs">
                  Decisão local
                </legend>
                <div className="flex flex-wrap gap-gutter-md min-h-[44px] items-center">
                  <label className="inline-flex items-center gap-gutter-xs font-body text-body-md text-light-on-surface dark:text-dark-on-surface cursor-pointer">
                    <input
                      type="radio"
                      name="approval-decision"
                      checked={approvalDecision === 'Aprovado localmente'}
                      onChange={() => setApprovalDecision('Aprovado localmente')}
                      className="w-4 h-4 accent-light-primary dark:accent-dark-primary"
                    />
                    <span>Aprovado localmente</span>
                  </label>
                  <label className="inline-flex items-center gap-gutter-xs font-body text-body-md text-light-on-surface dark:text-dark-on-surface cursor-pointer">
                    <input
                      type="radio"
                      name="approval-decision"
                      checked={approvalDecision === 'Ajustes solicitados'}
                      onChange={() => setApprovalDecision('Ajustes solicitados')}
                      className="w-4 h-4 accent-light-primary dark:accent-dark-primary"
                    />
                    <span>Ajustes solicitados</span>
                  </label>
                </div>
              </fieldset>
            </div>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
                Comentário do parecer (opcional)
              </span>
              <input
                type="text"
                value={approvalComment}
                onChange={(e) => setApprovalComment(e.target.value)}
                placeholder="Ex.: Conferido preenchimento dos campos obrigatórios e critérios de segurança."
                className="min-h-[44px] px-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-body text-body-md"
              />
            </label>

            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {selectedDoc.lastApproval
                  ? `Último parecer: ${selectedDoc.lastApproval.decision} · ${selectedDoc.lastApproval.reviewer} (${formatPtBrDateTime(selectedDoc.lastApproval.decidedAt)})`
                  : 'Nenhum parecer local registrado neste procedimento.'}
              </span>
              <button
                type="submit"
                className="min-h-[44px] px-gutter-md rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high font-label text-label-sm transition-colors"
              >
                Registrar parecer local
              </button>
            </div>
          </form>

          {/* Revision history table with non-destructive restore */}
          <div className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-md md:p-gutter-lg flex flex-col gap-gutter-md min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
                Histórico reversível (autor declarado)
              </h2>
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Restaurar cria nova revisão sem apagar versões publicadas
              </span>
            </div>
            <div className="w-full overflow-x-auto">
              <table role="table" className="max-md:block w-full text-left border-collapse">
                <caption className="sr-only">
                  Histórico de revisões e restauração não destrutiva de {selectedDoc.id}
                </caption>
                <thead role="rowgroup" className="max-md:sr-only bg-light-surface-container-low dark:bg-dark-surface-container">
                  <tr role="row" className="border-b border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-sm">
                    <th role="columnheader" scope="col" className="py-gutter-sm px-gutter-sm whitespace-nowrap">
                      Versão
                    </th>
                    <th role="columnheader" scope="col" className="py-gutter-sm px-gutter-sm whitespace-nowrap">
                      Status
                    </th>
                    <th role="columnheader" scope="col" className="py-gutter-sm px-gutter-sm whitespace-nowrap">
                      Atualização
                    </th>
                    <th role="columnheader" scope="col" className="py-gutter-sm px-gutter-sm min-w-[180px]">
                      Resumo
                    </th>
                    <th role="columnheader" scope="col" className="py-gutter-sm px-gutter-sm text-right whitespace-nowrap">
                      Ação
                    </th>
                  </tr>
                </thead>
                <tbody role="rowgroup" className="max-md:block divide-y divide-light-outline-variant dark:divide-dark-outline-variant font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
                  {selectedDoc.history.length === 0 ? (
                    <tr role="row" className="max-md:block">
                      <td
                        role="cell"
                        colSpan={5}
                        className="max-md:block py-gutter-md px-gutter-sm text-center text-light-on-surface-variant dark:text-dark-on-surface-variant"
                      >
                        Nenhuma revisão registrada no histórico deste documento.
                      </td>
                    </tr>
                  ) : null}
                  {selectedDoc.history.map((h, i) => {
                    const isHead =
                      i === 0 && h.version === selectedDoc.version;
                    return (
                      <tr role="row"
                        key={`${h.version}-${i}`}
                        className="max-md:block max-md:py-2 hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors"
                      >
                        <td role="cell" className="max-md:block max-md:whitespace-normal max-md:[overflow-wrap:anywhere] max-md:py-1 py-gutter-sm px-gutter-sm font-mono text-mono-md whitespace-nowrap tabular-nums">
                          <span aria-hidden="true" className="md:hidden font-semibold">Versão · </span>
                          {h.version}
                        </td>
                        <td role="cell" className="max-md:block max-md:whitespace-normal max-md:[overflow-wrap:anywhere] max-md:py-1 py-gutter-sm px-gutter-sm whitespace-nowrap">
                          <span aria-hidden="true" className="md:hidden font-semibold">Status · </span>
                          {h.immutable && h.status === 'Publicado'
                            ? 'Publicado (imutável)'
                            : h.status}
                        </td>
                        <td role="cell" className="max-md:block max-md:whitespace-normal max-md:[overflow-wrap:anywhere] max-md:py-1 py-gutter-sm px-gutter-sm tabular-nums whitespace-nowrap">
                          <span aria-hidden="true" className="md:hidden font-semibold">Atualização · </span>
                          {formatPtBrDateTime(h.updatedAt)}
                        </td>
                        <td role="cell" className="max-md:block max-md:whitespace-normal max-md:[overflow-wrap:anywhere] max-md:py-1 py-gutter-sm px-gutter-sm">
                          <span aria-hidden="true" className="md:hidden font-semibold">Resumo · </span>
                          <span className="block">{h.changeSummary}</span>
                          <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            Autor: {h.author}
                          </span>
                          {h.approval && (
                            <span className="block font-label text-label-sm text-light-primary dark:text-dark-primary mt-0.5 tabular-nums">
                              {h.approval.decision} · {h.approval.reviewer} ·{' '}
                              {formatPtBrDateTime(h.approval.decidedAt)}
                            </span>
                          )}
                        </td>
                        <td role="cell" className="max-md:block max-md:whitespace-normal max-md:[overflow-wrap:anywhere] max-md:py-1 py-gutter-sm px-gutter-sm text-right whitespace-nowrap">
                          {isHead ? (
                            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                              Versão atual
                            </span>
                          ) : (
                            <button
                              type="button"
                              aria-label={`Restaurar versão ${h.version}`}
                              onClick={() => setRestoreTarget(h)}
                              className="max-md:w-full min-h-[44px] md:min-h-[36px] px-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface hover:border-light-primary dark:hover:border-dark-primary inline-flex items-center gap-1 font-label text-label-sm transition-colors"
                            >
                              <History className="w-[14px] h-[14px]" aria-hidden="true" />
                              <span>Restaurar</span>
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </div>

      <ConfirmDialog
        isOpen={Boolean(restoreTarget)}
        title={
          restoreTarget
            ? `Restaurar ${restoreTarget.version} como nova revisão?`
            : 'Restaurar revisão'
        }
        description={
          restoreTarget
            ? `Uma nova revisão em status Em revisão será criada com o conteúdo de ${restoreTarget.version}. A versão atual (${selectedDoc.version}) e todas as versões publicadas permanecerão intactas no histórico.`
            : ''
        }
        confirmLabel="Criar nova revisão restaurada"
        onConfirm={() => void handleConfirmRestoreSnapshot()}
        onCancel={() => setRestoreTarget(null)}
      />

      <ConfirmDialog
        isOpen={publishConfirmOpen}
        title={`Publicar ${selectedDoc.id} localmente?`}
        description="A versão publicada será gravada como snapshot imutável no acervo local. Para editar depois, será necessário criar uma nova revisão ou reverter para rascunho."
        confirmLabel="Publicar localmente"
        onConfirm={() => void handleConfirmPublishLocal()}
        onCancel={() => setPublishConfirmOpen(false)}
      />
    </div>
  );
}
