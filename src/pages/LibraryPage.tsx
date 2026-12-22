import {
  AlertCircle,
  Archive,
  Bookmark,
  BookmarkPlus,
  Check,
  ClipboardCheck,
  CloudOff,
  Copy,
  Download,
  ExternalLink,
  FolderOpen,
  GitBranch,
  Hourglass,
  Info,
  LayoutGrid,
  List,
  MoreHorizontal,
  Pencil,
  RotateCcw,
  Search,
  SearchX,
  Settings2,
  ShieldAlert,
  ShieldCheck,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ConfirmDialog } from '../components/ConfirmDialog.tsx';
import { ExportModal } from '../components/ExportModal.tsx';
import { StatusBadge } from '../components/StatusBadge.tsx';
import { useLibrary } from '../context/LibraryContext.tsx';
import type {
  DocCategory,
  DocStatus,
  ProcedureDocument,
  SavedLibraryFilter,
} from '../types/procedure.ts';
import {
  archiveDocument,
  createNewRevisionFromPublished,
  duplicateDocument,
  filterDocuments,
  formatPtBrDate,
  getCategoryLabel,
  revertDocumentToDraft,
} from '../utils/procedureLogic.ts';

type LibrarySort = 'updated-desc' | 'code-asc' | 'title-asc';
type LibraryOrigin = 'all' | 'real' | 'demo';

const STATUS_COLUMNS: DocStatus[] = [
  'Rascunho',
  'Em revisão',
  'Publicado',
  'Arquivado',
];

export function LibraryPage() {
  const navigate = useNavigate();
  const {
    documents,
    preferences,
    toggleFavorite,
    saveDoc,
    deleteDoc,
    showToast,
    loading,
    error,
    refreshAll,
    globalSearch,
    setGlobalSearch,
    libraryCategory,
    setLibraryCategory,
    libraryStatus,
    setLibraryStatus,
    libraryViewMode,
    setLibraryViewMode,
    libraryOnlyFavorites,
    setLibraryOnlyFavorites,
    libraryOrigin,
    setLibraryOrigin,
    librarySortBy,
    setLibrarySortBy,
    libraryScrollYRef,
    resetLibraryFilters,
    saveLibraryFilter,
    renameLibraryFilter,
    deleteLibraryFilter,
    isOnline,
  } = useLibrary();

  const onlyFavorites = libraryOnlyFavorites;
  const setOnlyFavorites = setLibraryOnlyFavorites;
  const originFilter = libraryOrigin;
  const setOriginFilter = setLibraryOrigin;
  const sortBy = librarySortBy;
  const setSortBy = setLibrarySortBy;

  const [exportTarget, setExportTarget] = useState<ProcedureDocument | null>(
    null
  );
  const [openMenuDocId, setOpenMenuDocId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ProcedureDocument | null>(
    null
  );
  const [archiveTarget, setArchiveTarget] = useState<ProcedureDocument | null>(
    null
  );
  const [savingFilterOpen, setSavingFilterOpen] = useState(false);
  const [newFilterName, setNewFilterName] = useState('');
  const [editingFilterId, setEditingFilterId] = useState<string | null>(null);
  const [editingFilterName, setEditingFilterName] = useState('');
  const [deleteFilterTarget, setDeleteFilterTarget] =
    useState<SavedLibraryFilter | null>(null);
  const renameInput = useRef<HTMLInputElement>(null);
  const saveInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (editingFilterId !== null) renameInput.current?.focus();
  }, [editingFilterId]);
  useEffect(() => {
    if (savingFilterOpen) saveInput.current?.focus();
  }, [savingFilterOpen]);

  const menuContainerRef = useRef<HTMLDivElement | null>(null);
  const hasRestoredScrollRef = useRef(false);

  const savedFilters = preferences.savedFilters ?? [];

  // Restore scroll position once loaded when returning to Library
  useEffect(() => {
    if (loading || hasRestoredScrollRef.current) return;
    hasRestoredScrollRef.current = true;
    const savedY = libraryScrollYRef.current;
    if (savedY > 0) {
      window.requestAnimationFrame(() => {
        window.scrollTo({ top: savedY, behavior: 'auto' });
      });
    }
  }, [loading, libraryScrollYRef]);

  // Persist scroll position when leaving Library
  useEffect(() => {
    const saveScroll = () => {
      libraryScrollYRef.current = window.scrollY;
    };
    window.addEventListener('scroll', saveScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', saveScroll);
    };
  }, [libraryScrollYRef]);

  // Close contextual menu on Escape or outside click
  useEffect(() => {
    if (!openMenuDocId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpenMenuDocId(null);
      }
    };
    const onPointerDown = (e: MouseEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(e.target as Node)
      ) {
        setOpenMenuDocId(null);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [openMenuDocId]);

  const handleApplySavedFilter = (filter: SavedLibraryFilter) => {
    setLibraryCategory(filter.category);
    setLibraryStatus(filter.status);
    setOriginFilter(filter.origin);
    setOnlyFavorites(filter.onlyFavorites);
    setSortBy(filter.sortBy);
    setGlobalSearch(filter.query ?? '');
    showToast(`Filtro aplicado: ${filter.name}`, 'info');
  };

  const handleCreateSavedFilter = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newFilterName.trim();
    if (!clean) return;
    try {
      await saveLibraryFilter({
        name: clean,
        category: libraryCategory,
        status: libraryStatus,
        origin: originFilter,
        onlyFavorites,
        sortBy,
        query: globalSearch.trim() || undefined,
      });
      setNewFilterName('');
      setSavingFilterOpen(false);
      showToast(`Filtro "${clean}" salvo localmente.`);
    } catch {
      showToast('Não foi possível salvar o filtro.', 'error');
    }
  };

  const handleCommitRenameFilter = async (id: string) => {
    const clean = editingFilterName.trim();
    if (!clean) {
      setEditingFilterId(null);
      return;
    }
    try {
      await renameLibraryFilter(id, clean);
      setEditingFilterId(null);
      showToast('Filtro renomeado.');
    } catch {
      showToast('Não foi possível renomear o filtro.', 'error');
    }
  };

  const handleConfirmDeleteFilter = async () => {
    if (!deleteFilterTarget) return;
    const name = deleteFilterTarget.name;
    try {
      await deleteLibraryFilter(deleteFilterTarget.id);
      setDeleteFilterTarget(null);
      showToast(`Filtro "${name}" removido.`, 'info');
    } catch {
      setDeleteFilterTarget(null);
      showToast('Não foi possível remover o filtro.', 'error');
    }
  };

  const handleDuplicateDoc = async (doc: ProcedureDocument) => {
    setOpenMenuDocId(null);
    try {
      const copy = duplicateDocument(
        doc,
        documents,
        preferences.defaultAuthor
      );
      await saveDoc(copy);
      showToast(`Duplicado como ${copy.id}.`);
      navigate(`/editor/${encodeURIComponent(copy.id)}`, {
        state: { from: 'biblioteca' },
      });
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Falha ao duplicar procedimento.',
        'error'
      );
    }
  };

  const handleNewRevision = async (doc: ProcedureDocument) => {
    setOpenMenuDocId(null);
    try {
      const next = createNewRevisionFromPublished(
        doc,
        preferences.defaultAuthor
      );
      await saveDoc(next, { expectedRevisionToken: doc.revisionToken });
      showToast(`Nova revisão ${next.version} aberta para ${next.id}.`);
      navigate(`/editor/${encodeURIComponent(next.id)}`, {
        state: { from: 'biblioteca' },
      });
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Falha ao abrir nova revisão.',
        'error'
      );
    }
  };

  const handleRevertToDraft = async (doc: ProcedureDocument) => {
    setOpenMenuDocId(null);
    try {
      const next = revertDocumentToDraft(doc);
      await saveDoc(next, { expectedRevisionToken: doc.revisionToken });
      showToast(`${doc.id} reaberto como Rascunho.`);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Falha ao reabrir como rascunho.',
        'error'
      );
    }
  };

  const handleConfirmArchive = async () => {
    if (!archiveTarget) return;
    const target = archiveTarget;
    setArchiveTarget(null);
    try {
      const next = archiveDocument(target);
      await saveDoc(next, { expectedRevisionToken: target.revisionToken });
      showToast(`${target.id} arquivado no acervo local.`);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Falha ao arquivar procedimento.',
        'error'
      );
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleteTarget(null);
    try {
      await deleteDoc(target.id, {
        expectedRevisionToken: target.revisionToken,
      });
      showToast(`${target.id} excluído localmente.`, 'info');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Falha ao excluir procedimento.',
        'error'
      );
    }
  };

  const favoriteSet = useMemo(
    () => new Set(preferences.favorites ?? []),
    [preferences.favorites]
  );

  const counts = useMemo(() => {
    return {
      all: documents.length,
      ficha: documents.filter((d) => d.category === 'ficha').length,
      checklist: documents.filter((d) => d.category === 'checklist').length,
      seguranca: documents.filter((d) => d.category === 'seguranca').length,
    };
  }, [documents]);

  const filteredDocs = useMemo(() => {
    const base = filterDocuments(documents, {
      query: globalSearch,
      category: libraryCategory,
      status: libraryStatus,
    });
    const scoped = base.filter((doc) => {
      if (onlyFavorites && !favoriteSet.has(`doc:${doc.id}`)) return false;
      if (originFilter === 'demo' && !doc.isDemoData) return false;
      if (originFilter === 'real' && doc.isDemoData) return false;
      return true;
    });
    return [...scoped].sort((a, b) => {
      if (sortBy === 'code-asc') return a.id.localeCompare(b.id, 'pt-BR');
      if (sortBy === 'title-asc') {
        return a.title.localeCompare(b.title, 'pt-BR');
      }
      return (
        (Date.parse(String(b.updatedAt)) || 0) -
        (Date.parse(String(a.updatedAt)) || 0)
      );
    });
  }, [
    documents,
    globalSearch,
    libraryCategory,
    libraryStatus,
    onlyFavorites,
    originFilter,
    sortBy,
    favoriteSet,
  ]);

  const hasActiveFilters =
    globalSearch.trim().length > 0 ||
    libraryCategory !== 'all' ||
    libraryStatus !== 'all' ||
    onlyFavorites ||
    originFilter !== 'all';

  const handleResetAllFilters = () => {
    resetLibraryFilters();
  };

  const statusFilters: Array<{ value: 'all' | DocStatus; label: string }> = [
    { value: 'all', label: 'Todos' },
    { value: 'Publicado', label: 'Publicado' },
    { value: 'Em revisão', label: 'Em revisão' },
    { value: 'Rascunho', label: 'Rascunho' },
    { value: 'Arquivado', label: 'Arquivado' },
  ];

  const categories: Array<{
    key: 'all' | DocCategory;
    label: string;
    shortLabel: string;
    count: number;
    icon: typeof FolderOpen;
  }> = [
    {
      key: 'all',
      label: 'Todos os documentos',
      shortLabel: 'Todos',
      count: counts.all,
      icon: FolderOpen,
    },
    {
      key: 'ficha',
      label: 'Fichas de equipamento',
      shortLabel: 'Fichas',
      count: counts.ficha,
      icon: Settings2,
    },
    {
      key: 'checklist',
      label: 'Checklists de manutenção',
      shortLabel: 'Checklists',
      count: counts.checklist,
      icon: ClipboardCheck,
    },
    {
      key: 'seguranca',
      label: 'Segurança e LOTO',
      shortLabel: 'Segurança',
      count: counts.seguranca,
      icon: ShieldCheck,
    },
  ];

  const getDocAction = (status: DocStatus, id: string) => {
    const editable = status === 'Em revisão' || status === 'Rascunho';
    return {
      label:
        status === 'Em revisão'
          ? 'Revisar'
          : status === 'Rascunho'
            ? 'Editar'
            : 'Consultar',
      to: editable
        ? `/editor/${encodeURIComponent(id)}`
        : `/detalhe/${encodeURIComponent(id)}`,
    };
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md lg:gap-gutter-lg items-start min-w-0">
      {/* MOBILE HEADER TITLE + SEARCH + FILTERS (< md) */}
      <div className="md:hidden flex flex-col gap-gutter-sm min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <h1 className="font-headline text-display-md-mobile text-light-on-surface dark:text-dark-on-surface">
            Biblioteca
          </h1>
          <span className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">
            <CloudOff className="w-[14px] h-[14px]" aria-hidden="true" />
            <span className="font-label text-label-sm">
              {isOnline ? 'Local' : 'Offline'}
            </span>
          </span>
        </div>

        <label className="flex flex-col">
          <span className="sr-only">Buscar procedimento por código ou título</span>
          <div className="relative flex items-center">
            <Search
              className="w-[18px] h-[18px] text-light-on-surface-variant dark:text-dark-on-surface-variant absolute left-3 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              placeholder="Buscar código ou título..."
              className="w-full min-h-[44px] pl-[38px] pr-gutter-md rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant font-body text-body-md"
            />
          </div>
        </label>

        {/* Mobile category filter strip */}
        <div
          className="flex flex-wrap items-center gap-gutter-xs"
          role="group"
          aria-label="Filtrar por categoria"
        >
          {categories.map((cat) => {
            const active = libraryCategory === cat.key;
            return (
              <button
                key={cat.key}
                type="button"
                aria-pressed={active}
                onClick={() => setLibraryCategory(cat.key)}
                className={`min-h-[44px] px-gutter-sm rounded border font-label text-label-sm transition-colors ${
                  active
                    ? 'border-light-secondary dark:border-dark-secondary bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container'
                    : 'border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container'
                }`}
              >
                {cat.shortLabel} ({cat.count})
              </button>
            );
          })}
        </div>

        {/* Mobile status filter strip */}
        <div
          className="flex flex-wrap items-center gap-gutter-xs"
          role="group"
          aria-label="Filtrar por status"
        >
          {statusFilters.map((st) => {
            const active = libraryStatus === st.value;
            return (
              <button
                key={st.value}
                type="button"
                aria-pressed={active}
                onClick={() => setLibraryStatus(st.value)}
                className={`min-h-[44px] px-gutter-sm rounded border font-label text-label-sm transition-colors ${
                  active
                    ? 'border-light-primary dark:border-dark-primary bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                    : 'border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container'
                }`}
              >
                {st.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* DESKTOP SIDEBAR CATEGORIES (lg+) */}
      <aside
        aria-label="Categorias do acervo"
        className="hidden lg:flex lg:col-span-3 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-md flex-col gap-gutter-md"
      >
        <div className="flex items-center justify-between gap-gutter-xs">
          <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
            Categorias
          </h2>
          <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
            {counts.all} docs
          </span>
        </div>

        <ul className="flex flex-col gap-gutter-xs">
          {categories.map((cat) => {
            const Icon = cat.icon;
            const active = libraryCategory === cat.key;
            return (
              <li key={cat.key}>
                <button
                  type="button"
                  aria-pressed={active}
                  onClick={() => setLibraryCategory(cat.key)}
                  className={`w-full min-h-[40px] px-gutter-sm rounded flex items-center justify-between gap-gutter-xs transition-colors border ${
                    active
                      ? 'border-light-secondary/35 dark:border-dark-secondary/45 bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container font-label text-label-lg'
                      : 'border-transparent text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container font-body text-body-md'
                  }`}
                >
                  <span className="flex items-center gap-gutter-sm min-w-0">
                    <Icon className="w-[17px] h-[17px] shrink-0" aria-hidden="true" />
                    <span className="text-left leading-snug truncate">{cat.label}</span>
                  </span>
                  <span className="font-mono text-label-sm tabular-nums shrink-0">
                    {cat.count}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </aside>

      {/* MAIN CONTENT */}
      <section className="lg:col-span-9 flex flex-col gap-gutter-md min-w-0">
        {/* Desktop Title + Status Filter Bar + View Switcher */}
        <div className="hidden md:flex flex-col gap-gutter-sm">
          <div className="flex flex-wrap items-end justify-between gap-gutter-md">
            <div className="min-w-0">
              <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
                Biblioteca de Procedimentos
              </h1>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Versões publicadas são imutáveis e filtros são preservados ao
                voltar de um documento.
              </p>
            </div>

            {/* Linear-inspired view toggle: Tabela / Quadro */}
            <div
              role="group"
              aria-label="Modo de visualização"
              className="inline-flex items-center gap-gutter-xs p-gutter-xs rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container shrink-0"
            >
              <button
                type="button"
                aria-pressed={libraryViewMode === 'table'}
                onClick={() => setLibraryViewMode('table')}
                className={`min-h-[34px] px-gutter-sm rounded inline-flex items-center gap-gutter-xs font-label text-label-sm transition-colors ${
                  libraryViewMode === 'table'
                    ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container-highest text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface border border-transparent'
                }`}
              >
                <List className="w-[15px] h-[15px]" aria-hidden="true" />
                <span>Tabela</span>
              </button>
              <button
                type="button"
                aria-pressed={libraryViewMode === 'board'}
                onClick={() => setLibraryViewMode('board')}
                className={`min-h-[34px] px-gutter-sm rounded inline-flex items-center gap-gutter-xs font-label text-label-sm transition-colors ${
                  libraryViewMode === 'board'
                    ? 'bg-light-surface-container-lowest dark:bg-dark-surface-container-highest text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface border border-transparent'
                }`}
              >
                <LayoutGrid className="w-[15px] h-[15px]" aria-hidden="true" />
                <span>Quadro</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <div
              className="flex flex-wrap items-center gap-gutter-xs"
              role="group"
              aria-label="Filtrar por status"
            >
              {statusFilters.map((st) => {
                const active = libraryStatus === st.value;
                return (
                  <button
                    key={st.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setLibraryStatus(st.value)}
                    className={`min-h-[36px] px-gutter-md rounded border font-label text-label-sm whitespace-nowrap transition-colors ${
                      active
                        ? 'border-light-primary dark:border-dark-primary bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                        : 'border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container'
                    }`}
                  >
                    {st.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-gutter-xs">
              <button
                type="button"
                aria-pressed={onlyFavorites}
                onClick={() => setOnlyFavorites(!onlyFavorites)}
                className={`min-h-[36px] px-gutter-sm rounded border inline-flex items-center gap-1.5 font-label text-label-sm whitespace-nowrap transition-colors ${
                  onlyFavorites
                    ? 'border-light-primary dark:border-dark-primary bg-light-secondary-container dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary'
                    : 'border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container'
                }`}
              >
                <Star className="w-[14px] h-[14px]" aria-hidden="true" />
                <span>Favoritos</span>
              </button>

              <label className="sr-only" htmlFor="library-origin-filter">
                Filtrar por origem dos dados
              </label>
              <select
                id="library-origin-filter"
                value={originFilter}
                onChange={(e) => setOriginFilter(e.target.value as LibraryOrigin)}
                className="min-h-[36px] px-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface font-label text-label-sm"
              >
                <option value="all">Todas origens</option>
                <option value="real">Criados / importados</option>
                <option value="demo">Demonstrativos</option>
              </select>

              <label className="sr-only" htmlFor="library-sort">
                Ordenar documentos
              </label>
              <select
                id="library-sort"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as LibrarySort)}
                className="min-h-[36px] px-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface font-label text-label-sm"
              >
                <option value="updated-desc">Mais recentes</option>
                <option value="code-asc">Código (A–Z)</option>
                <option value="title-asc">Título (A–Z)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Tablet (md only) category filter strip */}
        <div
          className="hidden md:flex lg:hidden flex-wrap items-center gap-gutter-xs"
          role="group"
          aria-label="Filtrar por categoria"
        >
          {categories.map((cat) => {
            const active = libraryCategory === cat.key;
            return (
              <button
                key={cat.key}
                type="button"
                aria-pressed={active}
                onClick={() => setLibraryCategory(cat.key)}
                className={`min-h-[36px] px-gutter-sm rounded border font-label text-label-sm transition-colors ${
                  active
                    ? 'border-light-secondary dark:border-dark-secondary bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container'
                    : 'border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container'
                }`}
              >
                {cat.shortLabel} ({cat.count})
              </button>
            );
          })}
        </div>

        {/* Result count + removable active filter chips */}
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <p
            aria-live="polite"
            className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums"
          >
            {loading
              ? 'Carregando documentos...'
              : `${filteredDocs.length} de ${documents.length} ${
                  documents.length === 1 ? 'documento' : 'documentos'
                }`}
          </p>

          {hasActiveFilters && (
            <div className="flex flex-wrap items-center gap-gutter-xs">
              {globalSearch.trim() && (
                <button
                  type="button"
                  onClick={() => setGlobalSearch('')}
                  aria-label={`Remover filtro de busca ${globalSearch}`}
                  className="min-h-[44px] sm:min-h-[32px] px-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface inline-flex items-center gap-gutter-xs font-label text-label-sm hover:border-light-primary dark:hover:border-dark-primary transition-colors"
                >
                  <span className="truncate max-w-[160px]">
                    Busca: &ldquo;{globalSearch.trim()}&rdquo;
                  </span>
                  <X className="w-[13px] h-[13px] shrink-0" aria-hidden="true" />
                </button>
              )}
              {libraryCategory !== 'all' && (
                <button
                  type="button"
                  onClick={() => setLibraryCategory('all')}
                  aria-label={`Remover filtro de categoria ${getCategoryLabel(libraryCategory)}`}
                  className="min-h-[44px] sm:min-h-[32px] px-gutter-sm rounded border border-light-secondary/35 dark:border-dark-secondary/45 bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container inline-flex items-center gap-gutter-xs font-label text-label-sm hover:opacity-90 transition-opacity"
                >
                  <span>{getCategoryLabel(libraryCategory)}</span>
                  <X className="w-[13px] h-[13px] shrink-0" aria-hidden="true" />
                </button>
              )}
              {libraryStatus !== 'all' && (
                <button
                  type="button"
                  onClick={() => setLibraryStatus('all')}
                  aria-label={`Remover filtro de status ${libraryStatus}`}
                  className="min-h-[44px] sm:min-h-[32px] px-gutter-sm rounded border border-light-primary/35 dark:border-dark-primary/45 bg-light-info-container dark:bg-dark-info-container text-light-on-info-container dark:text-dark-on-info-container inline-flex items-center gap-gutter-xs font-label text-label-sm hover:opacity-90 transition-opacity"
                >
                  <span>Status: {libraryStatus}</span>
                  <X className="w-[13px] h-[13px] shrink-0" aria-hidden="true" />
                </button>
              )}
              {onlyFavorites && (
                <button
                  type="button"
                  onClick={() => setOnlyFavorites(false)}
                  aria-label="Remover filtro de favoritos"
                  className="min-h-[44px] sm:min-h-[32px] px-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface inline-flex items-center gap-gutter-xs font-label text-label-sm"
                >
                  <span>Favoritos</span>
                  <X className="w-[13px] h-[13px] shrink-0" aria-hidden="true" />
                </button>
              )}
              {originFilter !== 'all' && (
                <button
                  type="button"
                  onClick={() => setOriginFilter('all')}
                  aria-label="Remover filtro de origem"
                  className="min-h-[44px] sm:min-h-[32px] px-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface inline-flex items-center gap-gutter-xs font-label text-label-sm"
                >
                  <span>
                    Origem: {originFilter === 'demo' ? 'Demonstrativos' : 'Locais'}
                  </span>
                  <X className="w-[13px] h-[13px] shrink-0" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={handleResetAllFilters}
                className="min-h-[44px] sm:min-h-[32px] px-gutter-xs font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline whitespace-nowrap"
              >
                Limpar filtros
              </button>
            </div>
          )}
        </div>

        {/* Saved Filters Bar (P05) */}
        {(savedFilters.length > 0 || hasActiveFilters || savingFilterOpen) && (
          <div className="flex flex-wrap items-center gap-gutter-xs rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container px-gutter-sm py-gutter-xs">
            <span className="inline-flex items-center gap-1 font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mr-1">
              <Bookmark className="w-[14px] h-[14px]" aria-hidden="true" />
              <span>Filtros salvos:</span>
            </span>

            {savedFilters.map((flt) =>
              editingFilterId === flt.id ? (
                <form
                  key={flt.id}
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleCommitRenameFilter(flt.id);
                  }}
                  className="inline-flex items-center gap-1"
                >
                  <label className="sr-only" htmlFor={`rename-flt-${flt.id}`}>
                    Novo nome do filtro
                  </label>
                  <input
                    id={`rename-flt-${flt.id}`}
                    type="text"
                    value={editingFilterName}
                    maxLength={60}
                    ref={renameInput}
                    onChange={(e) => setEditingFilterName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') setEditingFilterId(null);
                    }}
                    className="min-h-[32px] w-[140px] px-2 rounded border border-light-primary dark:border-dark-primary bg-light-surface-container-lowest dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-label-sm"
                  />
                  <button
                    type="submit"
                    aria-label="Confirmar novo nome do filtro"
                    className="min-h-[32px] min-w-[32px] inline-flex items-center justify-center rounded border border-light-primary dark:border-dark-primary bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary"
                  >
                    <Check className="w-[13px] h-[13px]" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label="Cancelar edição do nome"
                    onClick={() => setEditingFilterId(null)}
                    className="min-h-[32px] min-w-[32px] inline-flex items-center justify-center rounded border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant"
                  >
                    <X className="w-[13px] h-[13px]" aria-hidden="true" />
                  </button>
                </form>
              ) : (
                <div
                  key={flt.id}
                  className="inline-flex items-center rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => handleApplySavedFilter(flt)}
                    className="min-h-[32px] px-2.5 font-label text-label-sm text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high transition-colors truncate max-w-[160px]"
                    title={`Aplicar filtro "${flt.name}"`}
                  >
                    {flt.name}
                  </button>
                  <button
                    type="button"
                    aria-label={`Renomear filtro ${flt.name}`}
                    onClick={() => {
                      setEditingFilterId(flt.id);
                      setEditingFilterName(flt.name);
                    }}
                    className="min-h-[32px] w-[28px] inline-flex items-center justify-center border-l border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high"
                  >
                    <Pencil className="w-[12px] h-[12px]" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label={`Remover filtro salvo ${flt.name}`}
                    onClick={() => setDeleteFilterTarget(flt)}
                    className="min-h-[32px] w-[28px] inline-flex items-center justify-center border-l border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-error dark:hover:text-dark-error hover:bg-light-error-container/40 dark:hover:bg-dark-error-container/40"
                  >
                    <Trash2 className="w-[12px] h-[12px]" aria-hidden="true" />
                  </button>
                </div>
              )
            )}

            {savingFilterOpen ? (
              <form
                onSubmit={(e) => void handleCreateSavedFilter(e)}
                className="inline-flex items-center gap-1"
              >
                <label className="sr-only" htmlFor="new-saved-filter-name">
                  Nome do filtro salvo
                </label>
                <input
                  id="new-saved-filter-name"
                  type="text"
                  value={newFilterName}
                  maxLength={60}
                  ref={saveInput}
                  placeholder="Ex.: Checklists em revisão"
                  onChange={(e) => setNewFilterName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      setSavingFilterOpen(false);
                      setNewFilterName('');
                    }
                  }}
                  className="min-h-[32px] w-[190px] px-2.5 rounded border border-light-primary dark:border-dark-primary bg-light-surface-container-lowest dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-label-sm"
                />
                <button
                  type="submit"
                  className="min-h-[32px] px-2.5 rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm"
                >
                  Salvar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSavingFilterOpen(false);
                    setNewFilterName('');
                  }}
                  className="min-h-[32px] px-2 rounded border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-sm"
                >
                  Cancelar
                </button>
              </form>
            ) : hasActiveFilters ? (
              <button
                type="button"
                onClick={() => setSavingFilterOpen(true)}
                className="min-h-[32px] px-2.5 rounded border border-dashed border-light-primary/60 dark:border-dark-primary/60 text-light-primary dark:text-dark-primary hover:bg-light-secondary-container/50 dark:hover:bg-dark-surface-container-high inline-flex items-center gap-1 font-label text-label-sm transition-colors"
              >
                <BookmarkPlus className="w-[13px] h-[13px]" aria-hidden="true" />
                <span>Salvar filtro atual</span>
              </button>
            ) : null}
          </div>
        )}

        {/* Discrete Demo Disclaimer + Distinct Safety Alert */}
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
              Dados de demonstração fictícios locais.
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
              Segurança requer revisão técnica antes do uso em campo
            </span>
          </div>
        </div>

        {/* Loading State */}
        {loading && (
          <div
            role="status"
            aria-live="polite"
            className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-md md:p-gutter-lg flex flex-col gap-gutter-md"
          >
            <div className="flex items-center gap-gutter-sm text-light-primary dark:text-dark-primary">
              <Hourglass className="w-[20px] h-[20px] shrink-0" aria-hidden="true" />
              <span className="font-title text-title-md">
                Carregando índice local de procedimentos...
              </span>
            </div>
            <div className="flex flex-col gap-gutter-sm">
              <div className="h-[44px] rounded bg-light-surface-container dark:bg-dark-surface-container" />
              <div className="h-[44px] rounded bg-light-surface-container dark:bg-dark-surface-container" />
              <div className="h-[44px] rounded bg-light-surface-container dark:bg-dark-surface-container" />
            </div>
          </div>
        )}

        {/* Real Error State */}
        {!loading && error && (
          <div
            role="alert"
            className="rounded-lg border border-light-error dark:border-dark-error bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container p-gutter-md md:p-gutter-lg flex flex-col gap-gutter-sm"
          >
            <div className="flex items-center gap-gutter-sm">
              <AlertCircle className="w-[24px] h-[24px] shrink-0" aria-hidden="true" />
              <h2 className="font-title text-title-lg">
                Falha ao ler o armazenamento local
              </h2>
            </div>
            <p className="font-body text-body-md">{error}</p>
            <div className="flex flex-wrap gap-gutter-sm pt-gutter-xs">
              <button
                type="button"
                onClick={() => void refreshAll()}
                className="min-h-[44px] px-gutter-md rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:bg-light-primary-container dark:hover:bg-dark-primary-container hover:text-light-on-primary-container dark:hover:text-dark-on-primary-container font-label text-label-lg transition-colors"
              >
                Tentar novamente
              </button>
              <Link
                to="/configuracoes"
                className="min-h-[44px] px-gutter-md rounded border border-light-outline dark:border-dark-outline bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container inline-flex items-center font-label text-label-lg transition-colors"
              >
                Ir para Restauração
              </Link>
            </div>
          </div>
        )}

        {/* Empty Library vs. No Search Results */}
        {!loading && !error && filteredDocs.length === 0 && (
          <div className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
            <SearchX
              className="w-[32px] h-[32px] text-light-on-surface-variant dark:text-dark-on-surface-variant"
              aria-hidden="true"
            />
            <h2 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
              {documents.length === 0
                ? 'Sua biblioteca local está vazia'
                : onlyFavorites &&
                    !globalSearch.trim() &&
                    libraryCategory === 'all' &&
                    libraryStatus === 'all'
                  ? 'Nenhum procedimento favoritado ainda'
                  : libraryStatus === 'Em revisão' && !globalSearch.trim()
                    ? 'Nenhum procedimento em revisão no momento'
                    : 'Nenhum procedimento encontrado'}
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-md">
              {documents.length === 0
                ? 'Crie o primeiro procedimento a partir de um modelo estruturado ou importe um snapshot JSON em Importações.'
                : onlyFavorites &&
                    !globalSearch.trim() &&
                    libraryCategory === 'all' &&
                    libraryStatus === 'all'
                  ? 'Marque a estrela em qualquer procedimento da biblioteca para fixá-lo aqui e na visão geral.'
                  : libraryStatus === 'Em revisão' && !globalSearch.trim()
                    ? 'A fila de revisão está livre. Novos rascunhos enviados para revisão aparecerão aqui.'
                    : 'Não há documentos correspondentes aos filtros ou termo pesquisado.'}
            </p>
            <SpellingHint
              term={globalSearch}
              candidates={() => filterDocuments(documents, { query: '', category: libraryCategory, status: libraryStatus })}
              choose={setGlobalSearch}
            />
            {documents.length === 0 ? (
              <Link
                to="/modelos"
                className="mt-gutter-sm min-h-[44px] px-gutter-lg rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:bg-light-primary-container dark:hover:bg-dark-primary-container hover:text-light-on-primary-container dark:hover:text-dark-on-primary-container inline-flex items-center font-label text-label-lg transition-colors"
              >
                Explorar modelos
              </Link>
            ) : (
              <button
                type="button"
                onClick={handleResetAllFilters}
                className="mt-gutter-sm min-h-[44px] px-gutter-lg rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:bg-light-primary-container dark:hover:bg-dark-primary-container hover:text-light-on-primary-container dark:hover:text-dark-on-primary-container font-label text-label-lg transition-colors"
              >
                Limpar filtros
              </button>
            )}
          </div>
        )}

        {/* DESKTOP TABLE (md+) */}
        {!loading &&
          !error &&
          filteredDocs.length > 0 &&
          libraryViewMode === 'table' && (
            <div className="hidden md:block w-full overflow-x-auto rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low">
              <table className="w-full text-left border-collapse">
                <caption className="sr-only">
                  Lista de procedimentos técnicos armazenados localmente
                </caption>
                <thead className="bg-light-surface-container-low dark:bg-dark-surface-container border-b border-light-outline-variant dark:border-dark-outline-variant">
                  <tr>
                    <th
                      scope="col"
                      className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant whitespace-nowrap"
                    >
                      Código
                    </th>
                    <th
                      scope="col"
                      className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
                    >
                      Título e categoria
                    </th>
                    <th
                      scope="col"
                      className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant whitespace-nowrap"
                    >
                      Status
                    </th>
                    <th
                      scope="col"
                      className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant whitespace-nowrap"
                    >
                      Versão
                    </th>
                    <th
                      scope="col"
                      className="px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant whitespace-nowrap"
                    >
                      Atualização
                    </th>
                    <th
                      scope="col"
                      className="px-gutter-md py-gutter-sm text-right font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant whitespace-nowrap"
                    >
                      Ação
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                  {filteredDocs.map((doc, rowIndex) => {
                    const action = getDocAction(doc.status, doc.id);
                    const favKey = `doc:${doc.id}`;
                    const isFav = favoriteSet.has(favKey);
                    const openMenuUpward =
                      filteredDocs.length >= 2 &&
                      rowIndex >= filteredDocs.length - 2;
                    return (
                      <tr
                        key={doc.id}
                        className="hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors"
                      >
                        <td className="px-gutter-md py-gutter-sm font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface tabular-nums whitespace-nowrap">
                          {doc.id}
                        </td>
                        <td className="px-gutter-md py-gutter-sm min-w-[200px]">
                          <div className="flex items-center gap-2">
                            <Link
                              to={`/detalhe/${encodeURIComponent(doc.id)}`}
                              state={{ from: 'biblioteca' }}
                              className={`font-title text-title-md hover:underline block ${
                                doc.status === 'Arquivado'
                                  ? 'text-light-on-surface dark:text-dark-on-surface'
                                  : 'text-light-primary dark:text-dark-primary'
                              }`}
                            >
                              {doc.title}
                            </Link>
                            {doc.isDemoData && (
                              <span className="font-label text-[10px] px-1.5 py-0.5 rounded border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-[#929292] shrink-0">
                                Demo
                              </span>
                            )}
                          </div>
                          <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant block">
                            {getCategoryLabel(doc.category)} · {doc.author}
                          </span>
                        </td>
                        <td className="px-gutter-md py-gutter-sm whitespace-nowrap">
                          <StatusBadge status={doc.status} />
                        </td>
                        <td className="px-gutter-md py-gutter-sm font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface tabular-nums whitespace-nowrap">
                          {doc.version}
                        </td>
                        <td className="px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums whitespace-nowrap">
                          {formatPtBrDate(doc.updatedAt)}
                        </td>
                        <td className="px-gutter-md py-gutter-sm text-right whitespace-nowrap">
                          <div
                            className="inline-flex items-center gap-1.5 relative"
                            ref={
                              openMenuDocId === doc.id
                                ? menuContainerRef
                                : undefined
                            }
                          >
                            <button
                              type="button"
                              aria-pressed={isFav}
                              aria-label={
                                isFav
                                  ? `Remover ${doc.id} dos favoritos`
                                  : `Adicionar ${doc.id} aos favoritos`
                              }
                              title={isFav ? 'Remover favorito' : 'Favoritar'}
                              onClick={() => void toggleFavorite(favKey)}
                              className={`inline-flex items-center justify-center w-[36px] h-[36px] rounded border transition-colors ${
                                isFav
                                  ? 'border-light-primary dark:border-dark-primary bg-light-secondary-container dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary'
                                  : 'border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high'
                              }`}
                            >
                              <Star
                                className="w-[15px] h-[15px]"
                                fill={isFav ? 'currentColor' : 'none'}
                                aria-hidden="true"
                              />
                            </button>
                            <button
                              type="button"
                              aria-label={`Exportar ${doc.id}`}
                              title="Exportar MD / PDF / DOCX"
                              onClick={() => setExportTarget(doc)}
                              className="inline-flex items-center justify-center w-[36px] h-[36px] rounded border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high transition-colors"
                            >
                              <Download className="w-[15px] h-[15px]" aria-hidden="true" />
                            </button>
                            <Link
                              to={action.to}
                              state={{ from: 'biblioteca' }}
                              className="inline-flex items-center justify-center min-h-[36px] px-gutter-md rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high font-label text-label-sm transition-colors"
                            >
                              {action.label}
                            </Link>
                            <button
                              type="button"
                              aria-haspopup="menu"
                              aria-expanded={openMenuDocId === doc.id}
                              aria-label={`Mais ações para ${doc.id}`}
                              onClick={() =>
                                setOpenMenuDocId((prev) =>
                                  prev === doc.id ? null : doc.id
                                )
                              }
                              className="inline-flex items-center justify-center w-[36px] h-[36px] rounded border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high transition-colors"
                            >
                              <MoreHorizontal
                                className="w-[16px] h-[16px]"
                                aria-hidden="true"
                              />
                            </button>

                            {openMenuDocId === doc.id && (
                              <div
                                role="menu"
                                aria-label={`Ações para ${doc.id}`}
                                className={`absolute right-0 z-30 w-[210px] rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low shadow-lg py-1 text-left ${
                                  openMenuUpward ? 'bottom-[42px]' : 'top-[42px]'
                                }`}
                              >
                                <Link
                                  role="menuitem"
                                  to={`/detalhe/${encodeURIComponent(doc.id)}`}
                                  state={{ from: 'biblioteca' }}
                                  onClick={() => setOpenMenuDocId(null)}
                                  className="w-full min-h-[38px] px-3 flex items-center gap-2 font-body text-body-md text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high"
                                >
                                  <ExternalLink className="w-[15px] h-[15px] shrink-0" aria-hidden="true" />
                                  <span>Abrir leitura</span>
                                </Link>
                                <Link
                                  role="menuitem"
                                  to={`/editor/${encodeURIComponent(doc.id)}`}
                                  state={{ from: 'biblioteca' }}
                                  onClick={() => setOpenMenuDocId(null)}
                                  className="w-full min-h-[38px] px-3 flex items-center gap-2 font-body text-body-md text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high"
                                >
                                  <Pencil className="w-[15px] h-[15px] shrink-0" aria-hidden="true" />
                                  <span>
                                    {doc.status === 'Publicado' ||
                                    doc.status === 'Arquivado'
                                      ? 'Abrir no editor (bloqueado)'
                                      : 'Editar procedimento'}
                                  </span>
                                </Link>
                                <button
                                  type="button"
                                  role="menuitem"
                                  onClick={() => {
                                    setOpenMenuDocId(null);
                                    void toggleFavorite(favKey);
                                  }}
                                  className="w-full min-h-[38px] px-3 flex items-center gap-2 font-body text-body-md text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high"
                                >
                                  <Star
                                    className="w-[15px] h-[15px] shrink-0"
                                    fill={isFav ? 'currentColor' : 'none'}
                                    aria-hidden="true"
                                  />
                                  <span>
                                    {isFav ? 'Remover favorito' : 'Favoritar'}
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  role="menuitem"
                                  onClick={() => void handleDuplicateDoc(doc)}
                                  className="w-full min-h-[38px] px-3 flex items-center gap-2 font-body text-body-md text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high"
                                >
                                  <Copy className="w-[15px] h-[15px] shrink-0" aria-hidden="true" />
                                  <span>Duplicar como rascunho</span>
                                </button>
                                <button
                                  type="button"
                                  role="menuitem"
                                  onClick={() => {
                                    setOpenMenuDocId(null);
                                    setExportTarget(doc);
                                  }}
                                  className="w-full min-h-[38px] px-3 flex items-center gap-2 font-body text-body-md text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high"
                                >
                                  <Download className="w-[15px] h-[15px] shrink-0" aria-hidden="true" />
                                  <span>Exportar MD / PDF / DOCX</span>
                                </button>
                                {(doc.status === 'Publicado' ||
                                  doc.status === 'Arquivado') && (
                                  <button
                                    type="button"
                                    role="menuitem"
                                    onClick={() => void handleNewRevision(doc)}
                                    className="w-full min-h-[38px] px-3 flex items-center gap-2 font-body text-body-md text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high"
                                  >
                                    <GitBranch className="w-[15px] h-[15px] shrink-0" aria-hidden="true" />
                                    <span>Abrir nova revisão</span>
                                  </button>
                                )}
                                {doc.status !== 'Arquivado' ? (
                                  <button
                                    type="button"
                                    role="menuitem"
                                    onClick={() => {
                                      setOpenMenuDocId(null);
                                      setArchiveTarget(doc);
                                    }}
                                    className="w-full min-h-[38px] px-3 flex items-center gap-2 font-body text-body-md text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high"
                                  >
                                    <Archive className="w-[15px] h-[15px] shrink-0" aria-hidden="true" />
                                    <span>Arquivar</span>
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    role="menuitem"
                                    onClick={() =>
                                      void handleRevertToDraft(doc)
                                    }
                                    className="w-full min-h-[38px] px-3 flex items-center gap-2 font-body text-body-md text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high"
                                  >
                                    <RotateCcw className="w-[15px] h-[15px] shrink-0" aria-hidden="true" />
                                    <span>Reabrir como rascunho</span>
                                  </button>
                                )}
                                <div className="my-1 border-t border-light-outline-variant dark:border-dark-outline-variant" />
                                <button
                                  type="button"
                                  role="menuitem"
                                  onClick={() => {
                                    setOpenMenuDocId(null);
                                    setDeleteTarget(doc);
                                  }}
                                  className="w-full min-h-[38px] px-3 flex items-center gap-2 font-body text-body-md text-light-error dark:text-dark-error hover:bg-light-error-container/50 dark:hover:bg-dark-error-container/60"
                                >
                                  <Trash2 className="w-[15px] h-[15px] shrink-0" aria-hidden="true" />
                                  <span>Excluir localmente</span>
                                </button>
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

        {/* DESKTOP BOARD / QUADRO (md+) */}
        {!loading &&
          !error &&
          filteredDocs.length > 0 &&
          libraryViewMode === 'board' && (
            <div className="hidden md:grid md:grid-cols-2 xl:grid-cols-4 gap-gutter-md items-start">
              {STATUS_COLUMNS.map((colStatus) => {
                const colDocs = filteredDocs.filter(
                  (d) => d.status === colStatus
                );
                return (
                  <div
                    key={colStatus}
                    className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container p-gutter-sm flex flex-col gap-gutter-sm min-w-0"
                  >
                    <div className="flex items-center justify-between gap-gutter-xs px-gutter-xs">
                      <StatusBadge status={colStatus} />
                      <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                        {colDocs.length}
                      </span>
                    </div>
                    {colDocs.length === 0 ? (
                      <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant px-gutter-xs py-gutter-sm">
                        Nenhum item.
                      </p>
                    ) : (
                      <ul className="flex flex-col gap-gutter-sm">
                        {colDocs.map((doc) => {
                          const action = getDocAction(doc.status, doc.id);
                          return (
                            <li
                              key={doc.id}
                              className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-sm flex flex-col gap-gutter-xs"
                            >
                              <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                                {doc.id} · {doc.version}
                              </span>
                              <Link
                                to={action.to}
                                state={{ from: 'biblioteca' }}
                                className="font-title text-body-md font-semibold text-light-on-surface dark:text-dark-on-surface hover:text-light-primary dark:hover:text-dark-primary hover:underline break-words"
                              >
                                {doc.title}
                              </Link>
                              <div className="flex items-center justify-between gap-gutter-xs pt-gutter-xs border-t border-light-outline-variant dark:border-dark-outline-variant">
                                <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                                  {formatPtBrDate(doc.updatedAt)}
                                </span>
                                <Link
                                  to={action.to}
                                  state={{ from: 'biblioteca' }}
                                  className="font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline"
                                >
                                  {action.label}
                                </Link>
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                );
              })}
            </div>
          )}

        {/* MOBILE COMPACT LIST (< md): code, title, status, version, explicit action */}
        {!loading && !error && filteredDocs.length > 0 && (
          <ul className="md:hidden flex flex-col divide-y divide-light-outline-variant dark:divide-dark-outline-variant rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low overflow-hidden">
            {filteredDocs.map((doc) => {
              const action = getDocAction(doc.status, doc.id);
              const favKey = `doc:${doc.id}`;
              const isFav = favoriteSet.has(favKey);
              return (
                <li
                  key={doc.id}
                  className="p-gutter-md flex flex-col gap-gutter-sm min-w-0"
                >
                  <div className="flex flex-wrap items-center justify-between gap-gutter-xs">
                    <span className="font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface tabular-nums">
                      {doc.id} · {doc.version}
                    </span>
                    <StatusBadge status={doc.status} />
                  </div>
                  <Link
                    to={`/detalhe/${encodeURIComponent(doc.id)}`}
                    state={{ from: 'biblioteca' }}
                    className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface hover:text-light-primary dark:hover:text-dark-primary break-words"
                  >
                    {doc.title}
                  </Link>
                  <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                    <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                      {formatPtBrDate(doc.updatedAt)} · {doc.author}
                    </span>
                    <div className="flex items-center gap-gutter-xs shrink-0">
                      <button
                        type="button"
                        aria-pressed={isFav}
                        aria-label={
                          isFav
                            ? `Remover ${doc.id} dos favoritos`
                            : `Adicionar ${doc.id} aos favoritos`
                        }
                        onClick={() => void toggleFavorite(favKey)}
                        className={`min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded border transition-colors ${
                          isFav
                            ? 'border-light-primary dark:border-dark-primary bg-light-secondary-container dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary'
                            : 'border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant'
                        }`}
                      >
                        <Star
                          className="w-[16px] h-[16px]"
                          fill={isFav ? 'currentColor' : 'none'}
                          aria-hidden="true"
                        />
                      </button>
                      <button
                        type="button"
                        aria-label={`Exportar ${doc.id}`}
                        onClick={() => setExportTarget(doc)}
                        className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant"
                      >
                        <Download className="w-[16px] h-[16px]" aria-hidden="true" />
                      </button>
                      <Link
                        to={action.to}
                        state={{ from: 'biblioteca' }}
                        className="min-h-[44px] px-gutter-md rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface inline-flex items-center font-label text-label-sm whitespace-nowrap shrink-0"
                      >
                        {action.label}
                      </Link>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {exportTarget && (
        <ExportModal
          doc={exportTarget}
          isOpen={Boolean(exportTarget)}
          defaultFormat={preferences.defaultExportFormat}
          onClose={() => setExportTarget(null)}
        />
      )}

      <ConfirmDialog
        isOpen={Boolean(archiveTarget)}
        title="Arquivar procedimento?"
        description={
          archiveTarget
            ? `O documento ${archiveTarget.id} (${archiveTarget.version}) será marcado como Arquivado no acervo local, preservando todo o histórico de revisões.`
            : ''
        }
        confirmLabel="Arquivar"
        onConfirm={() => void handleConfirmArchive()}
        onCancel={() => setArchiveTarget(null)}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        variant="danger"
        title="Excluir procedimento localmente?"
        description={
          deleteTarget
            ? deleteTarget.status === 'Publicado' ||
              deleteTarget.status === 'Arquivado'
              ? `Atenção: ${deleteTarget.id} (${deleteTarget.version}) está ${deleteTarget.status}. Esta ação removerá o registro e seu histórico apenas deste navegador. Prefira Arquivar ou exporte um backup JSON antes.`
              : `Esta ação removerá ${deleteTarget.id} (${deleteTarget.title}) e seu histórico deste navegador. Não é possível desfazer sem backup JSON.`
            : ''
        }
        confirmLabel="Excluir definitivamente"
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteFilterTarget)}
        variant="danger"
        title="Remover filtro salvo?"
        description={
          deleteFilterTarget
            ? `O atalho de filtro "${deleteFilterTarget.name}" será removido das preferências locais.`
            : ''
        }
        confirmLabel="Remover filtro"
        onConfirm={() => void handleConfirmDeleteFilter()}
        onCancel={() => setDeleteFilterTarget(null)}
      />
    </div>
  );
}

// Reutiliza palavras apenas enquanto o registro existir e o título não mudar.
const titleWords = new WeakMap<{ title: string }, { title: string; words: { word: string; key: string }[] }>();
const fold = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

function suggestionWords(item: { title: string }) {
  const cached = titleWords.get(item);
  if (cached && cached.title === item.title) return cached.words;
  const words = item.title.split(/[\s,;:()!?–—]+/)
    .map(word => ({ word, key: fold(word) }))
    .filter(({ key }) => /^[a-z]{5,40}$/.test(key));
  if (item.title.length <= 256) titleWords.set(item, { title: item.title, words });
  return words;
}

// Sugestão opcional apenas para palavras inteiras. Não amplia a lista de resultados.
function SpellingHint({ term, candidates, choose }: {
  term: string;
  candidates: () => ReadonlyArray<{ title: string }>;
  choose: (word: string) => void;
}) {
  const query = fold(term.trim());
  if (!/^[a-z]{5,40}$/.test(query)) return null;

  function oneEdit(word: string) {
    if (Math.abs(word.length - query.length) > 1) return false;
    const [short, long] = word.length < query.length ? [word, query] : [query, word];
    let i = 0;
    while (i < short.length && short[i] === long[i]) i++;
    if (short.length !== long.length) return short.slice(i) === long.slice(i + 1);
    if (i === short.length) return false;
    return short.slice(i + 1) === long.slice(i + 1) ||
      (short[i] === long[i + 1] && short[i + 1] === long[i] && short.slice(i + 2) === long.slice(i + 2));
  }

  let suggestion = '';
  let suggestionKey = '';
  for (const item of candidates()) {
    for (const { word, key } of suggestionWords(item)) {
      if (!oneEdit(key)) continue;
      if (suggestion && suggestionKey !== key) return null;
      suggestionKey = key;
      suggestion = word;
    }
  }
  if (!suggestion) return null;
  return (
    <button type="button" className="min-h-[44px] px-3 underline underline-offset-4 rounded focus-visible:outline-2"
      onClick={() => choose(suggestion)}>
      Você quis dizer <strong>{suggestion}</strong>?
    </button>
  );
}
