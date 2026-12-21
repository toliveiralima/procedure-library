import {
  ArrowRight,
  Copy,
  Eye,
  FolderArchive,
  Search,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useLibrary } from '../context/LibraryContext.tsx';
import {
  PCM_DOCX_COUNT,
  PCM_TOTAL_COUNT,
  PCM_XLSX_COUNT,
} from '../data/pcmLibrary.ts';
import type { DocCategory, ProcedureTemplate } from '../types/procedure.ts';
import { createDocumentFromTemplate } from '../utils/procedureLogic.ts';

type TemplateCategoryFilter = 'all' | DocCategory;

function getTemplateCategoryLabel(category: DocCategory): string {
  if (category === 'checklist') return 'Checklist / Plano';
  if (category === 'seguranca') return 'Segurança';
  return 'Ficha / POP';
}

export function TemplatesPage() {
  const {
    templates,
    documents,
    preferences,
    saveDoc,
    globalSearch,
    setGlobalSearch,
    showToast,
  } = useLibrary();
  const [creatingId, setCreatingId] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] =
    useState<TemplateCategoryFilter>('all');
  const [localQuery, setLocalQuery] = useState('');
  const [previewTemplate, setPreviewTemplate] =
    useState<ProcedureTemplate | null>(null);
  const navigate = useNavigate();

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closePreviewRef = useRef<HTMLButtonElement | null>(null);
  const prevFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!previewTemplate) return;
    prevFocusRef.current = document.activeElement as HTMLElement | null;
    closePreviewRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setPreviewTemplate(null);
        return;
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusable = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        const active = document.activeElement as HTMLElement | null;
        const inside = Boolean(active && dialogRef.current.contains(active));
        if (e.shiftKey) {
          if (!inside || active === first) {
            e.preventDefault();
            last.focus();
          }
        } else if (!inside || active === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      if (prevFocusRef.current?.isConnected) {
        prevFocusRef.current.focus();
      }
    };
  }, [previewTemplate]);

  const effectiveQuery = (localQuery.trim() || globalSearch.trim()).toLowerCase();

  const filteredTemplates = useMemo(() => {
    return templates.filter((tpl) => {
      if (categoryFilter !== 'all' && tpl.category !== categoryFilter) {
        return false;
      }
      if (!effectiveQuery) return true;
      const hay =
        `${tpl.id} ${tpl.title} ${tpl.description} ${tpl.category} ${tpl.blockLabel}`.toLowerCase();
      return hay.includes(effectiveQuery);
    });
  }, [templates, categoryFilter, effectiveQuery]);

  const categoryCounts = useMemo(
    () => ({
      all: templates.length,
      ficha: templates.filter((t) => t.category === 'ficha').length,
      checklist: templates.filter((t) => t.category === 'checklist').length,
      seguranca: templates.filter((t) => t.category === 'seguranca').length,
    }),
    [templates]
  );

  const handleUseTemplate = async (tpl: ProcedureTemplate) => {
    setCreatingId(tpl.id);
    try {
      const newDoc = createDocumentFromTemplate(
        tpl,
        documents,
        preferences.defaultAuthor
      );
      await saveDoc(newDoc, { mode: 'create' });
      setPreviewTemplate(null);
      showToast(`Rascunho ${newDoc.id} criado a partir de ${tpl.id}.`);
      navigate(`/editor/${encodeURIComponent(newDoc.id)}`);
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : 'Falha ao criar documento a partir do modelo.',
        'error'
      );
    } finally {
      setCreatingId(null);
    }
  };

  const clearFilters = () => {
    setLocalQuery('');
    setGlobalSearch('');
    setCategoryFilter('all');
  };

  const hasFilters = Boolean(
    localQuery.trim() || globalSearch.trim() || categoryFilter !== 'all'
  );

  const categoryOptions: Array<{
    key: TemplateCategoryFilter;
    label: string;
    count: number;
  }> = [
    { key: 'all', label: 'Todos', count: categoryCounts.all },
    { key: 'ficha', label: 'Fichas e POPs', count: categoryCounts.ficha },
    {
      key: 'checklist',
      label: 'Checklists e Planos',
      count: categoryCounts.checklist,
    },
    { key: 'seguranca', label: 'Segurança', count: categoryCounts.seguranca },
  ];

  return (
    <div className="flex flex-col gap-gutter-lg min-w-0">
      <div className="flex flex-wrap items-end justify-between gap-gutter-md">
        <div className="min-w-0 max-w-2xl">
          <h1 className="font-headline text-display-md-mobile md:text-headline-lg text-light-on-surface dark:text-dark-on-surface text-balance">
            Catálogo de Modelos Estruturados
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant mt-gutter-xs">
            <span className="tabular-nums">{templates.length}</span> modelos
            editáveis separados dos documentos publicados. Pré-visualize a
            estrutura disponível ou gere um novo rascunho preservando a origem.
          </p>
        </div>
      </div>

      {/* Link to dedicated PCM Library page */}
      <Link
        to="/acervo-pcm"
        className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container hover:border-light-primary dark:hover:border-dark-primary p-gutter-md flex flex-wrap items-center justify-between gap-gutter-md transition-colors"
      >
        <div className="flex items-start gap-gutter-sm min-w-0 flex-1">
          <FolderArchive
            className="w-[20px] h-[20px] text-light-primary dark:text-dark-primary shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <div className="flex flex-col gap-0.5 min-w-0">
            <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              Acervo PCM de Manutenção ({PCM_TOTAL_COUNT} arquivos para download)
            </span>
            <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              <span className="tabular-nums">{PCM_XLSX_COUNT}</span> planilhas
              Excel e <span className="tabular-nums">{PCM_DOCX_COUNT}</span>{' '}
              documentos Word organizados por área, formato e busca unificada.
            </span>
          </div>
        </div>
        <span className="inline-flex items-center gap-gutter-xs font-label text-label-sm text-light-primary dark:text-dark-primary whitespace-nowrap shrink-0">
          <span>Abrir Acervo PCM</span>
          <ArrowRight className="w-[16px] h-[16px]" aria-hidden="true" />
        </span>
      </Link>

      {/* Filter & Discovery Bar */}
      <section
        aria-label="Filtrar modelos estruturados"
        className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-md flex flex-col gap-gutter-sm"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-gutter-sm">
          <div
            role="group"
            aria-label="Filtrar por categoria de modelo"
            className="flex flex-wrap items-center gap-gutter-xs"
          >
            {categoryOptions.map((opt) => {
              const active = categoryFilter === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setCategoryFilter(opt.key)}
                  className={`min-h-[40px] sm:min-h-[36px] px-gutter-sm rounded border inline-flex items-center gap-gutter-xs font-label text-label-sm whitespace-nowrap transition-colors ${
                    active
                      ? 'border-light-primary dark:border-dark-primary bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                      : 'border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high'
                  }`}
                >
                  <span>{opt.label}</span>
                  <span className="font-mono text-[11px] tabular-nums opacity-85">
                    {opt.count}
                  </span>
                </button>
              );
            })}
          </div>

          <label className="relative flex items-center w-full lg:max-w-xs">
            <span className="sr-only">Buscar modelo por código ou título</span>
            <Search
              className="w-[16px] h-[16px] text-light-on-surface-variant dark:text-[#929292] absolute left-3 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={localQuery}
              onChange={(e) => setLocalQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape' && localQuery) {
                  e.preventDefault();
                  setLocalQuery('');
                }
              }}
              placeholder="Buscar modelo..."
              className="w-full min-h-[40px] pl-[36px] pr-gutter-md rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-[#929292] font-body text-body-md"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-gutter-xs border-t border-light-outline-variant dark:border-dark-outline-variant">
          <p
            role="status"
            aria-live="polite"
            className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums"
          >
            Exibindo {filteredTemplates.length} de {templates.length} modelos
          </p>
          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="min-h-[36px] px-gutter-xs inline-flex items-center gap-gutter-xs font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline"
            >
              <X className="w-[14px] h-[14px]" aria-hidden="true" />
              <span>Limpar filtros</span>
            </button>
          )}
        </div>
      </section>

      {filteredTemplates.length === 0 ? (
        <div className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Nenhum modelo encontrado com os filtros atuais.
          </p>
          <button
            type="button"
            onClick={clearFilters}
            className="min-h-[44px] sm:min-h-[40px] px-gutter-md rounded border border-light-outline-variant dark:border-dark-outline-variant text-light-primary dark:text-dark-primary font-label text-label-sm hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors"
          >
            Limpar filtros
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg">
          {filteredTemplates.map((tpl) => {
            return (
              <article
                key={tpl.id}
                className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-md md:p-gutter-lg flex flex-col justify-between gap-gutter-md min-w-0 hover:border-light-outline dark:hover:border-dark-outline transition-colors"
              >
                <div className="flex flex-col gap-gutter-sm min-w-0">
                  <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    <span className="text-light-on-surface dark:text-dark-on-surface font-medium">
                      {tpl.id}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-label">
                      {getTemplateCategoryLabel(tpl.category)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-label">{tpl.blockLabel}</span>
                  </div>
                  <h2 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface break-words">
                    {tpl.title}
                  </h2>
                  <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {tpl.description}
                  </p>
                  <p className="font-label text-label-sm text-light-on-surface-variant dark:text-[#929292] tabular-nums">
                    {tpl.params.length} parâmetro(s) · {tpl.safetyItems.length}{' '}
                    item(ns) de segurança · {tpl.steps.length} etapa(s)
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-gutter-xs pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant">
                  <button
                    type="button"
                    onClick={() => setPreviewTemplate(tpl)}
                    className="min-h-[44px] px-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high inline-flex items-center justify-center gap-1.5 font-label text-label-sm whitespace-nowrap transition-colors"
                  >
                    <Eye className="w-[15px] h-[15px] shrink-0" aria-hidden="true" />
                    <span>Prévia</span>
                  </button>
                  <button
                    type="button"
                    disabled={creatingId !== null}
                    onClick={() => void handleUseTemplate(tpl)}
                    className="flex-1 min-h-[44px] px-gutter-md rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:bg-light-primary-container dark:hover:bg-dark-primary-container hover:text-light-on-primary-container dark:hover:text-dark-on-primary-container inline-flex items-center justify-center gap-gutter-xs font-label text-label-sm whitespace-nowrap transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    <Copy className="w-[15px] h-[15px] shrink-0" aria-hidden="true" />
                    <span>
                      {creatingId === tpl.id
                        ? 'Criando...'
                        : 'Usar modelo'}
                    </span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {previewTemplate && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="template-preview-title"
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-gutter-md overflow-y-auto"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPreviewTemplate(null);
          }}
        >
          <div
            ref={dialogRef}
            className="w-full max-w-2xl max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-lg flex flex-col gap-gutter-md"
          >
            <div className="flex items-start justify-between gap-gutter-sm">
              <div className="min-w-0">
                <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-[#929292] block">
                  {previewTemplate.id} ·{' '}
                  {getTemplateCategoryLabel(previewTemplate.category)} ·{' '}
                  {previewTemplate.blockLabel}
                </span>
                <h2
                  id="template-preview-title"
                  className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface mt-0.5 break-words"
                >
                  {previewTemplate.title}
                </h2>
              </div>
              <button
                ref={closePreviewRef}
                type="button"
                onClick={() => setPreviewTemplate(null)}
                aria-label="Fechar prévia do modelo"
                className="w-[44px] h-[44px] rounded flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high shrink-0 transition-colors"
              >
                <X className="w-[20px] h-[20px]" aria-hidden="true" />
              </button>
            </div>

            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {previewTemplate.description}
            </p>

            <div className="flex flex-col gap-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant pt-gutter-md">
              <h3 className="font-label text-label-sm font-semibold text-light-on-surface dark:text-dark-on-surface">
                Parâmetros iniciais ({previewTemplate.params.length})
              </h3>
              {previewTemplate.params.length === 0 ? (
                <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant italic">
                  Nenhum parâmetro pré-definido.
                </p>
              ) : (
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-xs">
                  {previewTemplate.params.map((p) => (
                    <li
                      key={p.id}
                      className="p-gutter-xs px-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container font-body text-body-md"
                    >
                      <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant block">
                        {p.label}
                      </span>
                      <span className="font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface">
                        {p.value || 'A preencher'}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="flex flex-col gap-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant pt-gutter-md">
              <h3 className="font-label text-label-sm font-semibold text-light-on-surface dark:text-dark-on-surface">
                Itens de segurança e EPIs ({previewTemplate.safetyItems.length})
              </h3>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {previewTemplate.safetySummary}
              </p>
              {previewTemplate.safetyItems.length > 0 && (
                <ul className="list-disc pl-5 flex flex-col gap-1 font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
                  {previewTemplate.safetyItems.map((s) => (
                    <li key={s.id}>
                      <strong>{s.label}:</strong> {s.text}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="flex flex-col gap-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant pt-gutter-md">
              <h3 className="font-label text-label-sm font-semibold text-light-on-surface dark:text-dark-on-surface">
                Etapas sugeridas ({previewTemplate.steps.length})
              </h3>
              <ol className="list-decimal pl-5 flex flex-col gap-1.5 font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
                {previewTemplate.steps.map((st) => (
                  <li key={st.id}>
                    <span className="font-medium">{st.title}</span>
                    {st.detail ? (
                      <span className="block text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {st.detail}
                      </span>
                    ) : null}
                  </li>
                ))}
              </ol>
            </div>

            <div className="flex flex-wrap justify-end gap-gutter-sm pt-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant">
              <button
                type="button"
                onClick={() => setPreviewTemplate(null)}
                className="min-h-[44px] px-gutter-md rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high font-label text-label-sm transition-colors"
              >
                Fechar
              </button>
              <button
                type="button"
                disabled={creatingId !== null}
                onClick={() => void handleUseTemplate(previewTemplate)}
                className="min-h-[44px] px-gutter-lg rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:bg-light-primary-container dark:hover:bg-dark-primary-container hover:text-light-on-primary-container dark:hover:text-dark-on-primary-container inline-flex items-center gap-gutter-xs font-label text-label-lg transition-colors disabled:opacity-60"
              >
                <Copy className="w-[16px] h-[16px]" aria-hidden="true" />
                <span>
                  {creatingId === previewTemplate.id
                    ? 'Criando rascunho...'
                    : 'Criar rascunho deste modelo'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
