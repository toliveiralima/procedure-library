import type { DocCategory, DocStatus } from '../types/procedure.ts';

export function isValidCategory(val: unknown): val is DocCategory {
  return val === 'ficha' || val === 'checklist' || val === 'seguranca';
}

export function isValidStatus(val: unknown): val is DocStatus {
  return (
    val === 'Publicado' ||
    val === 'Em revisão' ||
    val === 'Rascunho' ||
    val === 'Arquivado'
  );
}
