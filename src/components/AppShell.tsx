import {
  AlertCircle,
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  CloudOff,
  FileSpreadsheet,
  FileText,
  FolderArchive,
  GitCompareArrows,
  LayoutDashboard,
  LayoutTemplate,
  Library,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  PenLine,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Sun,
  Upload,
  X,
} from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Link,
  NavLink,
  useBlocker,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import { useLibrary } from '../context/LibraryContext.tsx';
import { filterPcmCatalog } from '../data/pcmCatalog.ts';
import { PCM_RESOURCES } from '../data/pcmLibrary.ts';
import { filterDocuments } from '../utils/procedureLogic.ts';
import { ConfirmDialog } from './ConfirmDialog.tsx';

const SIDEBAR_STORAGE_KEY = 'procedure_library_sidebar_collapsed';

interface NavEntry {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  end?: boolean;
  badge?: number;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    documents,
    templates,
    theme,
    themeMode,
    toggleTheme,
    globalSearch,
    setGlobalSearch,
    pendingReviewCount,
    isOnline,
    offlineReady,
    offlineStatus,
    swUpdateAvailable,
    hasUnsavedDrafts,
    setHasUnsavedDrafts,
    applySwUpdate,
    dismissSwUpdate,
    preferences,
    toast,
    dismissToast,
  } = useLibrary();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [searchOpen, setSearchOpen] = useState(false);
  const mobileMenuBtnRef = useRef<HTMLButtonElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const searchContainerRef = useRef<HTMLFormElement | null>(null);
  const location = useLocation();
  const navigate = useNavigate();

  // Global unsaved-draft navigation guard (covers nav links, search links, and browser back/forward)
  const navBlocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      hasUnsavedDrafts &&
      (currentLocation.pathname !== nextLocation.pathname ||
        currentLocation.search !== nextLocation.search)
  );

  const toggleSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const trimmedQuery = globalSearch.trim();
  const quickResults = useMemo(() => {
    if (!trimmedQuery) {
      return { docs: [], pcm: [], templates: [], total: 0 };
    }
    const qLower = trimmedQuery.toLowerCase();
    const docs = filterDocuments(documents, { query: trimmedQuery });
    const pcm = filterPcmCatalog(PCM_RESOURCES, { query: trimmedQuery });
    const matchedTpls = templates.filter((tpl) =>
      `${tpl.id} ${tpl.title} ${tpl.description}`.toLowerCase().includes(qLower)
    );
    return {
      docs,
      pcm,
      templates: matchedTpls,
      total: docs.length + pcm.length + matchedTpls.length,
    };
  }, [trimmedQuery, documents, templates]);

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(e.target as Node)
      ) {
        setSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, []);

  useEffect(() => {
    setSearchOpen(false);
    setMobileMenuOpen(false);
  }, [location.pathname]);

  // Contextual '/' and 'Ctrl/Cmd+K' shortcuts to focus search — ignored during IME or inside open modals
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && mobileMenuOpen) {
        setMobileMenuOpen(false);
        mobileMenuBtnRef.current?.focus();
        return;
      }
      if (e.defaultPrevented || e.isComposing) return;
      const isCmdK =
        (e.ctrlKey || e.metaKey) &&
        !e.altKey &&
        !e.shiftKey &&
        e.key.toLowerCase() === 'k';
      const isSlash = e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey;
      if (!isCmdK && !isSlash) return;

      const target = e.target as HTMLElement | null;
      if (
        isSlash &&
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      const field =
        window.innerWidth >= 768
          ? searchInputRef.current
          : document.querySelector<HTMLInputElement>('main input[type="search"]');
      if (
        !mobileMenuOpen &&
        !document.querySelector('[aria-modal="true"]') &&
        field?.getClientRects().length
      ) {
        e.preventDefault();
        field.focus();
        field.select();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  const isBiblioteca = location.pathname.startsWith('/biblioteca');
  const searchPlaceholder = location.pathname.startsWith('/acervo-pcm')
    ? 'Filtrar planilhas Excel e documentos Word PCM...'
    : location.pathname.startsWith('/modelos')
      ? 'Filtrar modelos estruturados por nome ou código...'
      : location.pathname.startsWith('/revisoes')
        ? 'Filtrar revisões por código, versão ou responsável...'
        : location.pathname.startsWith('/importacoes')
          ? 'Filtrar itens do snapshot PCM Direto...'
          : 'Buscar procedimentos, códigos PCM ou modelos...';

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchOpen(false);
    if (
      !location.pathname.startsWith('/biblioteca') &&
      !location.pathname.startsWith('/acervo-pcm') &&
      !location.pathname.startsWith('/modelos') &&
      !location.pathname.startsWith('/revisoes') &&
      !location.pathname.startsWith('/importacoes')
    ) {
      if (quickResults.docs.length === 0 && quickResults.pcm.length > 0) {
        navigate('/acervo-pcm');
      } else {
        navigate('/biblioteca');
      }
    }
  };

  const navGroups: Array<{ label: string; items: NavEntry[] }> = [
    {
      label: 'PRINCIPAL',
      items: [
        { to: '/', label: 'Visão geral', icon: LayoutDashboard, end: true },
        { to: '/biblioteca', label: 'Biblioteca', icon: Library },
        { to: '/modelos', label: 'Modelos', icon: LayoutTemplate },
        { to: '/editor', label: 'Editor', icon: PenLine },
        {
          to: '/revisoes',
          label: 'Revisões',
          icon: GitCompareArrows,
          badge: pendingReviewCount,
        },
      ],
    },
    {
      label: 'RECURSOS',
      items: [
        { to: '/acervo-pcm', label: 'Acervo PCM', icon: FolderArchive },
        { to: '/importacoes', label: 'Importações', icon: Upload },
      ],
    },
    {
      label: 'SISTEMA',
      items: [{ to: '/configuracoes', label: 'Configurações', icon: Settings }],
    },
  ];

  const allNavItems = navGroups.flatMap((g) => g.items);

  const isNavActive = (to: string, end?: boolean) => {
    if (end) return location.pathname === '/';
    if (to === '/biblioteca') {
      return (
        location.pathname.startsWith('/biblioteca') ||
        location.pathname.startsWith('/detalhe')
      );
    }
    return location.pathname.startsWith(to);
  };

  const breadcrumbs = useMemo(() => {
    const p = location.pathname;
    if (p === '/') return [];
    const items: Array<{ label: string; to?: string }> = [
      { label: 'Visão geral', to: '/' },
    ];
    if (p.startsWith('/detalhe/')) {
      const id = decodeURIComponent(p.replace('/detalhe/', ''));
      items.push({ label: 'Biblioteca', to: '/biblioteca' });
      items.push({ label: id });
    } else if (p.startsWith('/editor/')) {
      const id = decodeURIComponent(p.replace('/editor/', ''));
      items.push({ label: 'Biblioteca', to: '/biblioteca' });
      items.push({ label: `Editor · ${id}` });
    } else if (p === '/editor') {
      items.push({ label: 'Editor' });
    } else if (p.startsWith('/biblioteca')) {
      items.push({ label: 'Biblioteca' });
    } else if (p.startsWith('/modelos')) {
      items.push({ label: 'Modelos' });
    } else if (p.startsWith('/revisoes')) {
      items.push({ label: 'Revisões' });
    } else if (p.startsWith('/acervo-pcm')) {
      items.push({ label: 'Acervo PCM' });
    } else if (p.startsWith('/importacoes')) {
      items.push({ label: 'Importações' });
    } else if (p.startsWith('/configuracoes')) {
      items.push({ label: 'Configurações' });
    }
    return items;
  }, [location.pathname]);

  const themeToggleLabel =
    theme === 'dark'
      ? `Tema escuro ativo${themeMode === 'system' ? ' (sistema)' : ''}. Alternar para tema claro.`
      : `Tema claro ativo${themeMode === 'system' ? ' (sistema)' : ''}. Alternar para tema escuro.`;

  const renderBrandMark = () => (
    <>
      <span
        data-logo-slot="official"
        aria-hidden="true"
        className="shrink-0"
      />
      <span
        aria-hidden="true"
        className="flex items-center justify-center rounded-md w-8 h-8 shrink-0 bg-light-primary dark:bg-dark-primary text-white"
      >
        <BookOpen size={18} strokeWidth={2.2} />
      </span>
    </>
  );

  return (
    <div className="min-h-screen flex bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface overflow-x-hidden">
      {/* SKIP LINK TO MAIN CONTENT */}
      <a
        href="#main-content"
        onClick={(event) => {
          event.preventDefault();
          const main = document.getElementById('main-content');
          main?.focus({ preventScroll: true });
          main?.scrollIntoView({ block: 'start' });
        }}
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:rounded focus:bg-light-primary focus:text-light-on-primary dark:focus:bg-dark-primary dark:focus:text-dark-on-primary focus:outline-2 focus:shadow-lg font-label text-label-md"
      >
        Pular para o conteúdo principal
      </a>

      {/* DESKTOP COLLAPSIBLE SIDEBAR (md+) */}
      <aside
        aria-label="Menu lateral"
        className={`hidden md:flex flex-col shrink-0 sticky top-0 h-dvh bg-light-surface-container-lowest dark:bg-dark-surface-dim border-r border-light-outline-variant dark:border-dark-outline-variant transition-[width] duration-150 no-print ${
          sidebarCollapsed ? 'w-[68px]' : 'w-[236px]'
        }`}
      >
        <div
          className={`flex items-center h-[60px] border-b border-light-outline-variant dark:border-dark-outline-variant px-gutter-sm shrink-0 ${
            sidebarCollapsed ? 'justify-center' : 'justify-between gap-gutter-xs'
          }`}
        >
          <Link
            to="/"
            title="Procedure Library"
            aria-label="Ir para Visão geral — Procedure Library"
            className="flex items-center gap-gutter-sm min-w-0 rounded focus-visible:outline-2 px-1 py-1"
          >
            {renderBrandMark()}
            {!sidebarCollapsed && (
              <span className="font-headline text-title-md font-semibold text-light-on-surface dark:text-dark-on-surface leading-tight truncate">
                Procedure Library
              </span>
            )}
          </Link>
        </div>

        <nav
          aria-label="Navegação principal"
          className="flex-1 overflow-y-auto px-gutter-xs py-gutter-sm flex flex-col gap-gutter-md"
        >
          {navGroups.map((group) => (
            <div key={group.label} className="flex flex-col gap-0.5">
              {!sidebarCollapsed && (
                <span className="px-gutter-sm pb-1 font-label text-[11px] font-semibold tracking-wider text-light-on-surface-variant dark:text-[#929292]">
                  {group.label}
                </span>
              )}
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = isNavActive(item.to, item.end);
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    title={sidebarCollapsed ? item.label : undefined}
                    aria-label={sidebarCollapsed ? item.label : undefined}
                    aria-current={active ? 'page' : undefined}
                    className={`relative min-h-[40px] rounded flex items-center transition-colors border ${
                      sidebarCollapsed
                        ? 'justify-center px-0'
                        : 'justify-between px-gutter-sm gap-gutter-sm'
                    } ${
                      active
                        ? 'border-light-primary/25 dark:border-dark-primary/40 bg-light-secondary-container dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary font-semibold'
                        : 'border-transparent text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container'
                    }`}
                  >
                    <span
                      className={`flex items-center min-w-0 ${
                        sidebarCollapsed ? 'justify-center' : 'gap-gutter-sm'
                      }`}
                    >
                      <Icon
                        className="w-[18px] h-[18px] shrink-0"
                        aria-hidden="true"
                      />
                      {!sidebarCollapsed && (
                        <span className="font-label text-label-lg truncate">
                          {item.label}
                        </span>
                      )}
                    </span>
                    {!sidebarCollapsed &&
                      typeof item.badge === 'number' &&
                      item.badge > 0 && (
                        <span
                          className="inline-flex items-center justify-center min-w-[20px] h-[20px] px-1.5 rounded bg-light-surface-container dark:bg-dark-surface-container-highest text-light-on-surface dark:text-dark-on-surface font-mono text-[11px] tabular-nums shrink-0"
                          aria-label={`${item.badge} revisões ou rascunhos pendentes`}
                        >
                          {item.badge}
                        </span>
                      )}
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="border-t border-light-outline-variant dark:border-dark-outline-variant p-gutter-xs flex flex-col gap-1 shrink-0">
          <button
            type="button"
            onClick={toggleSidebar}
            aria-expanded={!sidebarCollapsed}
            aria-label={
              sidebarCollapsed ? 'Expandir barra lateral' : 'Recolher barra lateral'
            }
            title={
              sidebarCollapsed ? 'Expandir barra lateral' : 'Recolher barra lateral'
            }
            className={`min-h-[40px] rounded flex items-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors ${
              sidebarCollapsed ? 'justify-center px-0' : 'px-gutter-sm gap-gutter-sm'
            }`}
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
            ) : (
              <>
                <PanelLeftClose className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                <span className="font-label text-label-sm">Recolher menu</span>
              </>
            )}
          </button>
        </div>
      </aside>

      {/* RIGHT COLUMN: HEADER + BANNERS + MAIN */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* DESKTOP COMPACT HEADER (md+) */}
        <header className="hidden md:flex items-center justify-between gap-gutter-md h-[60px] bg-light-surface-container-lowest dark:bg-dark-surface-dim border-b border-light-outline-variant dark:border-dark-outline-variant px-gutter-lg shrink-0 no-print">
          <form
            ref={searchContainerRef}
            onSubmit={handleSearchSubmit}
            className="relative flex-1 min-w-[200px] max-w-xl"
            role="search"
          >
            <label className="flex flex-col">
              <span className="sr-only">
                Buscar procedimentos, arquivos PCM ou modelos (atalho Ctrl+K ou /)
              </span>
              <div className="relative flex items-center">
                <Search
                  className="w-[16px] h-[16px] text-light-on-surface-variant dark:text-[#929292] absolute left-3 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  ref={searchInputRef}
                  type="search"
                  value={globalSearch}
                  aria-expanded={Boolean(searchOpen && trimmedQuery)}
                  aria-controls="global-search-results"
                  onFocus={() => {
                    if (trimmedQuery) setSearchOpen(true);
                  }}
                  onChange={(e) => {
                    setGlobalSearch(e.target.value);
                    setSearchOpen(Boolean(e.target.value.trim()));
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      if (searchOpen) {
                        e.stopPropagation();
                        setSearchOpen(false);
                      } else if (globalSearch) {
                        e.stopPropagation();
                        setGlobalSearch('');
                      } else {
                        e.currentTarget.blur();
                      }
                    }
                  }}
                  placeholder={searchPlaceholder}
                  className="w-full min-h-[38px] pl-[36px] pr-16 py-1 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-[#929292] hover:border-light-outline dark:hover:border-dark-outline font-body text-body-md transition-colors"
                />
                {!globalSearch && (
                  <kbd
                    aria-hidden="true"
                    className="hidden lg:inline-flex items-center justify-center px-1.5 h-[22px] text-[11px] font-mono rounded border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-[#929292] absolute right-2 pointer-events-none"
                  >
                    Ctrl K
                  </kbd>
                )}
              </div>
            </label>

            {searchOpen && trimmedQuery && (
              <div
                id="global-search-results"
                role="region"
                aria-label="Resultados rápidos da busca global"
                className="absolute left-0 right-0 top-[calc(100%+6px)] z-40 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container shadow-lg overflow-hidden max-h-[70vh] overflow-y-auto"
              >
                {quickResults.total === 0 ? (
                  <div className="p-gutter-md font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Nenhum resultado em procedimentos, acervo PCM ou modelos para &ldquo;{trimmedQuery}&rdquo;.
                  </div>
                ) : (
                  <div className="flex flex-col divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                    {quickResults.docs.length > 0 && (
                      <div className="p-gutter-sm">
                        <div className="flex items-center justify-between px-gutter-xs pb-1">
                          <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            Procedimentos locais ({quickResults.docs.length})
                          </span>
                          <Link
                            to="/biblioteca"
                            onClick={() => setSearchOpen(false)}
                            className="font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline"
                          >
                            Ver todos
                          </Link>
                        </div>
                        <ul className="flex flex-col">
                          {quickResults.docs.slice(0, 4).map((doc) => (
                            <li key={doc.id}>
                              <Link
                                to={
                                  doc.status === 'Publicado' ||
                                  doc.status === 'Arquivado'
                                    ? `/detalhe/${encodeURIComponent(doc.id)}`
                                    : `/editor/${encodeURIComponent(doc.id)}`
                                }
                                onClick={() => setSearchOpen(false)}
                                className="min-h-[44px] px-gutter-xs py-1.5 rounded flex items-center justify-between gap-gutter-sm hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high transition-colors"
                              >
                                <div className="min-w-0">
                                  <span className="block font-body text-body-md font-medium text-light-on-surface dark:text-dark-on-surface truncate">
                                    {doc.title}
                                  </span>
                                  <span className="block font-mono text-label-sm text-light-on-surface-variant dark:text-[#929292] tabular-nums">
                                    {doc.id} · {doc.version} · {doc.status}
                                  </span>
                                </div>
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {quickResults.pcm.length > 0 && (
                      <div className="p-gutter-sm">
                        <div className="flex items-center justify-between px-gutter-xs pb-1">
                          <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            Acervo PCM (.xlsx / .docx) ({quickResults.pcm.length})
                          </span>
                          <Link
                            to="/acervo-pcm"
                            onClick={() => setSearchOpen(false)}
                            className="font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline"
                          >
                            Ver no acervo
                          </Link>
                        </div>
                        <ul className="flex flex-col">
                          {quickResults.pcm.slice(0, 4).map((item) => {
                            const Icon =
                              item.format === 'xlsx'
                                ? FileSpreadsheet
                                : FileText;
                            return (
                              <li key={item.id}>
                                <Link
                                  to="/acervo-pcm"
                                  onClick={() => setSearchOpen(false)}
                                  className="min-h-[44px] px-gutter-xs py-1.5 rounded flex items-center justify-between gap-gutter-sm hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high transition-colors"
                                >
                                  <div className="flex items-center gap-gutter-sm min-w-0">
                                    <Icon
                                      className={`w-[16px] h-[16px] shrink-0 ${
                                        item.format === 'xlsx'
                                          ? 'text-light-success dark:text-dark-success'
                                          : 'text-light-primary dark:text-dark-primary'
                                      }`}
                                      aria-hidden="true"
                                    />
                                    <div className="min-w-0">
                                      <span className="block font-body text-body-md font-medium text-light-on-surface dark:text-dark-on-surface truncate">
                                        {item.title}
                                      </span>
                                      <span className="block font-mono text-label-sm text-light-on-surface-variant dark:text-[#929292] tabular-nums">
                                        {item.code} · {item.format.toUpperCase()} · {item.area}
                                      </span>
                                    </div>
                                  </div>
                                </Link>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    )}

                    {quickResults.templates.length > 0 && (
                      <div className="p-gutter-sm">
                        <div className="flex items-center justify-between px-gutter-xs pb-1">
                          <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            Modelos estruturados ({quickResults.templates.length})
                          </span>
                          <Link
                            to="/modelos"
                            onClick={() => setSearchOpen(false)}
                            className="font-label text-label-sm text-light-primary dark:text-dark-primary hover:underline"
                          >
                            Abrir modelos
                          </Link>
                        </div>
                        <ul className="flex flex-col">
                          {quickResults.templates.slice(0, 3).map((tpl) => (
                            <li key={tpl.id}>
                              <Link
                                to="/modelos"
                                onClick={() => setSearchOpen(false)}
                                className="min-h-[44px] px-gutter-xs py-1.5 rounded flex items-center justify-between gap-gutter-sm hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high transition-colors"
                              >
                                <div className="min-w-0">
                                  <span className="block font-body text-body-md font-medium text-light-on-surface dark:text-dark-on-surface truncate">
                                    {tpl.title}
                                  </span>
                                  <span className="block font-mono text-label-sm text-light-on-surface-variant dark:text-[#929292]">
                                    {tpl.id} · {tpl.blockLabel}
                                  </span>
                                </div>
                              </Link>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </form>

          <div className="flex items-center gap-gutter-sm shrink-0">
            <span
              role="status"
              aria-live="polite"
              className={`inline-flex items-center gap-gutter-xs min-h-[34px] px-gutter-sm rounded border whitespace-nowrap ${
                offlineReady
                  ? 'border-light-success/40 dark:border-dark-success/40 bg-light-success-container dark:bg-dark-success-container text-light-on-success-container dark:text-dark-on-success-container'
                  : 'border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface-variant dark:text-dark-on-surface-variant'
              }`}
              title={
                offlineReady
                  ? `Offline pronto: ${offlineStatus.cachedCount}/${offlineStatus.totalCount} arquivos verificados no cache (${offlineStatus.cacheVersion ?? 'produção'}) e dados em IndexedDB.`
                  : !isOnline
                    ? 'Sem rede — operando com armazenamento local IndexedDB.'
                    : offlineStatus.isProduction
                      ? 'Armazenamento local IndexedDB ativo (cache offline em preparação ou não ativo).'
                      : 'Armazenamento local IndexedDB ativo (Service Worker desativado em desenvolvimento).'
              }
            >
              {offlineReady ? (
                <CheckCircle2 className="w-[14px] h-[14px] shrink-0" aria-hidden="true" />
              ) : (
                <CloudOff className="w-[14px] h-[14px] shrink-0" aria-hidden="true" />
              )}
              <span className="font-label text-label-sm">
                {offlineReady
                  ? 'Offline pronto'
                  : isOnline
                    ? 'Local'
                    : 'Offline · Local'}
              </span>
            </span>

            <Link
              to="/configuracoes"
              aria-label={`Idioma atual: ${preferences.language === 'en' ? 'English (EN)' : 'Português (BR)'}`}
              className="hidden lg:inline-flex items-center justify-center min-h-[38px] px-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high transition-colors whitespace-nowrap"
            >
              <span className="font-mono text-label-sm">
                {preferences.language === 'en' ? 'EN' : 'PT-BR'}
              </span>
            </Link>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={themeToggleLabel}
              title={themeToggleLabel}
              className="inline-flex items-center justify-center w-[38px] h-[38px] rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high transition-colors"
            >
              {theme === 'dark' ? (
                <Sun className="w-[18px] h-[18px]" aria-hidden="true" />
              ) : (
                <Moon className="w-[18px] h-[18px]" aria-hidden="true" />
              )}
            </button>

            <Link
              to="/modelos"
              className="inline-flex items-center justify-center gap-gutter-xs min-h-[38px] px-gutter-md rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:bg-light-primary-container dark:hover:bg-dark-primary-container hover:text-light-on-primary-container dark:hover:text-dark-on-primary-container active:opacity-90 transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-[16px] h-[16px]" aria-hidden="true" />
              <span className="font-label text-label-sm font-semibold">
                Novo procedimento
              </span>
            </Link>
          </div>
        </header>

        {/* MOBILE COMPACT HEADER (< md) */}
        <header className="md:hidden bg-light-surface-container-lowest dark:bg-dark-surface-dim border-b border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-sm no-print">
          <div className="flex items-center justify-between gap-gutter-sm">
            <div className="flex items-center gap-gutter-sm min-w-0">
              <button
                ref={mobileMenuBtnRef}
                type="button"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                aria-expanded={mobileMenuOpen}
                aria-controls="mobile-nav"
                aria-label={
                  mobileMenuOpen
                    ? 'Fechar menu de navegação'
                    : 'Abrir menu de navegação'
                }
                className="inline-flex items-center justify-center w-[44px] h-[44px] rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface shrink-0"
              >
                {mobileMenuOpen ? (
                  <X className="w-[20px] h-[20px]" aria-hidden="true" />
                ) : (
                  <Menu className="w-[20px] h-[20px]" aria-hidden="true" />
                )}
              </button>
              <Link
                to="/"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-gutter-sm min-w-0 min-h-[44px]"
              >
                {renderBrandMark()}
                <span className="font-headline text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                  Procedure Library
                </span>
              </Link>
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={themeToggleLabel}
              className="inline-flex items-center justify-center w-[44px] h-[44px] rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high shrink-0"
            >
              {theme === 'dark' ? (
                <Sun className="w-[19px] h-[19px]" aria-hidden="true" />
              ) : (
                <Moon className="w-[19px] h-[19px]" aria-hidden="true" />
              )}
            </button>
          </div>

          {mobileMenuOpen && (
            <nav
              id="mobile-nav"
              aria-label="Navegação mobile"
              className="mt-gutter-sm pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant grid grid-cols-2 gap-gutter-xs"
            >
              {allNavItems.map((item) => {
                const Icon = item.icon;
                const active = isNavActive(item.to, item.end);
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setMobileMenuOpen(false)}
                    aria-current={active ? 'page' : undefined}
                    className={`min-h-[44px] px-gutter-sm rounded flex items-center gap-gutter-xs border ${
                      active
                        ? 'border-light-primary/30 dark:border-dark-primary/40 bg-light-secondary-container dark:bg-dark-surface-container-high text-light-primary dark:text-dark-primary font-label text-label-sm font-semibold'
                        : 'border-transparent font-body text-body-md text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container'
                    }`}
                  >
                    <Icon className="w-[16px] h-[16px] shrink-0" aria-hidden="true" />
                    <span className="truncate">
                      {item.label}
                      {typeof item.badge === 'number' && item.badge > 0
                        ? ` (${item.badge})`
                        : ''}
                    </span>
                  </NavLink>
                );
              })}
              <div
                role="status"
                className={`col-span-2 mt-gutter-xs px-gutter-sm py-gutter-xs rounded border flex items-center gap-gutter-xs ${
                  offlineReady
                    ? 'border-light-success/40 dark:border-dark-success/40 bg-light-success-container dark:bg-dark-success-container text-light-on-success-container dark:text-dark-on-success-container'
                    : 'border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low text-light-on-surface-variant dark:text-dark-on-surface-variant'
                }`}
              >
                {offlineReady ? (
                  <CheckCircle2 className="w-[15px] h-[15px] shrink-0" aria-hidden="true" />
                ) : (
                  <CloudOff className="w-[15px] h-[15px] shrink-0" aria-hidden="true" />
                )}
                <span className="font-label text-label-sm">
                  {offlineReady
                    ? `Offline pronto (${offlineStatus.cachedCount}/${offlineStatus.totalCount} arquivos)`
                    : isOnline
                      ? 'Armazenamento local ativo'
                      : 'Offline · IndexedDB local'}
                </span>
              </div>
            </nav>
          )}
        </header>

        {swUpdateAvailable && (
          <div
            role="region"
            aria-label="Atualização da versão offline disponível"
            className="bg-light-secondary-container dark:bg-dark-surface-container text-light-on-secondary-container dark:text-dark-on-surface border-b border-light-outline-variant dark:border-dark-outline-variant px-gutter-md md:px-gutter-lg py-gutter-sm no-print"
          >
            <div className="max-w-[1392px] mx-auto flex flex-wrap items-center justify-between gap-gutter-sm">
              <div className="flex items-start gap-gutter-sm min-w-0 flex-1">
                <RefreshCw
                  className="w-[18px] h-[18px] shrink-0 mt-0.5 text-light-primary dark:text-dark-primary"
                  aria-hidden="true"
                />
                <div className="flex flex-col gap-0.5 min-w-0">
                  <span className="font-label text-label-lg">
                    Nova versão offline disponível
                  </span>
                  <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {hasUnsavedDrafts
                      ? 'Há alterações não salvas no editor. Salve o rascunho antes de aplicar a atualização.'
                      : 'A atualização está pronta e aguarda sua confirmação para recarregar com segurança.'}
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-gutter-xs shrink-0">
                <button
                  type="button"
                  disabled={hasUnsavedDrafts}
                  onClick={applySwUpdate}
                  className="min-h-[40px] px-gutter-md rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:bg-light-primary-container dark:hover:bg-dark-primary-container font-label text-label-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Atualizar e recarregar
                </button>
                <button
                  type="button"
                  onClick={dismissSwUpdate}
                  className="min-h-[40px] px-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high font-label text-label-sm transition-colors"
                >
                  Depois
                </button>
              </div>
            </div>
          </div>
        )}

        {/* MAIN CONTENT */}
        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 min-w-0 px-gutter-md md:px-gutter-lg py-gutter-md md:py-gutter-lg focus:outline-none"
        >
          <div className="max-w-[1360px] mx-auto w-full min-w-0 flex flex-col gap-gutter-md">
            {breadcrumbs.length > 1 && (
              <nav
                aria-label="Caminho de navegação"
                className="flex flex-wrap items-center gap-1 font-label text-label-sm text-light-on-surface-variant dark:text-[#929292] no-print"
              >
                {breadcrumbs.map((crumb, idx) => (
                  <React.Fragment key={`${crumb.label}-${idx}`}>
                    {idx > 0 && (
                      <ChevronRight
                        className="w-[14px] h-[14px] shrink-0"
                        aria-hidden="true"
                      />
                    )}
                    {crumb.to && idx < breadcrumbs.length - 1 ? (
                      <Link
                        to={crumb.to}
                        className="hover:text-light-primary dark:hover:text-dark-primary hover:underline"
                      >
                        {crumb.label}
                      </Link>
                    ) : (
                      <span className="text-light-on-surface dark:text-dark-on-surface font-medium truncate max-w-[260px]">
                        {crumb.label}
                      </span>
                    )}
                  </React.Fragment>
                ))}
              </nav>
            )}
            {children}
          </div>
        </main>

        {/* MOBILE STICKY FOOTER CTA on Library view */}
        {isBiblioteca && (
          <footer className="md:hidden sticky bottom-0 z-20 bg-light-surface-container-lowest dark:bg-dark-surface-dim border-t border-light-outline-variant dark:border-dark-outline-variant p-gutter-sm no-print">
            <Link
              to="/modelos"
              className="w-full min-h-[44px] rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:bg-light-primary-container dark:hover:bg-dark-primary-container flex items-center justify-center gap-gutter-sm font-label text-label-lg transition-colors"
            >
              <Plus className="w-[18px] h-[18px]" aria-hidden="true" />
              <span>Novo procedimento</span>
            </Link>
          </footer>
        )}
      </div>

      {/* GLOBAL TOAST */}
      {toast && (
        <div
          role={toast.variant === 'error' ? 'alert' : 'status'}
          aria-live="polite"
          className={`fixed bottom-gutter-lg right-gutter-md md:right-gutter-lg z-50 max-w-sm p-gutter-md rounded-lg border flex items-center gap-gutter-sm no-print ${
            toast.variant === 'error'
              ? 'border-light-error dark:border-dark-error bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container'
              : toast.variant === 'warning'
                ? 'border-light-warning dark:border-dark-warning bg-light-warning-container dark:bg-dark-warning-container text-light-on-warning-container dark:text-dark-on-warning-container'
                : 'border-light-success dark:border-dark-success bg-light-success-container dark:bg-dark-success-container text-light-on-success-container dark:text-dark-on-success-container'
          }`}
        >
          {toast.variant === 'error' ? (
            <AlertCircle className="w-[20px] h-[20px] shrink-0" aria-hidden="true" />
          ) : toast.variant === 'warning' ? (
            <AlertTriangle className="w-[20px] h-[20px] shrink-0" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="w-[20px] h-[20px] shrink-0" aria-hidden="true" />
          )}
          <span className="font-body text-body-md flex-1">{toast.text}</span>
          <button
            type="button"
            onClick={dismissToast}
            aria-label="Fechar notificação"
            className="min-w-[44px] min-h-[44px] rounded flex items-center justify-center shrink-0 hover:bg-black/10 dark:hover:bg-white/10 transition-colors"
          >
            <X className="w-[16px] h-[16px]" aria-hidden="true" />
          </button>
        </div>
      )}

      <ConfirmDialog
        isOpen={navBlocker.state === 'blocked'}
        variant="danger"
        title="Sair sem salvar alterações?"
        description="Há alterações não salvas no editor atual. Se você mudar de tela agora, o rascunho pendente será descartado."
        confirmLabel="Descartar e sair"
        cancelLabel="Continuar editando"
        onConfirm={() => {
          setHasUnsavedDrafts(false);
          navBlocker.proceed?.();
        }}
        onCancel={() => {
          navBlocker.reset?.();
        }}
      />
    </div>
  );
}
