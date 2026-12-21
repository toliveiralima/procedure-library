import { AlertCircle, CheckCircle2, FileText, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ExportFormat, ProcedureDocument } from '../types/procedure.ts';

interface ExportModalProps {
  doc: ProcedureDocument;
  isOpen: boolean;
  defaultFormat?: ExportFormat;
  onClose: () => void;
}

export function ExportModal({
  doc,
  isOpen,
  defaultFormat,
  onClose,
}: ExportModalProps) {
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyFormat, setBusyFormat] = useState<ExportFormat | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) {
      setFeedback(null);
      setError(null);
      setBusyFormat(null);
      return;
    }
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    closeBtnRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onCloseRef.current();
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
        const isInside = Boolean(active && dialogRef.current.contains(active));
        if (e.shiftKey) {
          if (!isInside || active === first) {
            e.preventDefault();
            last.focus();
          }
        } else if (!isInside || active === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      if (previousFocusRef.current?.isConnected) {
        previousFocusRef.current.focus();
      }
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleExport = async (format: ExportFormat) => {
    setBusyFormat(format);
    setError(null);
    setFeedback(null);
    try {
      const exporters = await import('../utils/exporters.ts');
      let filename = '';
      if (format === 'docx') {
        filename = await exporters.exportDocumentAsDocx(doc);
      } else if (format === 'pdf') {
        filename = exporters.exportDocumentAsPdf(doc);
      } else {
        filename = exporters.exportDocumentAsMarkdown(doc);
      }
      setFeedback(
        `Arquivo ${filename} gerado localmente para ${doc.id} (${doc.version}).`
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Não foi possível gerar o arquivo exportado.'
      );
    } finally {
      setBusyFormat(null);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
      aria-describedby="export-modal-desc"
      aria-busy={busyFormat !== null}
      className="fixed inset-0 z-50 flex items-center justify-center p-gutter-md bg-black/70 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="w-full max-w-md max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-lg flex flex-col gap-gutter-md"
      >
        <div className="flex items-center justify-between gap-gutter-sm">
          <h2
            id="export-modal-title"
            className="font-headline text-title-lg text-light-on-surface dark:text-dark-on-surface"
          >
            Exportar {doc.id} ({doc.version})
          </h2>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Fechar janela de exportação"
            className="w-[44px] h-[44px] rounded flex items-center justify-center text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high active:bg-light-surface-container-high transition-colors shrink-0"
          >
            <X className="w-[20px] h-[20px]" aria-hidden="true" />
          </button>
        </div>

        <p
          id="export-modal-desc"
          className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant"
        >
          Escolha o formato de saída mantendo código estável, versão e aviso de
          revisão técnica. Arquivos exportados mantêm sempre layout em papel
          claro (independente do tema da interface).
        </p>

        <div className="flex flex-col gap-gutter-sm">
          {(
            [
              {
                format: 'docx' as const,
                label: 'Documento Word (.docx)',
                busyLabel: 'Gerando Word (.docx)...',
                ext: 'DOCX',
              },
              {
                format: 'pdf' as const,
                label: 'Documento Portátil (.pdf)',
                busyLabel: 'Gerando PDF (.pdf)...',
                ext: 'PDF',
              },
              {
                format: 'md' as const,
                label: 'Texto Estruturado (.md)',
                busyLabel: 'Gerando Markdown (.md)...',
                ext: 'MD',
              },
            ] as const
          ).map((opt) => {
            const isDefault = defaultFormat === opt.format;
            return (
              <button
                key={opt.format}
                type="button"
                disabled={busyFormat !== null}
                onClick={() => void handleExport(opt.format)}
                className={`min-h-[44px] px-gutter-md rounded border flex items-center justify-between gap-gutter-sm hover:border-light-primary dark:hover:border-dark-primary hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high active:bg-light-surface-container dark:active:bg-dark-surface-container-highest transition-colors disabled:opacity-55 disabled:cursor-not-allowed ${
                  isDefault
                    ? 'border-light-primary dark:border-dark-primary bg-light-surface-container-low dark:bg-dark-surface-container'
                    : 'border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container'
                }`}
              >
                <span className="inline-flex items-center gap-gutter-sm font-label text-label-lg text-light-on-surface dark:text-dark-on-surface min-w-0">
                  <FileText
                    className="w-[16px] h-[16px] text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0"
                    aria-hidden="true"
                  />
                  <span className="truncate">
                    {busyFormat === opt.format ? opt.busyLabel : opt.label}
                  </span>
                </span>
                <span className="inline-flex items-center gap-gutter-xs shrink-0">
                  {isDefault && (
                    <span className="font-label text-label-sm px-1.5 py-0.5 rounded-sm bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container">
                      Padrão
                    </span>
                  )}
                  <span className="font-mono text-mono-md text-light-primary dark:text-dark-primary">
                    {opt.ext}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        {feedback && (
          <div
            role="status"
            className="flex items-start gap-gutter-sm p-gutter-sm rounded border border-light-success/40 dark:border-dark-success/45 bg-light-success-container dark:bg-dark-success-container text-light-on-success-container dark:text-dark-on-success-container font-body text-body-md"
          >
            <CheckCircle2 className="w-[18px] h-[18px] shrink-0 mt-0.5" aria-hidden="true" />
            <span>{feedback}</span>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="flex items-start gap-gutter-sm p-gutter-sm rounded border border-light-error/40 dark:border-dark-error/45 bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container font-body text-body-md"
          >
            <AlertCircle className="w-[18px] h-[18px] shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}
      </div>
    </div>
  );
}
