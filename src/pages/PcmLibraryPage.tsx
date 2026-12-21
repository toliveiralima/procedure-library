import { Download, FileSpreadsheet, FileText, FilePlus2, SearchX, Star, X } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useLibrary } from '../context/LibraryContext.tsx';
import {
  buildDraftFromPcmResource,
  filterPcmCatalog,
  type PcmArea,
  type PcmFileFormat,
} from '../data/pcmCatalog.ts';
import {
  PCM_AREAS,
  PCM_DOCX_COUNT,
  PCM_RESOURCES,
  PCM_TOTAL_COUNT,
  PCM_XLSX_COUNT,
  type PcmResourceWithUrl,
} from '../data/pcmLibrary.ts';

export function PcmLibraryPage() {
  const {
    documents,
    preferences,
    saveDoc,
    toggleFavorite,
    recordRecent,
    globalSearch,
    setGlobalSearch,
    showToast,
  } = useLibrary();
  const [area, setArea] = useState<'' | PcmArea>('');
  const [format, setFormat] = useState<'' | PcmFileFormat>('');
  const [sortBy, setSortBy] = useState<'code' | 'title' | 'area' | 'format'>('code');
  const [creatingId, setCreatingId] = useState<string | null>(null);
  const navigate = useNavigate();

  const allFormatsRef = useRef<HTMLButtonElement>(null);
  const matching = useMemo(
    () => filterPcmCatalog(PCM_RESOURCES, { query: globalSearch, area }),
    [globalSearch, area]
  );
  const filtered = useMemo(() => {
    const base = format ? matching.filter((item) => item.format === format) : matching;
    return [...base].sort((a, b) => {
      if (sortBy === 'title') return a.title.localeCompare(b.title, 'pt-BR');
      if (sortBy === 'area') return a.area.localeCompare(b.area, 'pt-BR') || a.id.localeCompare(b.id, 'pt-BR');
      if (sortBy === 'format') return a.format.localeCompare(b.format, 'pt-BR') || a.id.localeCompare(b.id, 'pt-BR');
      return a.id.localeCompare(b.id, 'pt-BR');
    });
  }, [matching, format, sortBy]);
  const uniqueCodeCount = useMemo(
    () => new Set(PCM_RESOURCES.map((item) => item.code)).size,
    []
  );

  const hasFilters = Boolean(globalSearch.trim() || area || format);

  const clearFilters = () => {
    setGlobalSearch('');
    setArea('');
    setFormat('');
    allFormatsRef.current?.focus();
  };

  const handleCreateLinkedDraft = async (resource: PcmResourceWithUrl) => {
    setCreatingId(resource.id);
    try {
      const draft = buildDraftFromPcmResource(
        resource,
        documents,
        preferences.defaultAuthor
      );
      await saveDoc(draft, { mode: 'create' });
      recordRecent(`pcm:${resource.id}`);
      showToast(`Rascunho ${draft.id} criado com referência a ${resource.code}.`);
      navigate(`/editor/${encodeURIComponent(draft.id)}`, {
        state: { from: 'acervo-pcm' },
      });
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : 'Não foi possível criar rascunho a partir do arquivo PCM.',
        'error'
      );
    } finally {
      setCreatingId(null);
    }
  };

  const formatOptions: Array<{ value: '' | PcmFileFormat; label: string; count: number }> = [
    { value: '', label: 'Todos', count: matching.length },
    { value: 'xlsx', label: 'Excel (.xlsx)', count: matching.filter(item => item.format === 'xlsx').length },
    { value: 'docx', label: 'Word (.docx)', count: matching.filter(item => item.format === 'docx').length },
  ];

  return (
    <div className="flex flex-col gap-gutter-lg min-w-0">
      <div className="flex flex-wrap items-end justify-between gap-gutter-md">
        <div className="min-w-0 max-w-2xl">
          <h1 className="font-headline text-display-md-mobile md:text-headline-lg text-light-on-surface dark:text-dark-on-surface text-balance">
            Acervo PCM de Manutenção
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant mt-gutter-xs">
            <span className="tabular-nums">{PCM_TOTAL_COUNT}</span> arquivos originais (
            <span className="tabular-nums">{PCM_XLSX_COUNT}</span> planilhas Excel e{' '}
            <span className="tabular-nums">{PCM_DOCX_COUNT}</span> documentos Word,{' '}
            <span className="tabular-nums">{uniqueCodeCount}</span> códigos únicos em revisão R00 —{' '}
            <span className="font-mono text-label-sm">PCM-MAN-017</span> possui duas variantes). Baixe a cópia intacta ou inicie um rascunho interno vinculado no editor.
          </p>
        </div>

        <Link
          to="/modelos"
          className="min-h-[44px] px-gutter-md rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high inline-flex items-center font-label text-label-sm whitespace-nowrap shrink-0 transition-colors"
        >
          Ver modelos estruturados
        </Link>
      </div>

      {/* Unified Filter Bar */}
      <section
        aria-label="Filtros do acervo PCM"
        className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-md flex flex-col gap-gutter-md"
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-gutter-sm">
          <div
            role="group"
            aria-label="Filtrar por formato de arquivo"
            className="inline-flex flex-wrap items-center gap-gutter-xs p-gutter-xs rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container w-fit max-w-full"
          >
            {formatOptions.map((opt) => {
              const active = format === opt.value;
              return (
                <button
                  key={opt.value || 'all'}
                  type="button"
                  ref={opt.value === '' ? allFormatsRef : undefined}
                  aria-pressed={active}
                  onClick={() => setFormat(opt.value)}
                  className={`min-h-[44px] px-gutter-sm rounded-md inline-flex items-center gap-gutter-xs font-label text-label-sm whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container-highest text-light-on-surface dark:text-dark-on-surface shadow-xs font-semibold'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                  }`}
                >
                  <span>{opt.label}</span>
                  <span className="font-mono tabular-nums text-[11px] opacity-80">
                    {opt.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm min-w-0">
            <label className="flex items-center gap-gutter-xs min-w-0 flex-1 sm:flex-initial">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant whitespace-nowrap">
                Área
              </span>
              <select
                value={area}
                onChange={(e) => setArea(e.target.value as '' | PcmArea)}
                className="min-h-[44px] sm:min-h-[40px] min-w-0 max-w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface px-gutter-sm font-body text-body-md"
              >
                <option value="">Todas as áreas</option>
                {PCM_AREAS.map((areaName) => (
                  <option key={areaName} value={areaName}>
                    {areaName}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex items-center gap-gutter-xs min-w-0">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant whitespace-nowrap">
                Ordenar
              </span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'code' | 'title' | 'area' | 'format')}
                className="min-h-[44px] sm:min-h-[40px] min-w-0 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface px-gutter-sm font-body text-body-md"
              >
                <option value="code">Código</option>
                <option value="title">Título</option>
                <option value="area">Área</option>
                <option value="format">Formato</option>
              </select>
            </label>

            <label className="md:hidden flex-1 basis-full min-w-0">
              <span className="sr-only">Buscar no acervo PCM</span>
              <input
                type="search"
                onKeyDown={event => {
                  if (event.key === 'Escape' && !event.nativeEvent.isComposing) {
                    event.preventDefault();
                    setGlobalSearch('');
                  }
                }}
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Buscar código, título ou atividade..."
                className="w-full min-h-[44px] rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant px-gutter-md font-body text-body-md"
              />
            </label>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-gutter-xs border-t border-light-outline-variant dark:border-dark-outline-variant">
          <p
            role="status"
            aria-live="polite"
            className="min-w-0 [overflow-wrap:anywhere] font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums"
          >
            Exibindo {filtered.length} de {PCM_TOTAL_COUNT} arquivos
            {globalSearch.trim() ? ` para "${globalSearch.trim()}"` : ''}
          </p>

          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="min-h-[44px] sm:min-h-[36px] px-gutter-sm inline-flex items-center gap-gutter-xs font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline whitespace-nowrap"
            >
              <X className="w-[14px] h-[14px]" aria-hidden="true" />
              <span>Limpar filtros</span>
            </button>
          )}
        </div>
      </section>

      {/* Cards Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
          <SearchX
            className="w-[32px] h-[32px] text-light-on-surface-variant dark:text-dark-on-surface-variant"
            aria-hidden="true"
          />
          <h2 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
            Nenhum arquivo PCM encontrado
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-md">
            Ajuste o termo de busca, a área ou o formato selecionado para visualizar
            os modelos editáveis disponíveis.
          </p>
          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="mt-gutter-xs min-h-[44px] px-gutter-md rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-primary dark:text-dark-primary hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high font-label text-label-sm transition-colors"
            >
              Limpar filtros
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-gutter-md lg:gap-gutter-lg">
          {filtered.map((item) => {
            const isExcel = item.format === 'xlsx';
            const Icon = isExcel ? FileSpreadsheet : FileText;
            const isCreating = creatingId === item.id;
            return (
              <article
                key={item.id}
                className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-md flex flex-col justify-between gap-gutter-md min-w-0 hover:border-light-outline dark:hover:border-dark-outline transition-colors"
              >
                <div className="flex flex-col gap-gutter-sm min-w-0">
                  <div className="flex items-start justify-between gap-gutter-sm">
                    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums min-w-0">
                      <span className="text-light-on-surface dark:text-dark-on-surface font-medium">
                        {item.code}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{item.revision}</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.format.toUpperCase()}</span>
                    </div>
                    <Icon
                      className={`w-[19px] h-[19px] shrink-0 ${
                        isExcel
                          ? 'text-light-success dark:text-dark-success'
                          : 'text-light-primary dark:text-dark-primary'
                      }`}
                      aria-hidden="true"
                    />
                  </div>

                  <div className="flex flex-col gap-1 min-w-0">
                    <h2 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface break-words">
                      {item.title}
                    </h2>
                    <p className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {item.area}
                      {item.variantLabel ? ` · ${item.variantLabel}` : ''}
                    </p>
                  </div>

                  <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {item.detail}
                  </p>
                </div>

                <div className="pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-wrap items-center gap-gutter-xs">
                  <a
                    href={item.url}
                    download={item.file}
                    onClick={() => recordRecent(`pcm:${item.id}`)}
                    aria-label={`Baixar ${item.title} (${item.format.toUpperCase()})`}
                    className="flex-1 min-h-[44px] px-gutter-md rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:bg-light-primary-container dark:hover:bg-dark-primary-container hover:text-light-on-primary-container dark:hover:text-dark-on-primary-container inline-flex items-center justify-center gap-gutter-xs font-label text-label-sm whitespace-nowrap transition-colors"
                  >
                    <Download className="w-[16px] h-[16px] shrink-0" aria-hidden="true" />
                    <span>Baixar {item.format.toUpperCase()}</span>
                  </a>

                  <button
                    type="button"
                    disabled={creatingId !== null}
                    onClick={() => void handleCreateLinkedDraft(item)}
                    aria-label={`Criar rascunho interno vinculado a ${item.code} ${item.title}`}
                    className="min-h-[44px] px-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high inline-flex items-center justify-center gap-gutter-xs font-label text-label-sm whitespace-nowrap transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    <FilePlus2 className="w-[16px] h-[16px] shrink-0" aria-hidden="true" />
                    <span>{isCreating ? 'Criando...' : 'Criar rascunho'}</span>
                  </button>

                  <button
                    type="button"
                    aria-pressed={(preferences.favorites ?? []).includes(`pcm:${item.id}`)}
                    aria-label={
                      (preferences.favorites ?? []).includes(`pcm:${item.id}`)
                        ? `Remover ${item.code} ${item.title} dos favoritos`
                        : `Favoritar ${item.code} ${item.title}`
                    }
                    onClick={() => {
                      const key = `pcm:${item.id}`;
                      const already = (preferences.favorites ?? []).includes(key);
                      void toggleFavorite(key);
                      showToast(
                        already
                          ? `${item.code} removido dos favoritos.`
                          : `${item.code} salvo nos favoritos.`
                      );
                    }}
                    className="min-h-[44px] min-w-[44px] rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high inline-flex items-center justify-center transition-colors shrink-0"
                  >
                    <Star
                      className={`w-[16px] h-[16px] ${
                        (preferences.favorites ?? []).includes(`pcm:${item.id}`)
                          ? 'fill-current text-light-primary dark:text-dark-primary'
                          : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
        Os arquivos do acervo PCM são modelos de referência em revisão R00. Revise e
        aprove tecnicamente cada documento antes de utilizá-lo em operação.
      </p>
    </div>
  );
}
