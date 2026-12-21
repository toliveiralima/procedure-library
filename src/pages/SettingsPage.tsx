import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Monitor,
  Moon,
  RefreshCw,
  RotateCcw,
  Sun,
  X,
} from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ConfirmDialog } from '../components/ConfirmDialog.tsx';
import { useLibrary } from '../context/LibraryContext.tsx';
import { DEFAULT_PREFERENCES, SEED_TEMPLATES } from '../data/seedData.ts';
import type {
  AppLanguage,
  ExportFormat,
  LibraryBackupPayload,
  ThemeMode,
} from '../types/procedure.ts';
import { triggerDownload } from '../utils/download.ts';
import {
  analyzeBackupAgainstLocal,
  createBackupPayload,
  MAX_IMPORT_BYTES,
  parseAndValidateBackup,
  validateBackupForExport,
} from '../utils/importBackup.ts';
import { formatPtBrDateTime } from '../utils/procedureLogic.ts';

const LAST_BACKUP_STORAGE_KEY = 'procedure_library_last_backup';

export function SettingsPage() {
  const {
    documents,
    templates,
    preferences,
    loading,
    offlineStatus,
    reverifyPrecache,
    canInstallPwa,
    isStandalone,
    isIOS,
    installPwa,
    themeMode,
    setThemeMode,
    updatePreferences,
    restoreFromBackup,
    mergeBackup,
    resetDemo,
    showToast,
  } = useLibrary();

  const [defaultAuthor, setDefaultAuthor] = useState(preferences.defaultAuthor);
  const [language, setLanguage] = useState<AppLanguage>(preferences.language);
  const [defaultExportFormat, setDefaultExportFormat] = useState<ExportFormat>(
    preferences.defaultExportFormat
  );

  const [feedback, setFeedback] = useState<{
    text: string;
    variant: 'success' | 'error';
  } | null>(null);
  const [pendingBackup, setPendingBackup] =
    useState<LibraryBackupPayload | null>(null);
  const [restoreMode, setRestoreMode] = useState<'merge' | 'replace'>('merge');
  const [duplicateConflicts, setDuplicateConflicts] = useState(false);
  const [lastBackupAt, setLastBackupAt] = useState<string | null>(() => {
    try {
      return localStorage.getItem(LAST_BACKUP_STORAGE_KEY);
    } catch {
      return null;
    }
  });
  const [checkingCache, setCheckingCache] = useState(false);
  const [restoreModalOpen, setRestoreModalOpen] = useState(false);
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [authorError, setAuthorError] = useState<string | null>(null);
  const backupFileInputRef = useRef<HTMLInputElement | null>(null);
  const readRequestIdRef = useRef(0);
  const hasSyncedInitialPrefsRef = useRef(false);

  const backupSummary = useMemo(() => {
    if (!pendingBackup) return null;
    return analyzeBackupAgainstLocal(pendingBackup, documents, templates);
  }, [pendingBackup, documents, templates]);

  useEffect(() => {
    if (!loading && !hasSyncedInitialPrefsRef.current) {
      hasSyncedInitialPrefsRef.current = true;
      setDefaultAuthor(preferences.defaultAuthor);
      setLanguage(preferences.language);
      setDefaultExportFormat(preferences.defaultExportFormat);
    }
  }, [loading, preferences]);

  const totalRevisions = documents.reduce(
    (sum, d) => sum + d.history.length,
    0
  );

  const realDocsCount = useMemo(
    () => documents.filter((d) => !d.isDemoData).length,
    [documents]
  );

  const backupAgeDays = useMemo(() => {
    if (!lastBackupAt) return null;
    const ms = Date.parse(lastBackupAt);
    if (!Number.isFinite(ms)) return null;
    return Math.floor((Date.now() - ms) / (1000 * 60 * 60 * 24));
  }, [lastBackupAt]);

  const backupNeedsReminder =
    realDocsCount > 0 && (backupAgeDays === null || backupAgeDays >= 30);

  const themeOptions: Array<{
    value: ThemeMode;
    label: string;
    desc: string;
    icon: typeof Sun;
  }> = [
    { value: 'light', label: 'Claro', desc: 'Papel claro', icon: Sun },
    { value: 'dark', label: 'Escuro', desc: 'Preto neutro', icon: Moon },
    { value: 'system', label: 'Sistema', desc: 'Automático', icon: Monitor },
  ];

  const handleSavePrefs = async () => {
    if (!defaultAuthor.trim()) {
      setAuthorError('Informe o responsável padrão declarado.');
      setFeedback({
        text: 'Corrija os campos destacados antes de salvar as preferências.',
        variant: 'error',
      });
      document.getElementById('pref-default-author')?.focus();
      return;
    }
    setAuthorError(null);
    try {
      await updatePreferences({
        ...preferences,
        theme: themeMode,
        defaultAuthor: defaultAuthor.trim(),
        language,
        defaultExportFormat,
      });
      setFeedback({
        text: 'Preferências locais salvas neste navegador (IndexedDB).',
        variant: 'success',
      });
      showToast('Preferências locais salvas.');
    } catch (err) {
      setFeedback({
        text:
          err instanceof Error
            ? err.message
            : 'Falha ao salvar preferências locais.',
        variant: 'error',
      });
    }
  };

  const handleGenerateBackup = () => {
    try {
      const payload = createBackupPayload({
        documents,
        templates,
        preferences: {
          ...preferences,
          theme: themeMode,
          defaultAuthor: defaultAuthor.trim() || preferences.defaultAuthor,
          language,
          defaultExportFormat,
        },
      });
      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      const filename = `procedure-library-backup-v${payload.schemaVersion}-${stamp}.json`;
      const checked = validateBackupForExport(payload);
      if (!checked.ok) {
        setFeedback({
          text: `Backup bloqueado antes do download porque falhou na validação de restauração: ${checked.error}`,
          variant: 'error',
        });
        return;
      }
      const file = new Blob([checked.json], {
        type: 'application/json;charset=utf-8',
      });
      triggerDownload(file, filename);
      const nowIso = new Date().toISOString();
      setLastBackupAt(nowIso);
      try {
        localStorage.setItem(LAST_BACKUP_STORAGE_KEY, nowIso);
      } catch {
        // ignore storage errors
      }
      setFeedback({
        text: `Backup validado. Download iniciado (${checked.payload.counts.documents} procedimentos, ${checked.payload.counts.templates} modelos, ${checked.payload.counts.revisions} revisões): ${filename}. Confirme o arquivo salvo no dispositivo.`,
        variant: 'success',
      });
    } catch (err) {
      setFeedback({
        text:
          err instanceof Error
            ? err.message
            : 'Não foi possível gerar o arquivo de backup.',
        variant: 'error',
      });
    }
  };

  const handleSelectBackupFile = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reqId = ++readRequestIdRef.current;
    if (file.size > MAX_IMPORT_BYTES) {
      setPendingBackup(null);
      setFeedback({
        text: 'O arquivo de backup excede o limite máximo de 5 MB para restauração local.',
        variant: 'error',
      });
      if (backupFileInputRef.current) backupFileInputRef.current.value = '';
      return;
    }
    try {
      const raw = await file.text();
      if (reqId !== readRequestIdRef.current) return;
      const res = parseAndValidateBackup(raw);
      if (!res.ok || !res.payload) {
        setPendingBackup(null);
        setFeedback({
          text: res.error ?? 'Backup JSON inválido.',
          variant: 'error',
        });
        if (backupFileInputRef.current) backupFileInputRef.current.value = '';
        return;
      }
      setPendingBackup(res.payload);
      setFeedback({
        text: `Backup validado: ${res.payload.counts.documents} procedimentos, ${res.payload.counts.templates} modelos e ${res.payload.counts.revisions} revisões prontos para restauração.`,
        variant: 'success',
      });
    } catch {
      if (reqId !== readRequestIdRef.current) return;
      setPendingBackup(null);
      setFeedback({
        text: 'Erro ao ler o arquivo de backup selecionado.',
        variant: 'error',
      });
      if (backupFileInputRef.current) backupFileInputRef.current.value = '';
    }
  };

  const handleApplyRestoreOrMerge = async () => {
    if (!pendingBackup) {
      setFeedback({
        text: 'Selecione primeiro um arquivo de backup JSON válido antes de restaurar.',
        variant: 'error',
      });
      return;
    }
    if (restoreMode === 'replace') {
      setRestoreModalOpen(true);
      return;
    }
    try {
      const result = await mergeBackup(pendingBackup, duplicateConflicts, {
        theme: themeMode,
        defaultAuthor: defaultAuthor.trim() || preferences.defaultAuthor,
        language,
        defaultExportFormat,
      });
      setPendingBackup(null);
      if (backupFileInputRef.current) backupFileInputRef.current.value = '';
      setFeedback({
        text: `Mesclagem atômica concluída: ${result.addedDocs} novo(s), ${result.copiedConflicts} cópia(s) isolada(s) e ${result.addedTemplates} novo(s) modelo(s). Seus registros locais foram preservados.`,
        variant: 'success',
      });
      showToast('Backup mesclado sem apagar rascunhos locais.');
    } catch (err) {
      setFeedback({
        text:
          err instanceof Error
            ? err.message
            : 'Falha ao mesclar o backup no armazenamento local.',
        variant: 'error',
      });
    }
  };

  const handleConfirmRestore = async () => {
    if (!pendingBackup) return;
    try {
      await restoreFromBackup(pendingBackup);
      setDefaultAuthor(pendingBackup.preferences.defaultAuthor);
      setLanguage(pendingBackup.preferences.language);
      setDefaultExportFormat(pendingBackup.preferences.defaultExportFormat);
      setAuthorError(null);
      setRestoreModalOpen(false);
      setPendingBackup(null);
      if (backupFileInputRef.current) backupFileInputRef.current.value = '';
      setFeedback({
        text: 'Biblioteca restaurada com sucesso a partir do backup JSON validado.',
        variant: 'success',
      });
      showToast('Biblioteca restaurada localmente.');
    } catch (err) {
      setRestoreModalOpen(false);
      setFeedback({
        text:
          err instanceof Error
            ? err.message
            : 'Falha ao gravar o backup restaurado no armazenamento local.',
        variant: 'error',
      });
    }
  };

  const handleCheckCache = async () => {
    setCheckingCache(true);
    try {
      await reverifyPrecache();
      showToast('Verificação do cache offline solicitada.');
    } finally {
      setCheckingCache(false);
    }
  };

  const handleConfirmResetDemo = async () => {
    try {
      await resetDemo();
      setDefaultAuthor(DEFAULT_PREFERENCES.defaultAuthor);
      setLanguage(DEFAULT_PREFERENCES.language);
      setDefaultExportFormat(DEFAULT_PREFERENCES.defaultExportFormat);
      setAuthorError(null);
      setPendingBackup(null);
      if (backupFileInputRef.current) backupFileInputRef.current.value = '';
      setResetModalOpen(false);
      setFeedback({
        text: 'Dados de demonstração restaurados para o estado inicial.',
        variant: 'success',
      });
      showToast('Dados demo restaurados.');
    } catch (err) {
      setResetModalOpen(false);
      setFeedback({
        text:
          err instanceof Error
            ? err.message
            : 'Falha ao reiniciar os dados de demonstração no armazenamento local.',
        variant: 'error',
      });
    }
  };

  return (
    <div className="flex flex-col gap-gutter-lg min-w-0">
      <div>
        <h1 className="font-headline text-display-md-mobile md:text-headline-lg text-light-on-surface dark:text-dark-on-surface">
          Configurações e Backup Local
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant mt-gutter-xs">
          Tema, preferências de interface, idioma e cópia de segurança da
          biblioteca local. Nenhum serviço externo ou conta paga é utilizado.
        </p>
      </div>

      {feedback && (
        <div
          role={feedback.variant === 'error' ? 'alert' : 'status'}
          aria-live="polite"
          className={`flex items-center justify-between gap-gutter-md p-gutter-md rounded-lg border ${
            feedback.variant === 'error'
              ? 'border-light-error dark:border-dark-error bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container'
              : 'border-light-success dark:border-dark-success bg-light-success-container dark:bg-dark-success-container text-light-on-success-container dark:text-dark-on-success-container'
          }`}
        >
          <div className="flex items-center gap-gutter-sm min-w-0">
            {feedback.variant === 'error' ? (
              <AlertTriangle className="w-[20px] h-[20px] shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="w-[20px] h-[20px] shrink-0" aria-hidden="true" />
            )}
            <span className="font-body text-body-md">{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Fechar aviso"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded hover:bg-black/5 dark:hover:bg-white/10 shrink-0 transition-colors"
          >
            <X className="w-[18px] h-[18px]" aria-hidden="true" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start min-w-0">
        {/* Local Preferences */}
        <section className="lg:col-span-6 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-md md:p-gutter-lg flex flex-col gap-gutter-md min-w-0">
          <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
            Preferências locais
          </h2>

          {/* Theme Selector: Claro / Escuro / Sistema */}
          <fieldset className="flex flex-col gap-gutter-xs">
            <legend className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface mb-gutter-xs">
              Tema da interface
            </legend>
            <div
              role="radiogroup"
              aria-label="Selecionar tema da interface"
              className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm"
            >
              {themeOptions.map((opt, idx) => {
                const Icon = opt.icon;
                const active = themeMode === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    id={`theme-opt-${opt.value}`}
                    tabIndex={active ? 0 : -1}
                    aria-checked={active}
                    onClick={() => setThemeMode(opt.value)}
                    onKeyDown={(e) => {
                      let nextIndex = -1;
                      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
                        nextIndex = (idx + 1) % themeOptions.length;
                      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
                        nextIndex = (idx - 1 + themeOptions.length) % themeOptions.length;
                      } else if (e.key === 'Home') {
                        nextIndex = 0;
                      } else if (e.key === 'End') {
                        nextIndex = themeOptions.length - 1;
                      }
                      if (nextIndex >= 0) {
                        e.preventDefault();
                        const nextOpt = themeOptions[nextIndex];
                        setThemeMode(nextOpt.value);
                        document.getElementById(`theme-opt-${nextOpt.value}`)?.focus();
                      }
                    }}
                    className={`min-h-[44px] px-gutter-sm py-gutter-sm rounded border flex flex-col items-center justify-center gap-0.5 text-center transition-colors ${
                      active
                        ? 'border-light-primary dark:border-dark-primary bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                        : 'border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high'
                    }`}
                  >
                    <span className="inline-flex items-center gap-gutter-xs font-label text-label-lg">
                      <Icon className="w-[16px] h-[16px] shrink-0" aria-hidden="true" />
                      <span>{opt.label}</span>
                    </span>
                    <span
                      className={`font-label text-label-sm ${
                        active
                          ? 'text-light-on-primary/90 dark:text-dark-on-primary/90'
                          : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                      }`}
                    >
                      {opt.desc}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant mt-gutter-xs">
              Alternar o tema preserva seus dados locais. A opção Sistema
              acompanha <span className="font-mono text-mono-md">prefers-color-scheme</span>{' '}
              e a leitura/exportação de documentos mantém sempre papel claro.
            </p>
          </fieldset>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
              Responsável padrão declarado (histórico de revisões)
            </span>
            <input
              id="pref-default-author"
              type="text"
              value={defaultAuthor}
              aria-invalid={Boolean(authorError)}
              aria-describedby={authorError ? 'pref-default-author-err' : undefined}
              onChange={(e) => {
                setDefaultAuthor(e.target.value);
                if (authorError && e.target.value.trim()) setAuthorError(null);
              }}
              className={`min-h-[44px] px-gutter-md rounded border bg-light-surface-container-lowest dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-body text-body-md ${
                authorError
                  ? 'border-light-error dark:border-dark-error'
                  : 'border-light-outline-variant dark:border-dark-outline-variant'
              }`}
            />
            {authorError && (
              <span
                id="pref-default-author-err"
                role="alert"
                className="font-label text-label-sm text-light-error dark:text-dark-error"
              >
                {authorError}
              </span>
            )}
          </label>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
              Idioma da interface
            </span>
            <select
              value={language === 'en' ? 'pt-BR' : language}
              onChange={(e) => setLanguage(e.target.value as AppLanguage)}
              className="min-h-[44px] px-gutter-md rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-body text-body-md"
            >
              <option value="pt-BR">Português (PT-BR) — Ativo</option>
              <option value="en" disabled>
                English (EN) — Ainda não disponível
              </option>
            </select>
            {preferences.language === 'en' && (
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Preferência legada EN detectada; exibindo interface em Português (PT-BR).
              </span>
            )}
          </label>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
              Formato padrão de exportação
            </span>
            <select
              value={defaultExportFormat}
              onChange={(e) =>
                setDefaultExportFormat(e.target.value as ExportFormat)
              }
              className="min-h-[44px] px-gutter-md rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-body text-body-md"
            >
              <option value="docx">DOCX (Documento editável)</option>
              <option value="pdf">PDF (Leitura e impressão)</option>
              <option value="md">Markdown (.md estruturado)</option>
            </select>
          </label>

          <button
            type="button"
            onClick={() => void handleSavePrefs()}
            className="self-start min-h-[44px] px-gutter-lg rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg hover:bg-light-primary-container dark:hover:bg-dark-primary-container hover:text-light-on-primary-container dark:hover:text-dark-on-primary-container transition-colors"
          >
            Salvar preferências locais
          </button>
        </section>

        {/* Backup & Restore */}
        <section className="lg:col-span-6 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-md md:p-gutter-lg flex flex-col gap-gutter-md min-w-0">
          <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
            Backup e restauração da biblioteca
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Gere uma cópia completa dos documentos, modelos e revisões locais (
            <span className="tabular-nums">{documents.length}</span>{' '}
            procedimentos,{' '}
            <span className="tabular-nums">{templates.length}</span> modelos,{' '}
            <span className="tabular-nums">{totalRevisions}</span> revisões).
          </p>

          <button
            type="button"
            onClick={handleGenerateBackup}
            className="min-h-[44px] px-gutter-lg rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high inline-flex items-center justify-center gap-gutter-sm font-label text-label-lg transition-colors"
          >
            <Archive className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
            <span>Gerar snapshot de backup JSON</span>
          </button>

          <p className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
            {lastBackupAt
              ? `Último backup validado (download iniciado) neste navegador: ${formatPtBrDateTime(lastBackupAt)}`
              : 'Nenhum backup exportado neste navegador ainda.'}
          </p>
          {backupNeedsReminder && (
            <p
              role="note"
              className="p-gutter-sm rounded border border-light-warning/40 dark:border-dark-warning/45 bg-light-warning-container dark:bg-dark-warning-container text-light-on-warning-container dark:text-dark-on-warning-container font-label text-label-sm"
            >
              {backupAgeDays === null
                ? `Você possui ${realDocsCount} procedimento(s) local(is) criado(s)/importado(s) sem backup registrado. Recomenda-se exportar um JSON e guardá-lo em local seguro.`
                : `O último backup registrado tem ${backupAgeDays} dias. Recomenda-se exportar uma nova cópia JSON para proteger seus procedimentos locais.`}
            </p>
          )}

          <div className="border-t border-light-outline-variant dark:border-dark-outline-variant pt-gutter-md flex flex-col gap-gutter-sm">
            <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              Importar ou restaurar backup JSON
            </h3>

            <fieldset className="flex flex-col gap-gutter-xs">
              <legend className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mb-1">
                Modo de importação
              </legend>
              <label className="inline-flex items-start gap-gutter-xs font-body text-body-md text-light-on-surface dark:text-dark-on-surface cursor-pointer">
                <input
                  type="radio"
                  name="restore-mode"
                  checked={restoreMode === 'merge'}
                  onChange={() => setRestoreMode('merge')}
                  className="mt-1 w-4 h-4 accent-light-primary dark:accent-dark-primary"
                />
                <span>
                  Mesclar sem apagar rascunhos locais{' '}
                  <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    (recomendado)
                  </span>
                </span>
              </label>
              <label className="inline-flex items-start gap-gutter-xs font-body text-body-md text-light-error dark:text-dark-error cursor-pointer">
                <input
                  type="radio"
                  name="restore-mode"
                  checked={restoreMode === 'replace'}
                  onChange={() => setRestoreMode('replace')}
                  className="mt-1 w-4 h-4 accent-light-error dark:accent-dark-error"
                />
                <span>Substituir biblioteca inteira (ação destrutiva)</span>
              </label>
            </fieldset>

            {restoreMode === 'merge' && (
              <label className="inline-flex items-start gap-gutter-xs pl-6 font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant cursor-pointer">
                <input
                  type="checkbox"
                  checked={duplicateConflicts}
                  onChange={(e) => setDuplicateConflicts(e.target.checked)}
                  className="mt-1 w-4 h-4 accent-light-primary dark:accent-dark-primary"
                />
                <span>Importar conflitos como cópias isoladas</span>
              </label>
            )}

            <label
              htmlFor="backup-file-input"
              className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface"
            >
              Arquivo de backup JSON
            </label>
            <input
              id="backup-file-input"
              ref={backupFileInputRef}
              type="file"
              accept=".json"
              onChange={(e) => void handleSelectBackupFile(e)}
              className="w-full min-h-[44px] text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant file:mr-gutter-sm file:py-gutter-xs file:px-gutter-md file:rounded file:border file:border-light-outline-variant dark:file:border-dark-outline-variant file:bg-light-surface-container-low dark:file:bg-dark-surface-container file:text-light-on-surface dark:file:text-dark-on-surface file:font-label file:cursor-pointer"
            />

            {backupSummary && (
              <div
                role="status"
                aria-live="polite"
                className="p-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
              >
                <span className="font-label text-label-sm block mb-0.5">
                  Comparação com o acervo local
                </span>
                <span className="tabular-nums">
                  {backupSummary.newDocs} novo(s) · {backupSummary.identicalDocs}{' '}
                  idêntico(s) · {backupSummary.divergentDocs} divergente(s) ·{' '}
                  {backupSummary.localOnlyDocs} somente locais ·{' '}
                  {backupSummary.newTemplates} novo(s) modelo(s)
                </span>
              </div>
            )}

            <div className="flex flex-wrap gap-gutter-sm">
              <button
                type="button"
                onClick={() => void handleApplyRestoreOrMerge()}
                className={`min-h-[44px] px-gutter-lg rounded inline-flex items-center gap-gutter-sm font-label text-label-lg transition-colors ${
                  restoreMode === 'replace'
                    ? 'bg-light-error dark:bg-dark-error text-light-on-error dark:text-dark-on-error hover:opacity-90'
                    : 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:bg-light-primary-container dark:hover:bg-dark-primary-container hover:text-light-on-primary-container dark:hover:text-dark-on-primary-container'
                }`}
              >
                <RotateCcw className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                <span>
                  {restoreMode === 'merge'
                    ? 'Mesclar backup selecionado'
                    : 'Restaurar biblioteca...'}
                </span>
              </button>
              <button
                type="button"
                onClick={handleGenerateBackup}
                className="min-h-[44px] px-gutter-md rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high font-label text-label-sm transition-colors"
              >
                Gerar backup antes de restaurar
              </button>
              <button
                type="button"
                onClick={() => setResetModalOpen(true)}
                className="min-h-[44px] px-gutter-md rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high font-label text-label-sm transition-colors"
              >
                Reiniciar dados demo
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* PWA & Installation Status */}
      <section className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-md md:p-gutter-lg flex flex-col gap-gutter-md min-w-0">
        <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
          Instalação e Compatibilidade PWA
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md text-body-md">
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Modo de execução atual
            </span>
            <span className="font-medium text-light-on-surface dark:text-dark-on-surface">
              {isStandalone
                ? 'Janela autônoma instalada (PWA standalone)'
                : 'Navegador web (guia convencional)'}
            </span>
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Manifesto: <span className="font-mono">manifest.webmanifest</span> (standalone, start_url='/')
            </span>
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Cache offline (Service Worker)
            </span>
            <span className="font-medium text-light-on-surface dark:text-dark-on-surface">
              {!offlineStatus.isProduction
                ? 'Inativo no modo desenvolvimento'
                : offlineStatus.offlineReady
                  ? 'Pronto para uso offline'
                  : offlineStatus.controlling
                    ? 'Cache parcial ou em verificação'
                    : 'Aguardando controle do Service Worker'}
            </span>
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              Recursos em cache: {offlineStatus.cachedCount}/
              {offlineStatus.totalCount}
              {offlineStatus.cacheVersion
                ? ` · ${offlineStatus.cacheVersion}`
                : ''}
            </span>
            {offlineStatus.isProduction && (
              <button
                type="button"
                disabled={checkingCache}
                onClick={() => void handleCheckCache()}
                className="self-start mt-1 min-h-[40px] px-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high inline-flex items-center gap-gutter-xs font-label text-label-sm disabled:opacity-50 transition-colors"
              >
                <RefreshCw className="w-[14px] h-[14px]" aria-hidden="true" />
                <span>
                  {checkingCache
                    ? 'Verificando...'
                    : 'Verificar cache offline'}
                </span>
              </button>
            )}
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Status do acervo de ícones
            </span>
            <span className="font-medium text-light-warning dark:text-dark-warning">
              Pendente de ícones oficiais (mantido icons: [] para não inventar marca)
            </span>
            <p className="text-light-on-surface-variant dark:text-dark-on-surface-variant text-body-md">
              Navegadores Chromium exigem ícones PNG (192px e 512px) no manifesto para exibir o botão nativo de instalação automática na barra de endereços.
            </p>
          </div>
        </div>

        {canInstallPwa ? (
          <button
            type="button"
            onClick={async () => {
              const installed = await installPwa();
              if (installed) {
                showToast('Aplicativo instalado com sucesso.');
              }
            }}
            className="self-start min-h-[44px] px-gutter-lg rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-lg transition-colors hover:bg-light-primary-container dark:hover:bg-dark-primary-container"
          >
            Instalar Procedure Library no dispositivo
          </button>
        ) : isIOS ? (
          <div className="p-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container text-body-md text-light-on-surface dark:text-dark-on-surface">
            <strong>Instalação no iOS Safari:</strong> toque no botão <em>Compartilhar</em> da barra do Safari e selecione <em>Adicionar à Tela de Início</em>.
          </div>
        ) : !isStandalone ? (
          <div className="p-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container text-body-md text-light-on-surface dark:text-dark-on-surface">
            <strong>Instalação manual no navegador:</strong> use o menu do navegador (⋮ ou Ícone de aplicativo na barra de URL) &gt; <em>Instalar Procedure Library</em> ou <em>Criar atalho...</em>
          </div>
        ) : null}
      </section>

      <section aria-labelledby="help-shortcuts" className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-md md:p-gutter-lg flex flex-col gap-gutter-md">
        <div>
          <h2 id="help-shortcuts" className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface font-semibold">
            Ajuda, atalhos e privacidade local
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
            Todos os dados permanecem armazenados localmente no seu navegador (IndexedDB). Não há telemetria, anúncios, contas pagas ou envio automático para servidores externos.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md text-body-md">
          <div className="flex flex-col gap-gutter-xs">
            <h3 className="font-label text-label-sm font-semibold text-light-on-surface dark:text-dark-on-surface">
              Atalhos de teclado
            </h3>
            <ul className="flex flex-col gap-1 text-light-on-surface-variant dark:text-dark-on-surface-variant">
              <li><kbd className="font-mono text-label-sm px-1.5 py-0.5 rounded border border-light-outline-variant dark:border-dark-outline-variant">Ctrl/Cmd + K</kbd> ou <kbd className="font-mono text-label-sm px-1.5 py-0.5 rounded border border-light-outline-variant dark:border-dark-outline-variant">/</kbd> — Focar busca global</li>
              <li><kbd className="font-mono text-label-sm px-1.5 py-0.5 rounded border border-light-outline-variant dark:border-dark-outline-variant">Ctrl/Cmd + S</kbd> — Salvar rascunho no editor</li>
              <li><kbd className="font-mono text-label-sm px-1.5 py-0.5 rounded border border-light-outline-variant dark:border-dark-outline-variant">Alt + ↑ / ↓</kbd> — Reordenar etapa no editor</li>
              <li><kbd className="font-mono text-label-sm px-1.5 py-0.5 rounded border border-light-outline-variant dark:border-dark-outline-variant">Escape</kbd> — Fechar modais e menus</li>
            </ul>
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <h3 className="font-label text-label-sm font-semibold text-light-on-surface dark:text-dark-on-surface">
              Persistência, cache, desinstalação e troca de dispositivo
            </h3>
            <ul className="flex flex-col gap-1.5 text-light-on-surface-variant dark:text-dark-on-surface-variant">
              <li>
                <strong>Cache vs. dados do site:</strong> limpar apenas o <em>cache</em> de arquivos estáticos não apaga seus documentos. Já excluir <strong>dados do site</strong> / armazenamento local remove definitivamente procedimentos e preferências não exportados.
              </li>
              <li>
                <strong>Desinstalar o PWA:</strong> remover o atalho instalado normalmente não apaga o IndexedDB em navegadores desktop, mas pode incluir dados do site em alguns navegadores móveis. Faça backup JSON antes.
              </li>
              <li>
                <strong>Trocar de navegador ou dispositivo:</strong> como não há servidor nem nuvem, cada navegador mantém seu próprio banco local. Exporte um backup JSON aqui e importe (modo <em>Mesclar</em> ou <em>Substituir</em>) no outro ambiente.
              </li>
            </ul>
          </div>
        </div>
      </section>

      <section aria-labelledby="about-app" className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-md md:p-gutter-lg flex flex-wrap gap-gutter-md items-center justify-between">
        <div className="min-w-0">
          <h2 id="about-app" className="font-headline text-title-lg font-semibold">Sobre a Procedure Library</h2>
          <p className="text-body-md mt-2">Desenvolvido por <strong>Thiago Oliveira Lima</strong></p>
          <p className="text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
            Versão <span className="font-mono">0.1.0-beta.1</span> · Biblioteca local-first de procedimentos técnicos e modelos de manutenção. Licença de software pendente de definição pelo proprietário.
          </p>
        </div>
        <a href="https://toliveiralima.pages.dev/" target="_blank" rel="noopener noreferrer" aria-label="Portfólio de Thiago Oliveira Lima (abre em nova aba)" className="inline-flex min-h-[44px] max-w-full items-center rounded">
          <svg xmlns="http://www.w3.org/2000/svg" width="224" height="35" className="max-w-full h-auto" aria-label="toliveiralima.dev" viewBox="0 0 568 89" role="img"><title>toliveiralima.dev</title>
            <path className="fill-[#111827] dark:fill-[#FFFFFF]" fillRule="evenodd" d="M161.5,31.0L162.0,30.5L170.0,30.5L170.5,31.0L170.5,83.0L170.0,83.5L162.0,83.5L161.5,83.0L161.5,31.0L161.5,31.0ZM326.5,31.0L327.0,30.5L336.0,30.5L336.5,31.0L336.5,83.0L336.0,83.5L327.0,83.5L326.5,83.0L326.5,31.0L326.5,31.0ZM179.5,32.0L180.0,31.5L182.0,31.5L183.0,32.5L184.0,32.5L186.5,35.0L186.5,39.0L184.0,41.5L178.0,41.5L175.5,39.0L175.5,35.0L178.0,32.5L179.0,32.5L179.5,32.0L179.5,32.0ZM260.5,32.0L261.0,31.5L263.0,31.5L264.0,32.5L265.0,32.5L266.5,34.0L266.5,35.0L267.5,36.0L267.5,38.0L266.5,39.0L266.5,40.0L265.0,41.5L259.0,41.5L256.5,39.0L256.5,34.0L258.0,32.5L260.0,32.5L260.5,32.0L260.5,32.0ZM344.5,32.0L345.0,31.5L348.0,31.5L349.0,32.5L350.0,32.5L351.5,34.0L351.5,35.0L352.5,36.0L352.5,38.0L351.5,39.0L351.5,40.0L351.0,40.5L350.0,40.5L349.0,41.5L344.0,41.5L341.5,39.0L341.5,34.0L343.0,32.5L344.0,32.5L344.5,32.0L344.5,32.0ZM106.5,38.0L107.0,37.5L116.0,37.5L116.5,38.0L116.5,46.0L117.0,46.5L122.0,46.5L122.5,47.0L122.5,53.0L122.0,53.5L117.0,53.5L116.5,54.0L116.5,75.0L118.0,76.5L123.0,76.5L123.5,77.0L123.5,83.0L122.0,84.5L114.0,84.5L113.0,83.5L111.0,83.5L107.5,80.0L107.5,78.0L106.5,77.0L106.5,54.0L106.0,53.5L102.0,53.5L101.5,53.0L101.5,47.0L102.0,46.5L106.0,46.5L106.5,46.0L106.5,38.0L106.5,38.0ZM135.5,46.0L136.0,45.5L145.0,45.5L146.0,46.5L148.0,46.5L149.0,47.5L150.0,47.5L155.5,53.0L155.5,54.0L156.5,55.0L156.5,56.0L157.5,57.0L157.5,62.0L158.5,63.0L158.5,67.0L157.5,68.0L157.5,73.0L156.5,74.0L156.5,75.0L155.5,76.0L155.5,77.0L150.0,82.5L149.0,82.5L148.0,83.5L146.0,83.5L145.0,84.5L136.0,84.5L135.0,83.5L133.0,83.5L132.0,82.5L131.0,82.5L125.5,77.0L125.5,76.0L124.5,75.0L124.5,74.0L123.5,73.0L123.5,70.0L122.5,69.0L122.5,61.0L123.5,60.0L123.5,57.0L124.5,56.0L124.5,55.0L125.5,54.0L125.5,53.0L131.0,47.5L132.0,47.5L133.0,46.5L135.0,46.5L135.5,46.0L135.5,46.0ZM233.5,46.0L234.0,45.5L242.0,45.5L243.0,46.5L245.0,46.5L246.0,47.5L247.0,47.5L251.5,52.0L251.5,53.0L252.5,54.0L252.5,55.0L253.5,56.0L253.5,59.0L254.5,60.0L254.5,68.0L254.0,68.5L231.0,68.5L230.5,69.0L230.5,70.0L231.5,71.0L231.5,72.0L235.0,75.5L236.0,75.5L237.0,76.5L242.0,76.5L243.0,75.5L245.0,75.5L248.0,72.5L249.0,72.5L253.5,77.0L253.5,78.0L250.0,81.5L249.0,81.5L248.0,82.5L247.0,82.5L246.0,83.5L244.0,83.5L243.0,84.5L234.0,84.5L233.0,83.5L231.0,83.5L230.0,82.5L229.0,82.5L227.0,80.5L226.0,80.5L224.5,79.0L224.5,78.0L222.5,76.0L222.5,75.0L221.5,74.0L221.5,72.0L220.5,71.0L220.5,60.0L221.5,59.0L221.5,56.0L222.5,55.0L222.5,54.0L224.5,52.0L224.5,51.0L226.0,49.5L227.0,49.5L229.0,47.5L230.0,47.5L231.0,46.5L233.0,46.5L233.5,46.0L233.5,46.0ZM285.5,46.0L286.0,45.5L292.0,45.5L292.5,46.0L292.5,51.0L293.0,51.5L297.0,47.5L298.0,47.5L299.0,46.5L302.0,46.5L303.0,45.5L312.0,45.5L313.0,46.5L315.0,46.5L317.0,48.5L318.0,48.5L320.5,51.0L320.5,52.0L321.5,53.0L321.5,56.0L322.5,57.0L322.5,80.0L323.5,81.0L323.5,83.0L323.0,83.5L314.0,83.5L313.5,83.0L313.5,82.0L313.0,81.5L312.0,81.5L310.0,83.5L308.0,83.5L307.0,84.5L300.0,84.5L299.0,83.5L297.0,83.5L296.0,82.5L295.0,82.5L292.5,80.0L292.5,79.0L291.5,78.0L291.5,77.0L290.5,76.0L290.5,70.0L291.5,69.0L291.5,67.0L295.0,63.5L296.0,63.5L297.0,62.5L298.0,62.5L299.0,61.5L302.0,61.5L303.0,60.5L312.0,60.5L312.5,60.0L312.5,57.0L311.5,56.0L311.5,55.0L310.0,53.5L308.0,53.5L307.0,52.5L306.0,52.5L305.0,53.5L304.0,53.5L301.5,56.0L301.5,57.0L301.0,57.5L292.0,57.5L291.5,57.0L291.5,55.0L291.0,54.5L287.0,54.5L286.0,55.5L284.0,55.5L281.5,58.0L281.5,83.0L281.0,83.5L272.0,83.5L271.5,83.0L271.5,47.0L272.0,46.5L280.0,46.5L280.5,47.0L280.5,49.0L281.0,49.5L284.0,46.5L285.0,46.5L285.5,46.0L285.5,46.0ZM371.5,46.0L372.0,45.5L380.0,45.5L381.0,46.5L382.0,46.5L383.0,47.5L384.0,47.5L384.5,48.0L384.5,49.0L386.0,50.5L389.0,47.5L390.0,47.5L391.0,46.5L393.0,46.5L394.0,45.5L401.0,45.5L402.0,46.5L404.0,46.5L407.5,50.0L407.5,51.0L408.5,52.0L408.5,53.0L409.5,54.0L409.5,83.0L409.0,83.5L400.0,83.5L399.5,83.0L399.5,56.0L397.0,53.5L392.0,53.5L391.0,54.5L390.0,54.5L388.5,56.0L388.5,57.0L387.5,58.0L387.5,83.0L387.0,83.5L378.0,83.5L377.5,83.0L377.5,56.0L375.0,53.5L370.0,53.5L369.0,54.5L368.0,54.5L366.5,56.0L366.5,57.0L365.5,58.0L365.5,83.0L365.0,83.5L357.0,83.5L356.5,83.0L356.5,47.0L357.0,46.5L365.0,46.5L365.5,47.0L365.5,49.0L366.0,49.5L368.0,47.5L369.0,47.5L370.0,46.5L371.0,46.5L371.5,46.0L371.5,46.0ZM423.5,46.0L424.0,45.5L433.0,45.5L434.0,46.5L437.0,46.5L439.0,48.5L440.0,48.5L441.5,50.0L441.5,51.0L442.5,52.0L442.5,53.0L443.5,54.0L443.5,76.0L444.5,77.0L444.5,81.0L445.5,82.0L445.5,83.0L445.0,83.5L436.0,83.5L434.0,81.5L433.0,82.5L432.0,82.5L431.0,83.5L430.0,83.5L429.0,84.5L421.0,84.5L420.0,83.5L419.0,83.5L418.0,82.5L417.0,82.5L413.5,79.0L413.5,78.0L412.5,77.0L412.5,69.0L413.5,68.0L413.5,67.0L418.0,62.5L420.0,62.5L421.0,61.5L424.0,61.5L425.0,60.5L434.0,60.5L434.5,60.0L434.5,58.0L433.5,57.0L433.5,56.0L432.5,55.0L432.5,54.0L432.0,53.5L430.0,53.5L429.0,52.5L428.0,52.5L427.0,53.5L425.0,53.5L423.5,55.0L423.5,56.0L422.0,57.5L414.0,57.5L413.5,57.0L413.5,54.0L414.5,53.0L414.5,52.0L419.0,47.5L420.0,47.5L421.0,46.5L423.0,46.5L423.5,46.0L423.5,46.0ZM176.5,47.0L177.0,46.5L185.0,46.5L185.5,47.0L185.5,83.0L185.0,83.5L177.0,83.5L176.5,83.0L176.5,47.0L176.5,47.0ZM187.5,47.0L188.0,46.5L197.0,46.5L197.5,47.0L197.5,48.0L198.5,49.0L198.5,52.0L199.5,53.0L199.5,55.0L200.5,56.0L200.5,59.0L201.5,60.0L201.5,62.0L202.5,63.0L202.5,66.0L203.5,67.0L203.5,69.0L204.0,69.5L205.5,68.0L205.5,65.0L206.5,64.0L206.5,62.0L207.5,61.0L207.5,59.0L208.5,58.0L208.5,55.0L209.5,54.0L209.5,52.0L210.5,51.0L210.5,48.0L212.0,46.5L221.0,46.5L221.5,47.0L221.5,48.0L220.5,49.0L220.5,51.0L219.5,52.0L219.5,54.0L218.5,55.0L218.5,57.0L217.5,58.0L217.5,60.0L216.5,61.0L216.5,63.0L215.5,64.0L215.5,66.0L214.5,67.0L214.5,69.0L213.5,70.0L213.5,71.0L212.5,72.0L212.5,74.0L211.5,75.0L211.5,77.0L210.5,78.0L210.5,80.0L209.5,81.0L209.5,83.0L209.0,83.5L200.0,83.5L199.5,83.0L199.5,82.0L198.5,81.0L198.5,79.0L197.5,78.0L197.5,76.0L196.5,75.0L196.5,74.0L195.5,73.0L195.5,71.0L194.5,70.0L194.5,68.0L193.5,67.0L193.5,65.0L192.5,64.0L192.5,62.0L191.5,61.0L191.5,59.0L190.5,58.0L190.5,56.0L189.5,55.0L189.5,53.0L188.5,52.0L188.5,50.0L187.5,49.0L187.5,47.0L187.5,47.0ZM256.5,47.0L257.0,46.5L266.0,46.5L266.5,47.0L266.5,83.0L266.0,83.5L257.0,83.5L256.5,83.0L256.5,47.0L256.5,47.0ZM341.5,47.0L342.0,46.5L351.0,46.5L351.5,47.0L351.5,83.0L351.0,83.5L342.0,83.5L341.5,83.0L341.5,47.0L341.5,47.0ZM138.0,53.5L133.5,58.0L133.5,60.0L132.5,61.0L132.5,69.0L133.5,70.0L133.5,72.0L134.5,73.0L134.5,74.0L136.0,75.5L137.0,75.5L138.0,76.5L143.0,76.5L146.5,73.0L146.5,72.0L147.5,71.0L147.5,69.0L148.5,68.0L148.5,62.0L147.5,61.0L147.5,59.0L146.5,58.0L146.5,57.0L143.0,53.5L138.0,53.5L138.0,53.5ZM236.0,53.5L235.0,54.5L234.0,54.5L232.5,56.0L232.5,57.0L231.5,58.0L231.5,59.0L230.5,60.0L230.5,61.0L231.0,61.5L244.0,61.5L244.5,61.0L244.5,58.0L243.5,57.0L243.5,56.0L242.0,54.5L241.0,54.5L240.0,53.5L236.0,53.5L236.0,53.5ZM306.0,66.5L305.0,67.5L303.0,67.5L301.5,69.0L301.5,70.0L300.5,71.0L300.5,74.0L303.0,76.5L308.0,76.5L309.0,75.5L310.0,75.5L312.5,73.0L312.5,67.0L312.0,66.5L306.0,66.5L306.0,66.5ZM428.0,66.5L427.0,67.5L425.0,67.5L422.5,70.0L422.5,74.0L425.0,76.5L430.0,76.5L431.0,75.5L432.0,75.5L433.5,74.0L433.5,73.0L434.5,72.0L434.5,67.0L434.0,66.5L428.0,66.5L428.0,66.5Z"/>
            <path className="fill-[#2563EB] dark:fill-[#60A5FA]" fillRule="evenodd" d="M25.5,10.0L26.0,9.5L27.0,9.5L28.5,11.0L28.5,12.0L29.5,13.0L29.5,14.0L30.5,15.0L30.5,16.0L31.5,17.0L31.5,18.0L32.5,19.0L32.5,20.0L33.5,21.0L33.5,22.0L34.5,23.0L34.5,24.0L35.5,25.0L34.0,26.5L33.0,26.5L32.0,27.5L31.5,27.0L31.5,26.0L30.5,25.0L30.5,24.0L29.5,23.0L29.5,22.0L28.5,21.0L28.5,20.0L27.5,19.0L27.5,18.0L26.5,17.0L26.5,16.0L25.5,15.0L25.5,14.0L24.5,13.0L24.5,12.0L23.5,11.0L24.0,10.5L25.0,10.5L25.5,10.0L25.5,10.0ZM486.5,31.0L487.0,30.5L496.0,30.5L496.5,31.0L496.5,83.0L496.0,83.5L488.0,83.5L487.5,83.0L487.5,82.0L487.0,81.5L486.0,81.5L484.0,83.5L483.0,83.5L482.0,84.5L474.0,84.5L473.0,83.5L472.0,83.5L471.0,82.5L470.0,82.5L466.5,79.0L466.5,78.0L465.5,77.0L465.5,76.0L464.5,75.0L464.5,73.0L463.5,72.0L463.5,58.0L464.5,57.0L464.5,55.0L465.5,54.0L465.5,53.0L466.5,52.0L466.5,51.0L470.0,47.5L471.0,47.5L472.0,46.5L473.0,46.5L474.0,45.5L482.0,45.5L483.0,46.5L484.0,46.5L486.0,48.5L486.5,48.0L486.5,31.0L486.5,31.0ZM35.5,35.0L36.0,34.5L38.0,34.5L38.5,35.0L38.5,38.0L39.5,39.0L39.5,45.0L39.0,45.5L37.0,45.5L36.5,45.0L36.5,42.0L35.5,41.0L35.5,37.0L34.5,36.0L35.5,35.0L35.5,35.0ZM512.5,46.0L513.0,45.5L521.0,45.5L522.0,46.5L524.0,46.5L525.0,47.5L526.0,47.5L530.5,52.0L530.5,53.0L531.5,54.0L531.5,55.0L532.5,56.0L532.5,59.0L533.5,60.0L533.5,68.0L533.0,68.5L510.0,68.5L509.5,69.0L509.5,70.0L510.5,71.0L510.5,72.0L514.0,75.5L515.0,75.5L516.0,76.5L521.0,76.5L522.0,75.5L524.0,75.5L527.0,72.5L528.0,72.5L532.5,77.0L532.5,78.0L529.0,81.5L528.0,81.5L527.0,82.5L526.0,82.5L525.0,83.5L523.0,83.5L522.0,84.5L513.0,84.5L512.0,83.5L510.0,83.5L509.0,82.5L508.0,82.5L505.0,79.5L504.0,79.5L503.5,79.0L503.5,78.0L501.5,76.0L501.5,75.0L500.5,74.0L500.5,72.0L499.5,71.0L499.5,60.0L500.5,59.0L500.5,56.0L501.5,55.0L501.5,54.0L503.5,52.0L503.5,51.0L505.0,49.5L506.0,49.5L508.0,47.5L509.0,47.5L510.0,46.5L512.0,46.5L512.5,46.0L512.5,46.0ZM531.5,47.0L532.0,46.5L541.0,46.5L542.5,48.0L542.5,50.0L543.5,51.0L543.5,54.0L544.5,55.0L544.5,57.0L545.5,58.0L545.5,61.0L546.5,62.0L546.5,64.0L547.5,65.0L547.5,68.0L549.0,69.5L549.5,69.0L549.5,67.0L550.5,66.0L550.5,63.0L551.5,62.0L551.5,60.0L552.5,59.0L552.5,56.0L553.5,55.0L553.5,53.0L554.5,52.0L554.5,49.0L555.5,48.0L555.5,47.0L556.0,46.5L565.0,46.5L565.5,47.0L565.5,49.0L564.5,50.0L564.5,52.0L563.5,53.0L563.5,55.0L562.5,56.0L562.5,58.0L561.5,59.0L561.5,61.0L560.5,62.0L560.5,64.0L559.5,65.0L559.5,67.0L558.5,68.0L558.5,70.0L557.5,71.0L557.5,72.0L556.5,73.0L556.5,75.0L555.5,76.0L555.5,78.0L554.5,79.0L554.5,81.0L553.5,82.0L553.5,83.0L553.0,83.5L544.0,83.5L543.5,83.0L543.5,81.0L542.5,80.0L542.5,78.0L541.5,77.0L541.5,75.0L540.5,74.0L540.5,72.0L539.5,71.0L539.5,70.0L538.5,69.0L538.5,67.0L537.5,66.0L537.5,64.0L536.5,63.0L536.5,61.0L535.5,60.0L535.5,58.0L534.5,57.0L534.5,55.0L533.5,54.0L533.5,52.0L532.5,51.0L532.5,49.0L531.5,48.0L531.5,47.0L531.5,47.0ZM33.5,52.0L34.0,51.5L35.0,51.5L36.5,53.0L36.5,55.0L35.0,56.5L34.0,56.5L26.0,64.5L25.0,64.5L16.0,73.5L15.0,73.5L11.0,77.5L10.0,77.5L8.5,76.0L8.5,75.0L15.0,68.5L16.0,68.5L24.0,60.5L25.0,60.5L33.5,52.0L33.5,52.0ZM43.5,52.0L44.0,51.5L49.0,56.5L50.0,56.5L59.0,65.5L60.0,65.5L69.0,74.5L70.0,74.5L71.5,76.0L71.5,78.0L70.0,79.5L69.0,79.5L60.0,70.5L59.0,70.5L50.0,61.5L49.0,61.5L41.5,54.0L43.5,52.0L43.5,52.0ZM478.0,53.5L474.5,57.0L474.5,58.0L473.5,59.0L473.5,64.0L472.5,65.0L473.5,66.0L473.5,71.0L474.5,72.0L474.5,73.0L478.0,76.5L482.0,76.5L483.0,75.5L484.0,75.5L486.5,73.0L486.5,57.0L483.0,53.5L478.0,53.5L478.0,53.5ZM515.0,53.5L514.0,54.5L513.0,54.5L511.5,56.0L511.5,57.0L510.5,58.0L510.5,59.0L509.5,60.0L509.5,61.0L510.0,61.5L523.0,61.5L523.5,61.0L523.5,58.0L522.5,57.0L522.5,56.0L521.0,54.5L520.0,54.5L519.0,53.5L515.0,53.5L515.0,53.5ZM452.5,74.0L453.0,73.5L455.0,73.5L456.0,74.5L457.0,74.5L459.5,77.0L459.5,81.0L458.5,82.0L458.5,83.0L458.0,83.5L457.0,83.5L456.0,84.5L453.0,84.5L452.0,83.5L451.0,83.5L448.5,81.0L448.5,77.0L451.0,74.5L452.0,74.5L452.5,74.0L452.5,74.0Z"/>
            <path className="fill-[#3B82F6] dark:fill-[#93C5FD]" fillRule="evenodd" d="M20.5,2.0L21.0,1.5L26.0,1.5L28.5,4.0L28.5,8.0L27.0,9.5L26.0,9.5L25.0,10.5L21.0,10.5L18.5,8.0L18.5,4.0L20.5,2.0L20.5,2.0ZM34.5,26.0L35.0,25.5L38.0,25.5L40.5,28.0L40.5,33.0L39.0,34.5L36.0,34.5L35.0,35.5L34.0,35.5L30.5,32.0L30.5,29.0L33.0,26.5L34.0,26.5L34.5,26.0L34.5,26.0ZM39.5,45.0L40.0,44.5L41.0,45.5L42.0,45.5L43.5,47.0L43.5,48.0L44.5,49.0L44.5,51.0L41.0,54.5L37.0,54.5L36.5,54.0L36.5,53.0L34.5,51.0L34.5,48.0L35.5,47.0L35.5,46.0L36.0,45.5L39.0,45.5L39.5,45.0L39.5,45.0ZM3.5,75.0L4.0,74.5L8.0,74.5L8.5,75.0L8.5,76.0L10.5,78.0L10.5,82.0L8.0,84.5L4.0,84.5L1.5,82.0L1.5,77.0L3.5,75.0L3.5,75.0ZM71.5,77.0L72.0,76.5L76.0,76.5L77.0,77.5L78.0,77.5L78.5,78.0L78.5,79.0L79.5,80.0L79.5,82.0L78.5,83.0L78.5,84.0L77.0,85.5L76.0,85.5L75.0,86.5L73.0,86.5L72.0,85.5L71.0,85.5L70.5,85.0L70.5,84.0L69.5,83.0L69.5,80.0L71.5,78.0L71.5,77.0L71.5,77.0Z"/>
          </svg>
        </a>
      </section>

      {/* Documented future scope */}
      <section className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container p-gutter-md md:p-gutter-lg flex flex-col gap-gutter-xs">
        <h2 className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface">
          Escopo futuro documentado (não implementado no MVP)
        </h2>
        <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Importação incremental automatizada do acervo PCM Direto; blocos
          didáticos, objetivos e avaliações; biblioteca comunitária opcional e
          sincronização remota dependem de implementação posterior e aprovação.
        </p>
      </section>

      <ConfirmDialog
        isOpen={Boolean(restoreModalOpen && pendingBackup)}
        variant="danger"
        title="Confirmar restauração de backup"
        description={
          pendingBackup
            ? `Esta ação substituirá todos os rascunhos e revisões locais não exportados por ${pendingBackup.counts.documents} procedimentos, ${pendingBackup.counts.templates} modelos e ${pendingBackup.counts.revisions} revisões (schema v${pendingBackup.schemaVersion}). Deseja prosseguir?`
            : ''
        }
        confirmLabel="Confirmar restauração"
        onConfirm={() => void handleConfirmRestore()}
        onCancel={() => setRestoreModalOpen(false)}
      />

      <ConfirmDialog
        isOpen={resetModalOpen}
        variant="danger"
        title="Reiniciar dados de demonstração?"
        description={`Isso substituirá os dados locais atuais pelos 5 procedimentos, ${SEED_TEMPLATES.length} modelos e preferências iniciais de demonstração.`}
        confirmLabel="Confirmar reinício"
        onConfirm={() => void handleConfirmResetDemo()}
        onCancel={() => setResetModalOpen(false)}
      />
    </div>
  );
}
