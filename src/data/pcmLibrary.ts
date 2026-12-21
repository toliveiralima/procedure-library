import {
  PCM_AREAS,
  PCM_CATALOG,
  type PcmArea,
  type PcmFileFormat,
  type PcmResourceWithUrl,
} from './pcmCatalog.ts';

const PCM_URL_MAP: Record<string, string> = {
  'PCM-MAN-001': new URL('../../biblioteca-v2/PCM-MAN-001_Controle-Documental_R00.xlsx', import.meta.url).href,
  'PCM-MAN-002': new URL('../../biblioteca-v2/PCM-MAN-002_Criticidade-MFMEA-e-Plano_R00.xlsx', import.meta.url).href,
  'PCM-MAN-003': new URL('../../biblioteca-v2/PCM-MAN-003_Planner-de-Manutencao_R00.xlsx', import.meta.url).href,
  'PCM-MAN-004': new URL('../../biblioteca-v2/PCM-MAN-004_Ordens-de-Servico_R00.xlsx', import.meta.url).href,
  'PCM-MAN-005': new URL('../../biblioteca-v2/PCM-MAN-005_Checklist-de-Preventiva_R00.xlsx', import.meta.url).href,
  'PCM-MAN-006': new URL('../../biblioteca-v2/PCM-MAN-006_Passagem-de-Turno_R00.xlsx', import.meta.url).href,
  'PCM-MAN-007': new URL('../../biblioteca-v2/PCM-MAN-007_Seguranca-no-Trabalho_R00.xlsx', import.meta.url).href,
  'PCM-MAN-008': new URL('../../biblioteca-v2/PCM-MAN-008_Falhas-e-Pareto_R00.xlsx', import.meta.url).href,
  'PCM-MAN-009': new URL('../../biblioteca-v2/PCM-MAN-009_Acao-Corretiva_R00.xlsx', import.meta.url).href,
  'PCM-MAN-010': new URL('../../biblioteca-v2/PCM-MAN-010_Estoque-e-Pecas-Criticas_R00.xlsx', import.meta.url).href,
  'PCM-MAN-011': new URL('../../biblioteca-v2/PCM-MAN-011_Indicadores-Mensais_R00.xlsx', import.meta.url).href,
  'PCM-MAN-012': new URL('../../biblioteca-v2/PCM-MAN-012_Orcamento-e-Custos_R00.xlsx', import.meta.url).href,
  'PCM-MAN-013': new URL('../../biblioteca-v2/PCM-MAN-013_Auditorias-da-Manutencao_R00.xlsx', import.meta.url).href,
  'PCM-MAN-014': new URL('../../biblioteca-v2/PCM-MAN-014_Manutencao-Autonoma_R00.xlsx', import.meta.url).href,
  'PCM-MAN-015': new URL('../../biblioteca-v2/PCM-MAN-015_Auditoria-5S-e-Melhorias_R00.xlsx', import.meta.url).href,
  'PCM-MAN-016': new URL('../../biblioteca-v2/PCM-MAN-016_POP-e-Licao-de-Um-Ponto_R00.xlsx', import.meta.url).href,
  'PCM-MAN-017-BASE': new URL('../../biblioteca-v2/PCM-MAN-017_Procedimento_R00.docx', import.meta.url).href,
  'PCM-MAN-017-MTBF': new URL('../../biblioteca-v2/PCM-MAN-017_Procedimento-MTBF-MTTR-Disponibilidade_R00.docx', import.meta.url).href,
  'PCM-MAN-018': new URL('../../biblioteca-v2/PCM-MAN-018_Manual-de-Gestao-de-Ativos_R00.docx', import.meta.url).href,
  'PCM-MAN-019': new URL('../../biblioteca-v2/PCM-MAN-019_Manual-de-Estrategia-de-Manutencao_R00.docx', import.meta.url).href,
};

export const PCM_RESOURCES: readonly PcmResourceWithUrl[] = PCM_CATALOG.map((item) => ({
  ...item,
  url: PCM_URL_MAP[item.id] ?? '',
}));

export const PCM_TOTAL_COUNT = PCM_RESOURCES.length;
export const PCM_XLSX_COUNT = PCM_RESOURCES.filter((r) => r.format === 'xlsx').length;
export const PCM_DOCX_COUNT = PCM_RESOURCES.filter((r) => r.format === 'docx').length;

export { PCM_AREAS };
export type { PcmArea, PcmFileFormat, PcmResourceWithUrl };
