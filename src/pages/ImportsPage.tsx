import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileDown,
  Info,
  X,
} from 'lucide-react';
import React, { useMemo, useRef, useState } from 'react';
import { useLibrary } from '../context/LibraryContext.tsx';
import { DEMO_PCM_SNAPSHOT } from '../data/seedData.ts';
import type {
  ImportValidationResult,
  PcmDiretoSnapshot,
} from '../types/procedure.ts';
import { downloadJson } from '../utils/download.ts';
import {
  mapPcmItemToDocument,
  MAX_IMPORT_BYTES,
  parseAndValidatePcmSnapshot,
  validatePcmItemsAgainstDocs,
} from '../utils/importBackup.ts';

export function ImportsPage() {
  const { documents, saveDoc, globalSearch, setGlobalSearch, showToast } =
    useLibrary();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [snapshot, setSnapshot] = useState<PcmDiretoSnapshot>(DEMO_PCM_SNAPSHOT);
  const [isolatedCopyOnly, setIsolatedCopyOnly] = useState(true);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(
    () => new Set(['CHK-MNT-024', 'PROC-SEG-015'])
  );
  const [resolutions, setResolutions] = useState<
    Record<string, ImportValidationResult['resolution']>
  >({
    'CHK-MNT-024': 'copy',
    'PROC-SEG-015': 'copy',
    'PROC-EQP-042': 'skip',
  });
  const [feedback, setFeedback] = useState<{
    text: string;
    variant: 'success' | 'error';
  } | null>(null);

  const validations = useMemo(() => {
    const raw = validatePcmItemsAgainstDocs(snapshot.items, documents);
    return raw.map((r) => ({
      ...r,
      resolution:
        resolutions[r.item.id] ??
        (r.status === 'compatible' ? 'copy' : 'skip'),
    }));
  }, [snapshot, documents, resolutions]);

  const filteredValidations = useMemo(() => {
    const q = globalSearch.trim().toLowerCase();
    if (!q) return validations;
    return validations.filter((v) =>
      `${v.item.id} ${v.item.title} ${v.item.originUrl}`
        .toLowerCase()
        .includes(q)
    );
  }, [validations, globalSearch]);

  const compatibleCount = validations.filter(
    (v) => v.status === 'compatible'
  ).length;
  const conflictCount = validations.filter(
    (v) => v.status === 'conflict' || v.status === 'duplicate'
  ).length;
  const preservedOriginCount = validations.filter(
    (v) => Boolean(v.item.originUrl?.trim())
  ).length;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.name.toLowerCase().endsWith('.zip')) {
      setFeedback({
        text: 'Leitura direta de arquivos .zip ainda não está disponível nesta versão local. Exporte ou extraia o snapshot em formato .json.',
        variant: 'error',
      });
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }
    if (file.size > MAX_IMPORT_BYTES) {
      setFeedback({
        text: 'O snapshot excede o limite máximo de 5 MB para importação local.',
        variant: 'error',
      });
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }
    try {
      const text = await file.text();
      const parsed = parseAndValidatePcmSnapshot(text);
      if (!parsed.ok || !parsed.snapshot) {
        setFeedback({
          text: parsed.error ?? 'Snapshot JSON inválido.',
          variant: 'error',
        });
        return;
      }
      setSnapshot(parsed.snapshot);
      const nextSelected = new Set<string>();
      const nextRes: Record<string, ImportValidationResult['resolution']> = {};
      const check = validatePcmItemsAgainstDocs(
        parsed.snapshot.items,
        documents
      );
      check.forEach((c) => {
        nextRes[c.item.id] = c.status === 'compatible' ? 'copy' : 'skip';
        if (c.status === 'compatible') nextSelected.add(c.item.id);
      });
      setSelectedIds(nextSelected);
      setResolutions(nextRes);
      setFeedback({
        text: `Snapshot "${file.name}" carregado com ${parsed.snapshot.items.length} item(ns). Revise a prévia e valide antes de importar.`,
        variant: 'success',
      });
    } catch {
      setFeedback({
        text: 'Não foi possível ler o arquivo selecionado.',
        variant: 'error',
      });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleValidate = () => {
    setFeedback({
      text: `Pré-validação concluída: ${compatibleCount} documento(s) compatível(is) com preservação de código/URL; ${conflictCount} conflito(s)/duplicidade(s) sinalizado(s).`,
      variant: 'success',
    });
  };

  const handleToggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
        setResolutions((r) => ({
          ...r,
          [id]: r[id] === 'skip' ? 'copy' : r[id] ?? 'copy',
        }));
      }
      return next;
    });
  };

  const handleImportCopies = async () => {
    const toImport = validations.filter((v) => selectedIds.has(v.item.id));
    if (toImport.length === 0) {
      setFeedback({
        text: 'Selecione pelo menos um item compatível ou escolha uma ação de resolução para conflitos.',
        variant: 'error',
      });
      return;
    }

    let importedCount = 0;
    const runningDocs = [...documents];

    try {
      for (const v of toImport) {
        const effective: ImportValidationResult = {
          ...v,
          resolution:
            v.resolution === 'skip'
              ? isolatedCopyOnly
                ? 'copy'
                : 'new_revision'
              : v.resolution,
        };
        const mapped = mapPcmItemToDocument(effective, runningDocs);
        if (mapped) {
          const existingDoc = runningDocs.find((d) => d.id === mapped.id);
          await saveDoc(
            mapped,
            existingDoc
              ? {
                  mode: 'update',
                  expectedRevisionToken: existingDoc.revisionToken,
                  allowImmutableTransition: true,
                }
              : { mode: 'create' }
          );
          const existingIdx = runningDocs.findIndex((d) => d.id === mapped.id);
          if (existingIdx >= 0) {
            runningDocs[existingIdx] = mapped;
          } else {
            runningDocs.push(mapped);
          }
          importedCount++;
        }
      }
    } catch (err) {
      setFeedback({
        text:
          err instanceof Error
            ? err.message
            : 'Falha ao gravar os documentos importados no armazenamento local.',
        variant: 'error',
      });
      return;
    }

    if (importedCount === 0) {
      setFeedback({
        text: 'Nenhum item foi gravado. Verifique as opções de resolução.',
        variant: 'error',
      });
      return;
    }

    setFeedback({
      text: `${importedCount} cópia(s) selecionada(s) importada(s) como rascunho local para revisão técnica. Códigos e URLs de origem preservados.`,
      variant: 'success',
    });
    showToast(`${importedCount} documento(s) importado(s) do snapshot PCM Direto.`);
  };

  return (
    <div className="flex flex-col gap-gutter-lg min-w-0">
      <div className="flex flex-wrap items-start justify-between gap-gutter-md">
        <div className="min-w-0">
          <h1 className="font-headline text-display-md-mobile md:text-headline-lg text-light-on-surface dark:text-dark-on-surface">
            Importações — Adaptador PCM Direto
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant mt-gutter-xs">
            Valide snapshots com cópias locais preservando códigos, versões,
            formatos de exportação e URLs de origem. Nunca modifica o acervo
            externo PCM Direto.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <button
            type="button"
            onClick={handleValidate}
            className="min-h-[44px] px-gutter-md rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high inline-flex items-center gap-gutter-sm font-label text-label-lg transition-colors"
          >
            <ClipboardCheck className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
            <span>Validar compatibilidade</span>
          </button>
          <button
            type="button"
            onClick={() => void handleImportCopies()}
            className="min-h-[44px] px-gutter-lg rounded bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary hover:bg-light-primary-container dark:hover:bg-dark-primary-container hover:text-light-on-primary-container dark:hover:text-dark-on-primary-container inline-flex items-center gap-gutter-sm font-label text-label-lg transition-colors"
          >
            <Download className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
            <span>Importar cópias selecionadas</span>
          </button>
        </div>
      </div>

      {/* Discrete snapshot info banner */}
      <div
        role="note"
        className="flex items-start gap-gutter-sm px-gutter-md py-gutter-sm rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant"
      >
        <Info
          className="w-[18px] h-[18px] shrink-0 mt-0.5 text-light-info dark:text-dark-info"
          aria-hidden="true"
        />
        <span className="font-body text-body-md">
          Snapshot carregado:{' '}
          <strong className="font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface break-all">
            {snapshot.snapshotName}
          </strong>
          . Respeite o acervo e licenças de origem; nenhuma sincronização
          externa está ativa.
        </span>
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

      {/* Split Layout */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start min-w-0">
        <div className="lg:col-span-4 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-md md:p-gutter-lg flex flex-col gap-gutter-md min-w-0">
          <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
            Snapshot do acervo
          </h2>

          <label className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
              Arquivo de snapshot (.json / .zip)
            </span>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,.zip"
              onChange={(e) => void handleFileChange(e)}
              className="w-full min-h-[44px] text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant file:mr-gutter-sm file:py-gutter-xs file:px-gutter-md file:rounded file:border file:border-light-outline-variant dark:file:border-dark-outline-variant file:bg-light-surface-container-low dark:file:bg-dark-surface-container file:text-light-on-surface dark:file:text-dark-on-surface file:font-label file:cursor-pointer"
            />
          </label>

          <button
            type="button"
            onClick={() => {
              try {
                downloadJson(DEMO_PCM_SNAPSHOT, DEMO_PCM_SNAPSHOT.snapshotName);
              } catch (err) {
                setFeedback({
                  text:
                    err instanceof Error
                      ? err.message
                      : 'Não foi possível gerar o arquivo de exemplo.',
                  variant: 'error',
                });
              }
            }}
            className="min-h-[44px] px-gutter-md rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high inline-flex items-center justify-center gap-gutter-sm font-label text-label-sm transition-colors"
          >
            <FileDown className="w-[16px] h-[16px] shrink-0" aria-hidden="true" />
            <span>Baixar snapshot JSON de exemplo</span>
          </button>

          <label className="flex items-center gap-gutter-sm min-h-[44px] cursor-pointer text-light-on-surface dark:text-dark-on-surface">
            <input
              type="checkbox"
              checked={isolatedCopyOnly}
              onChange={(e) => setIsolatedCopyOnly(e.target.checked)}
              className="w-4 h-4 rounded border-light-outline dark:border-dark-outline accent-light-primary dark:accent-dark-primary shrink-0"
            />
            <span className="font-body text-body-md">
              Validar sempre com cópia isolada antes de gravar
            </span>
          </label>

          <div className="border-t border-light-outline-variant dark:border-dark-outline-variant pt-gutter-md flex flex-col gap-gutter-xs text-light-on-surface dark:text-dark-on-surface">
            <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Resumo de compatibilidade
            </span>
            <div className="flex justify-between gap-gutter-sm font-body text-body-md">
              <span>Compatíveis para cópia</span>
              <strong className="tabular-nums text-light-success dark:text-dark-success">
                {compatibleCount}
              </strong>
            </div>
            <div className="flex justify-between gap-gutter-sm font-body text-body-md">
              <span>Conflitos de versão</span>
              <strong className="tabular-nums text-light-warning dark:text-dark-warning">
                {conflictCount}
              </strong>
            </div>
            <div className="flex justify-between gap-gutter-sm font-body text-body-md">
              <span>URLs de origem preservadas</span>
              <strong className="tabular-nums">
                {validations.length > 0
                  ? `${preservedOriginCount}/${validations.length}`
                  : '—'}
              </strong>
            </div>
          </div>
        </div>

        <div className="lg:col-span-8 rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-md md:p-gutter-lg flex flex-col gap-gutter-md min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
              Prévia de documentos e formatos
            </h2>
            <span className="font-mono text-mono-md text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
              {filteredValidations.length} itens detectados
            </span>
          </div>

          <div className="w-full overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <caption className="sr-only">
                Prévia de validação dos itens do snapshot PCM Direto
              </caption>
              <thead className="bg-light-surface-container-low dark:bg-dark-surface-container">
                <tr className="border-b border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-sm">
                  <th scope="col" className="py-gutter-sm px-gutter-sm whitespace-nowrap">
                    Sel.
                  </th>
                  <th scope="col" className="py-gutter-sm px-gutter-sm whitespace-nowrap">
                    Código / Versão
                  </th>
                  <th scope="col" className="py-gutter-sm px-gutter-sm min-w-[180px]">
                    Título e Origem
                  </th>
                  <th scope="col" className="py-gutter-sm px-gutter-sm whitespace-nowrap">
                    Formatos
                  </th>
                  <th scope="col" className="py-gutter-sm px-gutter-sm whitespace-nowrap">
                    Validação / Ação
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant font-body text-body-md text-light-on-surface dark:text-dark-on-surface">
                {filteredValidations.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="py-gutter-lg px-gutter-md text-center text-light-on-surface-variant dark:text-dark-on-surface-variant"
                    >
                      <p className="mb-gutter-sm">
                        Nenhum item do snapshot corresponde à busca &ldquo;
                        {globalSearch.trim()}&rdquo;.
                      </p>
                      <button
                        type="button"
                        onClick={() => setGlobalSearch('')}
                        className="min-h-[44px] sm:min-h-[36px] px-gutter-md rounded border border-light-outline-variant dark:border-dark-outline-variant text-light-primary dark:text-dark-primary font-label text-label-sm hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container"
                      >
                        Limpar busca
                      </button>
                    </td>
                  </tr>
                ) : null}
                {filteredValidations.map((v) => {
                  const isConflict =
                    v.status === 'conflict' || v.status === 'duplicate';
                  return (
                    <tr
                      key={v.item.id}
                      className="hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors"
                    >
                      <td className="py-gutter-md px-gutter-sm align-top">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(v.item.id)}
                          onChange={() => handleToggleSelect(v.item.id)}
                          aria-label={`Selecionar ${v.item.id}`}
                          className="w-5 h-5 mt-1 rounded border-light-outline dark:border-dark-outline accent-light-primary dark:accent-dark-primary"
                        />
                      </td>
                      <td className="py-gutter-md px-gutter-sm align-top whitespace-nowrap">
                        <span className="font-mono text-mono-md text-light-on-surface dark:text-dark-on-surface block">
                          {v.item.id}
                        </span>
                        <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {v.item.version} · {isConflict ? 'Conflito' : 'PCM Direto'}
                        </span>
                      </td>
                      <td className="py-gutter-md px-gutter-sm align-top">
                        <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface block break-words">
                          {v.item.title}
                        </span>
                        <span className="font-mono text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant break-all">
                          {isConflict ? v.reason : v.item.originUrl}
                        </span>
                      </td>
                      <td className="py-gutter-md px-gutter-sm align-top font-mono text-label-sm text-light-on-secondary-container dark:text-dark-on-secondary-container whitespace-nowrap">
                        <span className="inline-block px-gutter-xs py-0.5 rounded-sm bg-light-secondary-container dark:bg-dark-secondary-container border border-light-secondary/25 dark:border-dark-secondary/35">
                          {v.item.formats.join(', ')}
                        </span>
                      </td>
                      <td className="py-gutter-md px-gutter-sm align-top">
                        <div className="flex flex-col gap-gutter-xs items-start">
                          {isConflict ? (
                            <span className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-sm border border-light-warning/35 dark:border-dark-warning/45 bg-light-warning-container dark:bg-dark-warning-container text-light-on-warning-container dark:text-dark-on-warning-container font-label text-label-sm whitespace-nowrap">
                              <AlertTriangle className="w-[14px] h-[14px] shrink-0" aria-hidden="true" />
                              <span>Conflito de versão</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-sm border border-light-success/35 dark:border-dark-success/45 bg-light-success-container dark:bg-dark-success-container text-light-on-success-container dark:text-dark-on-success-container font-label text-label-sm whitespace-nowrap">
                              <CheckCircle2 className="w-[14px] h-[14px] shrink-0" aria-hidden="true" />
                              <span>Compatível</span>
                            </span>
                          )}

                          {isConflict && selectedIds.has(v.item.id) && (
                            <select
                              aria-label={`Resolução de conflito para ${v.item.id}`}
                              value={v.resolution}
                              onChange={(e) =>
                                setResolutions((r) => ({
                                  ...r,
                                  [v.item.id]: e.target
                                    .value as ImportValidationResult['resolution'],
                                }))
                              }
                              className="min-h-[44px] px-gutter-xs rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface font-label text-label-sm"
                            >
                              <option value="copy">Importar como nova cópia</option>
                              <option value="new_revision">
                                Criar revisão em rascunho
                              </option>
                              <option value="skip">Ignorar</option>
                            </select>
                          )}
                        </div>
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
  );
}
