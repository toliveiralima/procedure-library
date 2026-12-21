import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Copy,
  Download,
  Edit3,
  GitBranch,
  Info,
  Lock,
  Printer,
  Star,
  Undo2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ConfirmDialog } from '../components/ConfirmDialog.tsx';
import { ExportModal } from '../components/ExportModal.tsx';
import { StatusBadge } from '../components/StatusBadge.tsx';
import { useLibrary } from '../context/LibraryContext.tsx';
import {
  createNewRevisionFromPublished,
  duplicateDocument,
  formatPtBrDate,
  formatPtBrDateTime,
  isChecklistActive,
  revertDocumentToDraft,
} from '../utils/procedureLogic.ts';

type SectionId = 'sec-dados' | 'sec-epis' | 'sec-etapas';

export function DetailPage() {
  const { docId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const {
    documents,
    preferences,
    saveDoc,
    toggleFavorite,
    recordRecent,
    showToast,
    loading,
  } = useLibrary();
  const [exportOpen, setExportOpen] = useState(false);
  const [revertConfirmOpen, setRevertConfirmOpen] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [activeSection, setActiveSection] = useState<SectionId>('sec-dados');

  const decodedId = docId ? decodeURIComponent(docId) : 'PROC-EQP-042';
  const doc = documents.find((d) => d.id === decodedId);
  const favKey = doc ? `doc:${doc.id}` : '';
  const isFavorited = favKey
    ? (preferences.favorites ?? []).includes(favKey)
    : false;

  useEffect(() => {
    if (doc?.id) {
      recordRecent(`doc:${doc.id}`);
    }
  }, [doc?.id, recordRecent]);

  const fromState = (location.state as { from?: string } | null)?.from;
  const backLink =
    fromState === 'overview'
      ? { to: '/', label: 'Voltar para Visão geral' }
      : fromState === 'revisoes'
        ? { to: '/revisoes', label: 'Voltar para Revisões' }
        : { to: '/biblioteca', label: 'Voltar para Biblioteca' };

  if (loading) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-lg"
      >
        <span className="font-body text-body-md text-light-primary dark:text-dark-primary">
          Carregando documento local...
        </span>
      </div>
    );
  }

  if (!doc) {
    return (
      <div className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-xl text-center flex flex-col items-center gap-gutter-md">
        <h1 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
          Documento não encontrado: {decodedId}
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Verifique o código ou volte para a biblioteca local.
        </p>
        <Link
          to="/biblioteca"
          className="min-h-[44px] px-gutter-lg rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:bg-light-primary-container dark:hover:bg-dark-primary-container hover:text-light-on-primary-container dark:hover:text-dark-on-primary-container inline-flex items-center gap-gutter-sm font-label text-label-lg transition-colors"
        >
          <ArrowLeft className="w-[18px] h-[18px]" aria-hidden="true" />
          <span>Voltar para Biblioteca</span>
        </Link>
      </div>
    );
  }

  const isImmutable = doc.status === 'Publicado' || doc.status === 'Arquivado';
  const checklistOn = isChecklistActive(doc);

  const handleCopyCode = async () => {
    const label = `${doc.id} (${doc.version})`;
    try {
      await navigator.clipboard.writeText(label);
      setCopiedCode(true);
      showToast(`Código copiado: ${label}.`);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      showToast(`Copie manualmente: ${label}.`, 'info');
    }
  };

  const handleConfirmRevertDraft = async () => {
    const updated = revertDocumentToDraft(doc);
    try {
      await saveDoc(updated, {
        mode: 'update',
        expectedRevisionToken: doc.revisionToken,
        allowImmutableTransition: true,
      });
      setRevertConfirmOpen(false);
      showToast(
        `${doc.id} revertido localmente para Rascunho (${doc.version} preservada no histórico).`
      );
    } catch (err) {
      setRevertConfirmOpen(false);
      showToast(
        err instanceof Error
          ? err.message
          : 'Falha ao reverter o documento localmente.',
        'error'
      );
    }
  };

  const handlePrimaryAction = async () => {
    if (isImmutable) {
      const rev = createNewRevisionFromPublished(doc, preferences.defaultAuthor);
      try {
        await saveDoc(rev, {
          mode: 'update',
          expectedRevisionToken: doc.revisionToken,
          allowImmutableTransition: true,
        });
        showToast(`Nova revisão ${rev.version} criada para ${rev.id}.`);
        navigate(`/editor/${encodeURIComponent(rev.id)}`, {
          state: { from: 'detalhe' },
        });
      } catch (err) {
        showToast(
          err instanceof Error
            ? err.message
            : 'Falha ao criar nova revisão localmente.',
          'error'
        );
      }
    } else {
      navigate(`/editor/${encodeURIComponent(doc.id)}`, {
        state: { from: 'detalhe' },
      });
    }
  };

  const handleDuplicate = async () => {
    const copy = duplicateDocument(doc, documents, preferences.defaultAuthor);
    try {
      await saveDoc(copy, { mode: 'create' });
      showToast(`Cópia ${copy.id} criada como rascunho local.`);
      navigate(`/editor/${encodeURIComponent(copy.id)}`, {
        state: { from: 'detalhe' },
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

  const tocItems: Array<{ id: SectionId; label: string }> = [
    { id: 'sec-dados', label: '1. Parâmetros Nominais' },
    { id: 'sec-epis', label: '2. Pré-requisitos e EPIs' },
    { id: 'sec-etapas', label: '3. Etapas de Inspeção' },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start min-w-0">
      {/* Main column */}
      <div className="lg:col-span-9 flex flex-col gap-gutter-md min-w-0">
        {/* Outer action bar (inherits app light/dark theme) */}
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm no-print">
          <Link
            to={backLink.to}
            className="inline-flex items-center gap-gutter-xs min-h-[44px] text-light-primary dark:text-dark-primary hover:underline font-label text-label-lg"
          >
            <ArrowLeft className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
            <span>{backLink.label}</span>
          </Link>

          <div className="flex flex-wrap items-center gap-gutter-sm">
            <button
              type="button"
              aria-pressed={isFavorited}
              onClick={() => {
                void toggleFavorite(favKey);
                showToast(
                  isFavorited
                    ? `${doc.id} removido dos favoritos.`
                    : `${doc.id} salvo nos favoritos.`
                );
              }}
              className="inline-flex items-center gap-gutter-xs min-h-[44px] px-gutter-md rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container font-label text-label-sm transition-colors"
            >
              <Star
                className={`w-[16px] h-[16px] shrink-0 ${
                  isFavorited
                    ? 'fill-current text-light-primary dark:text-dark-primary'
                    : ''
                }`}
                aria-hidden="true"
              />
              <span>{isFavorited ? 'Favorito' : 'Favoritar'}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleCopyCode()}
              className="inline-flex items-center gap-gutter-xs min-h-[44px] px-gutter-md rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container font-label text-label-sm transition-colors"
            >
              {copiedCode ? (
                <Check className="w-[16px] h-[16px] shrink-0 text-light-success dark:text-dark-success" aria-hidden="true" />
              ) : (
                <Copy className="w-[16px] h-[16px] shrink-0" aria-hidden="true" />
              )}
              <span>{copiedCode ? 'Código copiado' : 'Copiar código'}</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-gutter-xs min-h-[44px] px-gutter-md rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container font-label text-label-sm transition-colors"
            >
              <Printer className="w-[16px] h-[16px] shrink-0" aria-hidden="true" />
              <span>Imprimir</span>
            </button>

            <button
              type="button"
              onClick={() => setExportOpen(true)}
              className="inline-flex items-center gap-gutter-xs min-h-[44px] px-gutter-md rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container font-label text-label-sm transition-colors"
            >
              <Download className="w-[16px] h-[16px] shrink-0" aria-hidden="true" />
              <span>Exportar</span>
            </button>

            <button
              type="button"
              onClick={() => void handleDuplicate()}
              className="inline-flex items-center gap-gutter-xs min-h-[44px] px-gutter-md rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container font-label text-label-sm transition-colors"
            >
              <Copy className="w-[16px] h-[16px] shrink-0" aria-hidden="true" />
              <span>Duplicar</span>
            </button>

            {doc.status === 'Publicado' && (
              <button
                type="button"
                onClick={() => setRevertConfirmOpen(true)}
                className="inline-flex items-center gap-gutter-xs min-h-[44px] px-gutter-md rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container font-label text-label-sm transition-colors"
              >
                <Undo2 className="w-[16px] h-[16px] shrink-0" aria-hidden="true" />
                <span>Reverter</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => void handlePrimaryAction()}
              className="inline-flex items-center gap-gutter-xs min-h-[44px] px-gutter-lg rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:bg-light-primary-container dark:hover:bg-dark-primary-container hover:text-light-on-primary-container dark:hover:text-dark-on-primary-container font-label text-label-lg transition-colors"
            >
              {isImmutable ? (
                <GitBranch className="w-[17px] h-[17px] shrink-0" aria-hidden="true" />
              ) : (
                <Edit3 className="w-[17px] h-[17px] shrink-0" aria-hidden="true" />
              )}
              <span>
                {isImmutable ? 'Criar nova revisão' : 'Abrir no Editor'}
              </span>
            </button>
          </div>
        </div>

        {/* Discrete note explaining paper sheet stays light for print/export fidelity */}
        <div
          role="note"
          className="no-print flex items-start gap-gutter-sm px-gutter-md py-gutter-xs rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant"
        >
          <Info
            className="w-[16px] h-[16px] shrink-0 mt-0.5 text-light-info dark:text-dark-info"
            aria-hidden="true"
          />
          <span className="font-body text-body-md">
            {doc.isDemoData
              ? 'Registro fictício de demonstração. '
              : 'Documento local criado ou importado neste navegador. '}
            O documento mantém fundo de papel claro mesmo no tema escuro para
            fidelidade de leitura, impressão e exportação (MD / PDF / DOCX).
          </span>
        </div>

        {/* Technical Document Paper Sheet — NEVER inherits dark mode */}
        <article className="paper-sheet rounded-lg border border-[#CBD5E1] p-gutter-md md:p-gutter-xl flex flex-col gap-gutter-lg min-w-0">
          {/* Document Header */}
          <header className="pb-gutter-lg border-b border-[#CBD5E1] flex flex-col gap-gutter-md">
            <div className="flex flex-wrap items-center gap-gutter-sm">
              <span className="font-mono text-mono-md px-gutter-sm py-gutter-xs rounded-sm bg-[#EDF2FA] border border-[#CBD5E1] text-[#0F172A] tabular-nums">
                {doc.id}
              </span>
              <span className="font-mono text-mono-md px-gutter-sm py-gutter-xs rounded-sm bg-[#E8EAFF] border border-[#C7D2FE] text-[#241C8E] tabular-nums">
                {doc.version}
              </span>
              <StatusBadge status={doc.status} forceLightPaper />
              <span className="font-label text-label-sm px-gutter-sm py-gutter-xs rounded-sm border border-[#CBD5E1] bg-[#F8FAFC] text-[#445066]">
                {doc.isDemoData ? 'Demonstração' : 'Acervo local'}
              </span>
            </div>

            <h1 className="font-headline text-display-md-mobile md:text-headline-lg text-[#0F172A] text-balance break-words">
              {doc.title}
            </h1>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md pt-gutter-sm border-t border-[#E2E8F0]">
              <div>
                <span className="block font-label text-label-sm text-[#445066]">
                  Responsável declarado
                </span>
                <span className="font-body text-body-md text-[#0F172A]">
                  {doc.author}
                </span>
              </div>
              <div>
                <span className="block font-label text-label-sm text-[#445066]">
                  Atualização
                </span>
                <span className="font-body text-body-md text-[#0F172A] tabular-nums">
                  {formatPtBrDate(doc.updatedAt)}
                </span>
              </div>
              <div>
                <span className="block font-label text-label-sm text-[#445066]">
                  Modelo de origem
                </span>
                <span className="font-mono text-mono-md text-[#0F172A] break-all">
                  {doc.originTemplate}
                </span>
              </div>
            </div>
            {doc.originUrl && (
              <div className="font-mono text-label-sm text-[#445066] break-all">
                URL de origem preservada: {doc.originUrl}
              </div>
            )}
          </header>

          {/* Immutability notice (light paper) */}
          <div className="flex items-start gap-gutter-md p-gutter-md rounded-lg border border-[#CBD5E1] bg-[#EDF2FA] text-[#0F172A]">
            <Lock
              className="w-[20px] h-[20px] text-[#004AC6] shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <span className="font-body text-body-md">
              {doc.status === 'Publicado' ? (
                <>
                  A versão publicada <strong>{doc.version}</strong> é imutável no
                  aplicativo. Qualquer alteração gera uma nova revisão em
                  rascunho preservando a integridade do histórico.
                </>
              ) : (
                <>
                  Documento com status <strong>{doc.status}</strong> (
                  {doc.version}). Publicação local é explícita e reversível no
                  editor.
                </>
              )}
            </span>
          </div>

          {/* Technical safety warning (light paper, always prominent) */}
          <div
            role="alert"
            className="flex items-start gap-gutter-md p-gutter-md rounded-lg border border-[#B45309] bg-[#FEF3C7] text-[#78350F]"
          >
            <AlertTriangle
              className="w-[20px] h-[20px] shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <span className="font-body text-body-md">
              <strong>Alerta técnico de segurança:</strong> {doc.safetySummary}
            </span>
          </div>

          {/* Section 1: Nominal parameters */}
          <section id="sec-dados" className="flex flex-col gap-gutter-md scroll-mt-6">
            <h2 className="font-headline text-headline-md text-[#0F172A] pb-gutter-xs border-b border-[#E2E8F0]">
              1. Identificação e Parâmetros Nominais
            </h2>
            {doc.params.length === 0 ? (
              <p className="font-body text-body-md text-[#445066] italic">
                Nenhum parâmetro nominal cadastrado neste documento.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md">
                {doc.params.map((p) => (
                  <div
                    key={p.id}
                    className="p-gutter-md rounded border border-[#CBD5E1] bg-[#F4F7FC]"
                  >
                    <span className="block font-label text-label-sm text-[#445066]">
                      {p.label}
                    </span>
                    <span className="font-mono text-mono-md text-[#0F172A] tabular-nums break-words">
                      {p.value || '—'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Section 2: Safety & PPE */}
          <section id="sec-epis" className="flex flex-col gap-gutter-md scroll-mt-6">
            <h2 className="font-headline text-headline-md text-[#0F172A] pb-gutter-xs border-b border-[#E2E8F0]">
              2. Pré-requisitos, Riscos e EPIs
            </h2>
            {doc.safetyItems.length === 0 ? (
              <p className="font-body text-body-md text-[#445066] italic">
                Nenhum item adicional de pré-requisito, risco ou EPI cadastrado.
              </p>
            ) : (
              <ul className="list-disc pl-gutter-lg flex flex-col gap-gutter-xs max-w-prose text-[#0F172A]">
                {doc.safetyItems.map((item) => (
                  <li key={item.id} className="font-body text-body-lg">
                    <strong>{item.label}:</strong> {item.text}
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Section 3: Steps */}
          <section id="sec-etapas" className="flex flex-col gap-gutter-md scroll-mt-6">
            <h2 className="font-headline text-headline-md text-[#0F172A] pb-gutter-xs border-b border-[#E2E8F0]">
              3. Etapas de Inspeção e Operação
            </h2>
            {doc.steps.length === 0 ? (
              <p className="font-body text-body-md text-[#445066] italic">
                Nenhuma etapa ou item de verificação cadastrado neste documento.
              </p>
            ) : (
              <ol className="flex flex-col gap-gutter-md">
                {doc.steps.map((step, idx) => (
                  <li
                    key={step.id}
                    className="p-gutter-md rounded border border-[#CBD5E1] bg-[#FFFFFF] flex flex-col gap-gutter-xs"
                  >
                    <span className="font-title text-title-md text-[#0F172A]">
                      {checklistOn ? `[${step.checked ? '✓' : ' '}] ` : `${idx + 1}. `}
                      {step.title || `Etapa ${idx + 1}`}
                    </span>
                    <p className="font-body text-body-md text-[#445066] max-w-prose">
                      {step.detail}
                    </p>
                    {step.note?.trim() && (
                      <p className="font-body text-body-md text-[#1E3A5F] mt-1 max-w-prose">
                        <strong>Observação de inspeção:</strong> {step.note}
                      </p>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </section>

          {doc.lastApproval && (
            <footer className="pt-gutter-md border-t border-[#CBD5E1] flex flex-col gap-1 text-[#445066] font-body text-body-md">
              <span className="font-label text-label-sm text-[#0F172A]">
                Última revisão local declarada
              </span>
              <span>
                <strong>{doc.lastApproval.decision}</strong> ·{' '}
                {doc.lastApproval.reviewer} ·{' '}
                <span className="tabular-nums">
                  {formatPtBrDateTime(doc.lastApproval.decidedAt)}
                </span>
              </span>
              {doc.lastApproval.comment && (
                <span>Observação: {doc.lastApproval.comment}</span>
              )}
              <span className="font-label text-label-sm text-[#445066]">
                Registro local sem autenticação; não substitui aprovação técnica
                formal.
              </span>
            </footer>
          )}
        </article>
      </div>

      {/* Right sticky TOC & local history (semantic light/dark) */}
      <aside
        aria-label="Índice da página"
        className="lg:col-span-3 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-md flex flex-col gap-gutter-sm lg:sticky lg:top-gutter-lg no-print"
      >
        <h2 className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Nesta ficha
        </h2>
        <nav aria-label="Navegação rápida das seções" className="flex flex-col gap-gutter-xs">
          {tocItems.map((item) => {
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveSection(item.id);
                  document
                    .getElementById(item.id)
                    ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
                aria-current={active ? 'location' : undefined}
                className={`w-full text-left min-h-[44px] sm:min-h-[40px] flex items-center px-gutter-sm rounded transition-colors ${
                  active
                    ? 'border border-light-secondary/25 dark:border-dark-secondary/35 text-light-on-secondary-container dark:text-dark-on-secondary-container bg-light-secondary-container dark:bg-dark-secondary-container font-label text-label-sm'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container hover:text-light-on-surface dark:hover:text-dark-on-surface font-body text-body-md'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {doc.lastApproval && (
          <div className="pt-gutter-md mt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Revisão local declarada
            </span>
            <span className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
              {doc.lastApproval.decision}
            </span>
            <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant break-words">
              {doc.lastApproval.reviewer}
            </span>
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              {formatPtBrDateTime(doc.lastApproval.decidedAt)}
            </span>
          </div>
        )}

        <div className="pt-gutter-md mt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-xs">
          <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Histórico local ({doc.history.length})
          </span>
          {doc.history.slice(0, 5).map((h, i) => (
            <div
              key={`${h.version}-${i}`}
              className="flex items-center justify-between gap-gutter-xs text-body-md"
            >
              <span className="font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                {h.version}
              </span>
              <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                {formatPtBrDate(h.updatedAt)}
              </span>
            </div>
          ))}
          <Link
            to={`/revisoes?doc=${encodeURIComponent(doc.id)}`}
            state={{ from: 'detalhe' }}
            className="mt-gutter-xs min-h-[44px] inline-flex items-center text-light-primary dark:text-dark-primary hover:underline font-label text-label-sm"
          >
            Comparar revisões →
          </Link>
        </div>
      </aside>

      <ExportModal
        doc={doc}
        isOpen={exportOpen}
        defaultFormat={preferences.defaultExportFormat}
        onClose={() => setExportOpen(false)}
      />

      <ConfirmDialog
        isOpen={revertConfirmOpen}
        title={`Reverter ${doc.id} para rascunho?`}
        description={`A versão publicada ${doc.version} será preservada como imutável no histórico e uma nova versão em rascunho será aberta para edição.`}
        confirmLabel="Reverter para rascunho"
        onConfirm={() => void handleConfirmRevertDraft()}
        onCancel={() => setRevertConfirmOpen(false)}
      />
    </div>
  );
}
