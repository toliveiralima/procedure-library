import {
  Archive,
  BadgeCheck,
  Clock,
  FilePenLine,
} from 'lucide-react';
import type { DocStatus } from '../types/procedure.ts';

interface StatusBadgeProps {
  status: DocStatus;
  pill?: boolean;
  /** Forces high-contrast light-paper colors inside document/preview sheets */
  forceLightPaper?: boolean;
}

export function StatusBadge({
  status,
  pill = false,
  forceLightPaper = false,
}: StatusBadgeProps) {
  const shape = pill ? 'rounded-full' : 'rounded-sm';

  if (status === 'Publicado') {
    const colors = forceLightPaper
      ? 'bg-[#DCFCE7] border border-[#86EFAC] text-[#064E3B]'
      : 'bg-light-success-container dark:bg-dark-success-container border border-light-success/30 dark:border-dark-success/40 text-light-on-success-container dark:text-dark-on-success-container';
    return (
      <span
        className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs ${shape} ${colors} whitespace-nowrap shrink-0`}
      >
        <BadgeCheck className="w-[14px] h-[14px] shrink-0" aria-hidden="true" />
        <span className="font-label text-label-sm">Publicado</span>
      </span>
    );
  }

  if (status === 'Em revisão') {
    const colors = forceLightPaper
      ? 'bg-[#FEF3C7] border border-[#FCD34D] text-[#78350F]'
      : 'bg-light-warning-container dark:bg-dark-warning-container border border-light-warning/35 dark:border-dark-warning/45 text-light-on-warning-container dark:text-dark-on-warning-container';
    return (
      <span
        className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs ${shape} ${colors} whitespace-nowrap shrink-0`}
      >
        <Clock className="w-[14px] h-[14px] shrink-0" aria-hidden="true" />
        <span className="font-label text-label-sm">Em revisão</span>
      </span>
    );
  }

  if (status === 'Arquivado') {
    const colors = forceLightPaper
      ? 'bg-[#FEE2E2] border border-[#FCA5A5] text-[#7F1D1D]'
      : 'bg-light-error-container dark:bg-dark-error-container border border-light-error/30 dark:border-dark-error/45 text-light-on-error-container dark:text-dark-on-error-container';
    return (
      <span
        className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs ${shape} ${colors} whitespace-nowrap shrink-0`}
      >
        <Archive className="w-[14px] h-[14px] shrink-0" aria-hidden="true" />
        <span className="font-label text-label-sm">Arquivado</span>
      </span>
    );
  }

  const colors = forceLightPaper
    ? 'bg-[#E8EAFF] border border-[#C7D2FE] text-[#241C8E]'
    : 'bg-light-secondary-container dark:bg-dark-secondary-container border border-light-secondary/25 dark:border-dark-secondary/35 text-light-on-secondary-container dark:text-dark-on-secondary-container';
  return (
    <span
      className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs ${shape} ${colors} whitespace-nowrap shrink-0`}
    >
      <FilePenLine className="w-[14px] h-[14px] shrink-0" aria-hidden="true" />
      <span className="font-label text-label-sm">Rascunho</span>
    </span>
  );
}
