import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  CloudOff,
  HardDrive,
  Info,
  LayoutTemplate,
  Plus,
  Search,
  Settings,
  ShieldAlert,
  Star,
  Upload,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { StatusBadge } from '../components/StatusBadge.tsx';
import { useLibrary } from '../context/LibraryContext.tsx';
import { filterPcmCatalog } from '../data/pcmCatalog.ts';
import { PCM_RESOURCES, PCM_TOTAL_COUNT } from '../data/pcmLibrary.ts';
import type { DocStatus } from '../types/procedure.ts';
import {
  filterDocuments,
  formatPtBrDate,
  formatPtBrDateTime,
} from '../utils/procedureLogic.ts';

const LAST_BACKUP_STORAGE_KEY = 'procedure_library_last_backup';

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function realCountOrZero(docs: Array<{ isDemoData?: boolean }>): number {
  return docs.filter((d) => !d.isDemoData).length;
}

export function OverviewPage() {
  const {
    documents,
    preferences,
    loading,
    error,
    refreshAll,
    pendingReviewCount,
    globalSearch,
    setGlobalSearch,
    setLibraryCategory,
    setLibraryStatus,
    offlineStatus,
  } = useLibrary();
  const navigate = useNavigate();

  const [storageText, setStorageText] = useState<string>('Estimativa indisponível');
  const [lastBackupAt] = useState<string | null>(() => {
    try {
      return localStorage.getItem(LAST_BACKUP_STORAGE_KEY);
    } catch {
      return null;
    }
  });

  const backupAgeDays = useMemo(() => {
    if (!lastBackupAt) return null;
    const ms = Date.parse(lastBackupAt);
    if (!Number.isFinite(ms)) return null;
    return Math.floor((Date.now() - ms) / (1000 * 60 * 60 * 24));
  }, [lastBackupAt]);
  const backupNeedsReminder =
    realCountOrZero(documents) > 0 &&
    (backupAgeDays === null || backupAgeDays >= 30);

  useEffect(() => {
    let active = true;
    if (navigator.storage?.estimate) {
      navigator.storage
        .estimate()
        .then((est) => {
          if (!active) return;
          if (typeof est.usage === 'number') {
            const quota =
              typeof est.quota === 'number' && est.quota > 0
                ? ` de ${formatBytes(est.quota)}`
                : '';
            setStorageText(`${formatBytes(est.usage)}${quota}`);
          }
        })
        .catch(() => {
          // keep fallback label
        });
    }
    return () => {
      active = false;
    };
  }, []);

  const resolveShortcut = (key: string) => {
    if (key.startsWith('doc:')) {
      const id = key.slice(4);
      const found = documents.find((d) => d.id === id);
      if (!found) return null;
      return {
        key,
        label: found.title,
        meta: `${found.id} · ${found.version}`,
        to:
          found.status === 'Publicado' || found.status === 'Arquivado'
            ? `/detalhe/${encodeURIComponent(found.id)}`
            : `/editor/${encodeURIComponent(found.id)}`,
      };
    }
    if (key.startsWith('pcm:')) {
      const id = key.slice(4);
      const found = PCM_RESOURCES.find((r) => r.id === id);
      if (!found) return null;
      return {
        key,
        label: found.title,
        meta: `${found.code} · ${found.format.toUpperCase()}`,
        to: '/acervo-pcm',
      };
    }
    return null;
  };

  const favoriteShortcuts = useMemo(
    () =>
      (preferences.favorites ?? [])
        .map(resolveShortcut)
        .filter((x): x is NonNullable<typeof x> => Boolean(x))
        .slice(0, 5),
    [preferences.favorites, documents]
  );

  const recentOpenedShortcuts = useMemo(
    () =>
      (preferences.recents ?? [])
        .map((r) => {
          const base = resolveShortcut(r.key);
          return base ? { ...base, openedAt: r.openedAt } : null;
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x))
        .slice(0, 5),
    [preferences.recents, documents]
  );

  const {
    publishedCount,
    inReviewDocs,
    draftDocs,
    archivedCount,
    demoCount,
    realCount,
    queueDocs,
    recentOthers,
  } = useMemo(() => {
    const published = documents.filter((d) => d.status === 'Publicado').length;
    const inReview = documents.filter((d) => d.status === 'Em revisão');
    const drafts = documents.filter((d) => d.status === 'Rascunho');
    const archived = documents.filter((d) => d.status === 'Arquivado').length;
    const demo = documents.filter((d) => Boolean(d.isDemoData)).length;
    const priorityIds = new Set([...inReview, ...drafts].map((d) => d.id));
    return {
      publishedCount: published,
      inReviewDocs: inReview,
      draftDocs: drafts,
      archivedCount: archived,
      demoCount: demo,
      realCount: documents.length - demo,
      queueDocs: [...inReview, ...drafts].slice(0, 4),
      recentOthers: documents
        .filter((d) => !priorityIds.has(d.id))
        .sort(
          (a, b) =>
            (Date.parse(String(b.updatedAt)) || 0) -
            (Date.parse(String(a.updatedAt)) || 0)
        )
        .slice(0, 3),
    };
  }, [documents]);

  const handleJumpToStatus = (status: 'all' | DocStatus) => {
    setLibraryCategory('all');
    setLibraryStatus(status);
    navigate('/biblioteca');
  };

  const searchMatches = useMemo(() => {
    const q = globalSearch.trim();
    if (!q) return null;
    return {
      docs: filterDocuments(documents, { query: q }),
      pcm: filterPcmCatalog(PCM_RESOURCES, { query: q }).length,
    };
  }, [globalSearch, documents]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLibraryCategory('all');
    setLibraryStatus('all');
    if (
      searchMatches &&
      searchMatches.docs.length === 0 &&
      searchMatches.pcm > 0
    ) {
      navigate('/acervo-pcm');
      return;
    }
    navigate('/biblioteca');
  };

  const kpiCards: Array<{
    key: 'all' | DocStatus;
    label: string;
    count: number;
    hint: string;
  }> = [
    {
      key: 'all',
      label: 'Total',
      count: documents.length,
      hint: `${realCount} reais · ${demoCount} demo`,
    },
    {
      key: 'Publicado',
      label: 'Publicados',
      count: publishedCount,
      hint: 'Versões imutáveis',
    },
    {
      key: 'Em revisão',
      label: 'Em revisão',
      count: inReviewDocs.length,
      hint: 'Aguardando validação',
    },
    {
      key: 'Rascunho',
      label: 'Rascunhos',
      count: draftDocs.length,
      hint: 'Editáveis localmente',
    },
    {
      key: 'Arquivado',
      label: 'Arquivados',
      count: archivedCount,
      hint: 'Histórico preservado',
    },
  ];

  return (
    <div className="flex flex-col gap-gutter-md min-w-0">
      {/* Compact Header + Quick Primary Actions */}
      <div className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="min-w-0">
          <h1 className="font-headline text-display-md-mobile md:text-headline-lg text-light-on-surface dark:text-dark-on-surface text-balance">
            Visão Geral do Acervo
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Consulte, revise e exporte procedimentos técnicos armazenados
            localmente no navegador.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-gutter-xs shrink-0">
          <Link
            to="/modelos"
            className="min-h-[40px] px-gutter-md rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:bg-light-primary-container dark:hover:bg-dark-primary-container inline-flex items-center gap-gutter-xs font-label text-label-sm font-semibold whitespace-nowrap transition-colors"
          >
            <Plus className="w-[16px] h-[16px] shrink-0" aria-hidden="true" />
            <span>Novo procedimento</span>
          </Link>
          <Link
            to="/biblioteca"
            onClick={() => {
              setLibraryCategory('all');
              setLibraryStatus('all');
            }}
            className="min-h-[40px] px-gutter-md rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high inline-flex items-center gap-gutter-xs font-label text-label-sm whitespace-nowrap transition-colors"
          >
            <BookOpen className="w-[16px] h-[16px] shrink-0" aria-hidden="true" />
            <span>Abrir biblioteca</span>
          </Link>
        </div>
      </div>

      {/* Real IndexedDB KPI Summary Grid */}
      <section aria-label="Indicadores do acervo local" className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-gutter-sm">
        {kpiCards.map((card) => {
          const value = loading
            ? '—'
            : !searchMatches
              ? card.count
              : card.key === 'all'
                ? searchMatches.docs.length
                : searchMatches.docs.filter((doc) => doc.status === card.key).length;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => handleJumpToStatus(card.key)}
              className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low hover:border-light-primary dark:hover:border-dark-primary p-gutter-md text-left flex flex-col gap-1 transition-colors min-w-0"
            >
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {card.label}
              </span>
              <span className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface font-semibold tabular-nums">
                {value}
              </span>
              <span className="font-label text-[11px] text-light-on-surface-variant dark:text-[#929292] truncate">
                {card.hint}
              </span>
            </button>
          );
        })}
      </section>

      {/* Priority Search + Local Health Meta */}
      <section
        aria-label="Busca rápida e status do armazenamento"
        className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-md flex flex-col gap-gutter-sm"
      >
        <form
          onSubmit={handleSearchSubmit}
          className="flex flex-col sm:flex-row gap-gutter-sm"
        >
          <label className="flex-1 min-w-0">
            <span className="sr-only">
              Buscar procedimentos e arquivos PCM (atalho Ctrl+K ou /)
            </span>
            <div className="relative flex items-center">
              <Search
                className="w-[17px] h-[17px] text-light-on-surface-variant dark:text-[#929292] absolute left-3 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-keyshortcuts="/"
                onKeyDown={(e) => {
                  if (e.key === 'Escape' && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    setGlobalSearch('');
                  }
                }}
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Buscar código, título, responsável, etapa ou arquivo PCM"
                className="w-full min-h-[42px] pl-[38px] pr-gutter-md rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-[#929292] font-body text-body-md"
              />
            </div>
          </label>
          <button
            type="submit"
            className="min-h-[42px] px-gutter-md rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high font-label text-label-sm whitespace-nowrap shrink-0 transition-colors"
          >
            {searchMatches && !searchMatches.docs.length && searchMatches.pcm
              ? 'Ver arquivos PCM'
              : 'Filtrar acervo'}
          </button>
        </form>

        <div className="flex flex-wrap items-center justify-between gap-gutter-sm pt-1 border-t border-light-outline-variant dark:border-dark-outline-variant font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <Star className="w-[14px] h-[14px] text-light-primary dark:text-dark-primary" aria-hidden="true" />
              <span>{favoriteShortcuts.length} favorito(s)</span>
            </span>
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <HardDrive className="w-[14px] h-[14px]" aria-hidden="true" />
              <span>Armazenamento: {storageText}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              {offlineStatus.offlineReady ? (
                <CheckCircle2 className="w-[14px] h-[14px] text-light-success dark:text-dark-success" aria-hidden="true" />
              ) : (
                <CloudOff className="w-[14px] h-[14px]" aria-hidden="true" />
              )}
              <span>
                {!offlineStatus.isProduction
                  ? 'Offline: ativo apenas no build'
                  : offlineStatus.offlineReady
                    ? `Offline pronto (${offlineStatus.cachedCount}/${offlineStatus.totalCount})`
                    : `Cache parcial (${offlineStatus.cachedCount}/${offlineStatus.totalCount})`}
              </span>
            </span>
            <span
              className={`inline-flex items-center gap-1.5 tabular-nums ${
                backupNeedsReminder
                  ? 'text-light-warning dark:text-dark-warning'
                  : ''
              }`}
            >
              <Clock className="w-[14px] h-[14px]" aria-hidden="true" />
              <span>
                Último backup:{' '}
                {lastBackupAt ? formatPtBrDateTime(lastBackupAt) : 'Nenhum registrado'}
                {backupNeedsReminder
                  ? backupAgeDays === null
                    ? ' (recomendado exportar)'
                    : ` (${backupAgeDays}d sem cópia)`
                  : ''}
              </span>
            </span>
          </div>
          <Link
            to="/configuracoes"
            className="text-light-primary dark:text-dark-primary hover:underline whitespace-nowrap"
          >
            Gerenciar backup
          </Link>
        </div>

        {searchMatches && (
          <p
            role="status"
            aria-live="polite"
            style={{ overflowWrap: 'anywhere' }}
            className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums"
          >
            Busca global para &ldquo;{globalSearch.trim()}&rdquo;:{' '}
            <Link
              to="/biblioteca"
              onClick={() => {
                setLibraryCategory('all');
                setLibraryStatus('all');
              }}
              className="text-light-primary dark:text-dark-primary hover:underline"
            >
              {searchMatches.docs.length}{' '}
              {searchMatches.docs.length === 1 ? 'procedimento' : 'procedimentos'}
            </Link>{' '}
            ·{' '}
            <Link
              to="/acervo-pcm"
              className="text-light-primary dark:text-dark-primary hover:underline"
            >
              {searchMatches.pcm}{' '}
              {searchMatches.pcm === 1 ? 'arquivo PCM' : 'arquivos PCM'}
            </Link>
          </p>
        )}
      </section>

      {/* Discrete Demo Disclaimer + Always-Visible Safety Alert */}
      <div
        role="note"
        className="flex flex-col sm:flex-row sm:items-center gap-gutter-sm sm:gap-gutter-md px-gutter-md py-gutter-sm rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface-variant dark:text-dark-on-surface-variant"
      >
        <div className="flex items-start gap-gutter-sm flex-1 min-w-0">
          <Info
            className="w-[16px] h-[16px] shrink-0 mt-0.5 text-light-info dark:text-dark-info"
            aria-hidden="true"
          />
          <span className="font-body text-body-md">
            {demoCount > 0
              ? `Inclui ${demoCount} registro(s) fictício(s) de demonstração e ${realCount} criado(s)/importado(s) localmente.`
              : 'Todos os documentos exibidos foram criados ou importados localmente neste navegador.'}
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
            Segurança exige revisão técnica qualificada
          </span>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="p-gutter-md rounded-lg border border-light-error dark:border-dark-error bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container flex flex-wrap items-center justify-between gap-gutter-md"
        >
          <span className="font-body text-body-md">{error}</span>
          <button
            type="button"
            onClick={() => void refreshAll()}
            className="min-h-[40px] px-gutter-md rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:bg-light-primary-container dark:hover:bg-dark-primary-container font-label text-label-sm transition-colors"
          >
            Tentar novamente
          </button>
        </div>
      )}

      {/* Prioritized Work Area: In Review / Drafts + Recent Docs + Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md items-start">
        <section className="lg:col-span-7 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-md flex flex-col gap-gutter-md min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-gutter-xs">
            <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
              Em revisão e rascunhos ({loading ? '—' : queueDocs.length})
            </h2>
            {pendingReviewCount > 0 && (
              <Link
                to="/revisoes"
                className="font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline whitespace-nowrap min-h-[36px] inline-flex items-center"
              >
                Abrir fila de revisões →
              </Link>
            )}
          </div>

          {loading ? (
            <div className="flex flex-col gap-gutter-sm" role="status" aria-live="polite">
              <span className="sr-only">Carregando documentos pendentes...</span>
              <div className="h-[52px] rounded bg-light-surface-container dark:bg-dark-surface-container" />
              <div className="h-[52px] rounded bg-light-surface-container dark:bg-dark-surface-container" />
            </div>
          ) : queueDocs.length === 0 ? (
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Nenhum procedimento pendente de revisão ou rascunho no momento.
            </p>
          ) : (
            <ul className="flex flex-col divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
              {queueDocs.map((doc) => (
                <li
                  key={doc.id}
                  className="py-gutter-sm first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-gutter-sm"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-gutter-xs mb-0.5">
                      <span className="font-mono text-mono-md text-light-on-surface-variant dark:text-[#929292] tabular-nums">
                        {doc.id} · {doc.version}
                      </span>
                      <StatusBadge status={doc.status} />
                      {doc.isDemoData && (
                        <span className="font-label text-[11px] px-1.5 py-0.5 rounded border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-[#929292]">
                          Demo
                        </span>
                      )}
                    </div>
                    <Link
                      to={`/editor/${encodeURIComponent(doc.id)}`}
                      state={{ from: 'overview' }}
                      className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface hover:text-light-primary dark:hover:text-dark-primary hover:underline break-words block"
                    >
                      {doc.title}
                    </Link>
                  </div>
                  <Link
                    to={`/editor/${encodeURIComponent(doc.id)}`}
                    state={{ from: 'overview' }}
                    className="min-h-[40px] sm:min-h-[36px] px-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface inline-flex items-center font-label text-label-sm whitespace-nowrap shrink-0 transition-colors"
                  >
                    {doc.status === 'Em revisão' ? 'Revisar' : 'Continuar'}
                  </Link>
                </li>
              ))}
            </ul>
          )}

          {!loading && recentOthers.length > 0 && (
            <div className="pt-gutter-md border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-sm">
              <h2 className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Últimas atualizações de publicados e arquivados
              </h2>
              <ul className="flex flex-col divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                {recentOthers.map((doc) => (
                  <li
                    key={doc.id}
                    className="py-gutter-sm first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-gutter-sm"
                  >
                    <div className="min-w-0 flex-1">
                      <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-[#929292] tabular-nums">
                        {doc.id} · {doc.version} · {formatPtBrDate(doc.updatedAt)}
                      </span>
                      <Link
                        to={`/detalhe/${encodeURIComponent(doc.id)}`}
                        state={{ from: 'overview' }}
                        className="font-body text-body-md font-medium text-light-on-surface dark:text-dark-on-surface hover:text-light-primary dark:hover:text-dark-primary hover:underline break-words block"
                      >
                        {doc.title}
                      </Link>
                    </div>
                    <Link
                      to={`/detalhe/${encodeURIComponent(doc.id)}`}
                      state={{ from: 'overview' }}
                      className="min-h-[40px] sm:min-h-[36px] px-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container inline-flex items-center font-label text-label-sm whitespace-nowrap shrink-0 transition-colors"
                    >
                      Consultar
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <aside className="lg:col-span-5 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-md flex flex-col gap-gutter-xs min-w-0">
          <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface pb-gutter-xs">
            Ações rápidas
          </h2>
          <div className="flex flex-col divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
            {[
              {
                to: '/modelos',
                label: 'Criar a partir de modelo estruturado',
                icon: LayoutTemplate,
              },
              {
                to: '/acervo-pcm',
                label: `Explorar acervo PCM (${PCM_TOTAL_COUNT} arquivos)`,
                icon: BookOpen,
              },
              {
                to: '/revisoes',
                label: `Comparar revisões pendentes (${pendingReviewCount})`,
                icon: Clock,
              },
              {
                to: '/importacoes',
                label: 'Importar snapshot PCM Direto',
                icon: Upload,
              },
              {
                to: '/configuracoes',
                label: 'Backup, tema e restauração JSON',
                icon: Settings,
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className="min-h-[44px] py-gutter-sm px-gutter-xs flex items-center justify-between gap-gutter-sm text-light-on-surface dark:text-dark-on-surface hover:text-light-primary dark:hover:text-dark-primary transition-colors"
                >
                  <span className="inline-flex items-center gap-gutter-sm min-w-0">
                    <Icon className="w-[16px] h-[16px] shrink-0 text-light-on-surface-variant dark:text-[#929292]" aria-hidden="true" />
                    <span className="font-label text-label-lg truncate">{item.label}</span>
                  </span>
                  <ArrowRight
                    className="w-[16px] h-[16px] shrink-0 text-light-on-surface-variant dark:text-[#929292]"
                    aria-hidden="true"
                  />
                </Link>
              );
            })}
          </div>

          {favoriteShortcuts.length > 0 && (
            <div className="pt-gutter-md mt-gutter-xs border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-xs">
              <h2 className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant inline-flex items-center gap-gutter-xs">
                <Star className="w-[14px] h-[14px] text-light-primary dark:text-dark-primary" aria-hidden="true" />
                <span>Favoritos</span>
              </h2>
              <ul className="flex flex-col divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                {favoriteShortcuts.map((item) => (
                  <li key={item.key}>
                    <Link
                      to={item.to}
                      className="min-h-[44px] py-gutter-xs flex flex-col justify-center hover:text-light-primary dark:hover:text-dark-primary transition-colors"
                    >
                      <span className="font-body text-body-md font-medium truncate">
                        {item.label}
                      </span>
                      <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-[#929292]">
                        {item.meta}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {recentOpenedShortcuts.length > 0 && (
            <div className="pt-gutter-md mt-gutter-xs border-t border-light-outline-variant dark:border-dark-outline-variant flex flex-col gap-gutter-xs">
              <h2 className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant inline-flex items-center gap-gutter-xs">
                <Clock className="w-[14px] h-[14px]" aria-hidden="true" />
                <span>Acessados recentemente</span>
              </h2>
              <ul className="flex flex-col divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                {recentOpenedShortcuts.map((item) => (
                  <li key={item.key}>
                    <Link
                      to={item.to}
                      className="min-h-[44px] py-gutter-xs flex flex-col justify-center hover:text-light-primary dark:hover:text-dark-primary transition-colors"
                    >
                      <span className="font-body text-body-md font-medium truncate">
                        {item.label}
                      </span>
                      <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-[#929292] tabular-nums">
                        {item.meta} · aberto em {formatPtBrDate(item.openedAt)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
