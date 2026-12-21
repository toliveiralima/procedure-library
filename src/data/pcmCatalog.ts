import type { DocCategory, ProcedureDocument } from '../types/procedure.ts';

export type PcmFileFormat = 'xlsx' | 'docx';

export type PcmArea =
  | 'Planejamento e execução'
  | 'Gestão documental'
  | 'Segurança e qualidade'
  | 'Indicadores e falhas'
  | 'Materiais e custos';

export interface PcmResourceMeta {
  id: string;
  code: string;
  revision: string;
  file: string;
  format: PcmFileFormat;
  area: PcmArea;
  title: string;
  detail: string;
  suggestedCategory: DocCategory;
  variantLabel?: string;
}

export interface PcmResourceWithUrl extends PcmResourceMeta {
  url: string;
}

export const PCM_AREAS: readonly PcmArea[] = [
  'Planejamento e execução',
  'Gestão documental',
  'Segurança e qualidade',
  'Indicadores e falhas',
  'Materiais e custos',
];

export const PCM_CATALOG: readonly PcmResourceMeta[] = [
  {
    id: 'PCM-MAN-001',
    code: 'PCM-MAN-001',
    revision: 'R00',
    file: 'PCM-MAN-001_Controle-Documental_R00.xlsx',
    format: 'xlsx',
    area: 'Gestão documental',
    title: 'Controle documental',
    detail: 'Documentos, revisões, organização e referências.',
    suggestedCategory: 'ficha',
  },
  {
    id: 'PCM-MAN-002',
    code: 'PCM-MAN-002',
    revision: 'R00',
    file: 'PCM-MAN-002_Criticidade-MFMEA-e-Plano_R00.xlsx',
    format: 'xlsx',
    area: 'Planejamento e execução',
    title: 'Criticidade, MFMEA e plano',
    detail: 'Cronograma, atividades padrão e checklist.',
    suggestedCategory: 'checklist',
  },
  {
    id: 'PCM-MAN-003',
    code: 'PCM-MAN-003',
    revision: 'R00',
    file: 'PCM-MAN-003_Planner-de-Manutencao_R00.xlsx',
    format: 'xlsx',
    area: 'Planejamento e execução',
    title: 'Planejamento de manutenção',
    detail: 'Planner semanal, mensal, anual e programação.',
    suggestedCategory: 'checklist',
  },
  {
    id: 'PCM-MAN-004',
    code: 'PCM-MAN-004',
    revision: 'R00',
    file: 'PCM-MAN-004_Ordens-de-Servico_R00.xlsx',
    format: 'xlsx',
    area: 'Planejamento e execução',
    title: 'Ordens de serviço',
    detail: 'Formulário de OS e registro de ordens.',
    suggestedCategory: 'checklist',
  },
  {
    id: 'PCM-MAN-005',
    code: 'PCM-MAN-005',
    revision: 'R00',
    file: 'PCM-MAN-005_Checklist-de-Preventiva_R00.xlsx',
    format: 'xlsx',
    area: 'Planejamento e execução',
    title: 'Checklist de preventiva',
    detail: 'Inspeção e manutenção preventiva.',
    suggestedCategory: 'checklist',
  },
  {
    id: 'PCM-MAN-006',
    code: 'PCM-MAN-006',
    revision: 'R00',
    file: 'PCM-MAN-006_Passagem-de-Turno_R00.xlsx',
    format: 'xlsx',
    area: 'Planejamento e execução',
    title: 'Passagem de turno',
    detail: 'Passagem e registro operacional do turno.',
    suggestedCategory: 'checklist',
  },
  {
    id: 'PCM-MAN-007',
    code: 'PCM-MAN-007',
    revision: 'R00',
    file: 'PCM-MAN-007_Seguranca-no-Trabalho_R00.xlsx',
    format: 'xlsx',
    area: 'Segurança e qualidade',
    title: 'Segurança no trabalho',
    detail: 'Permissão, etiqueta NÃO OPERAR e cruz de segurança.',
    suggestedCategory: 'seguranca',
  },
  {
    id: 'PCM-MAN-008',
    code: 'PCM-MAN-008',
    revision: 'R00',
    file: 'PCM-MAN-008_Falhas-e-Pareto_R00.xlsx',
    format: 'xlsx',
    area: 'Indicadores e falhas',
    title: 'Falhas e Pareto',
    detail: 'Ficha de falha, registro e análise de Pareto.',
    suggestedCategory: 'ficha',
  },
  {
    id: 'PCM-MAN-009',
    code: 'PCM-MAN-009',
    revision: 'R00',
    file: 'PCM-MAN-009_Acao-Corretiva_R00.xlsx',
    format: 'xlsx',
    area: 'Segurança e qualidade',
    title: 'Ação corretiva',
    detail: 'Registro e acompanhamento de ações corretivas.',
    suggestedCategory: 'checklist',
  },
  {
    id: 'PCM-MAN-010',
    code: 'PCM-MAN-010',
    revision: 'R00',
    file: 'PCM-MAN-010_Estoque-e-Pecas-Criticas_R00.xlsx',
    format: 'xlsx',
    area: 'Materiais e custos',
    title: 'Estoque e peças críticas',
    detail: 'Materiais, movimentos e reservas.',
    suggestedCategory: 'ficha',
  },
  {
    id: 'PCM-MAN-011',
    code: 'PCM-MAN-011',
    revision: 'R00',
    file: 'PCM-MAN-011_Indicadores-Mensais_R00.xlsx',
    format: 'xlsx',
    area: 'Indicadores e falhas',
    title: 'Indicadores mensais',
    detail: 'Painel de indicadores de manutenção.',
    suggestedCategory: 'ficha',
  },
  {
    id: 'PCM-MAN-012',
    code: 'PCM-MAN-012',
    revision: 'R00',
    file: 'PCM-MAN-012_Orcamento-e-Custos_R00.xlsx',
    format: 'xlsx',
    area: 'Materiais e custos',
    title: 'Orçamento e custos',
    detail: 'Planejamento anual, setores e lançamentos.',
    suggestedCategory: 'ficha',
  },
  {
    id: 'PCM-MAN-013',
    code: 'PCM-MAN-013',
    revision: 'R00',
    file: 'PCM-MAN-013_Auditorias-da-Manutencao_R00.xlsx',
    format: 'xlsx',
    area: 'Segurança e qualidade',
    title: 'Auditorias da manutenção',
    detail: 'Auditoria e histórico de auditorias realizadas.',
    suggestedCategory: 'checklist',
  },
  {
    id: 'PCM-MAN-014',
    code: 'PCM-MAN-014',
    revision: 'R00',
    file: 'PCM-MAN-014_Manutencao-Autonoma_R00.xlsx',
    format: 'xlsx',
    area: 'Planejamento e execução',
    title: 'Manutenção autônoma',
    detail: 'Checklist, etiquetas, anomalias e quadro de MA.',
    suggestedCategory: 'checklist',
  },
  {
    id: 'PCM-MAN-015',
    code: 'PCM-MAN-015',
    revision: 'R00',
    file: 'PCM-MAN-015_Auditoria-5S-e-Melhorias_R00.xlsx',
    format: 'xlsx',
    area: 'Segurança e qualidade',
    title: 'Auditoria 5S e melhorias',
    detail: 'Placar, tendência, ações e antes e depois.',
    suggestedCategory: 'checklist',
  },
  {
    id: 'PCM-MAN-016',
    code: 'PCM-MAN-016',
    revision: 'R00',
    file: 'PCM-MAN-016_POP-e-Licao-de-Um-Ponto_R00.xlsx',
    format: 'xlsx',
    area: 'Gestão documental',
    title: 'POP e lição de um ponto',
    detail: 'Procedimento operacional padrão e lição de um ponto.',
    suggestedCategory: 'ficha',
  },
  {
    id: 'PCM-MAN-017-BASE',
    code: 'PCM-MAN-017',
    revision: 'R00',
    file: 'PCM-MAN-017_Procedimento_R00.docx',
    format: 'docx',
    area: 'Gestão documental',
    title: 'Procedimento em branco',
    detail: 'Modelo editável para criar um procedimento.',
    suggestedCategory: 'ficha',
    variantLabel: 'Modelo em branco',
  },
  {
    id: 'PCM-MAN-017-MTBF',
    code: 'PCM-MAN-017',
    revision: 'R00',
    file: 'PCM-MAN-017_Procedimento-MTBF-MTTR-Disponibilidade_R00.docx',
    format: 'docx',
    area: 'Gestão documental',
    title: 'MTBF, MTTR e disponibilidade',
    detail: 'Procedimento de cálculo mensal por ativo.',
    suggestedCategory: 'ficha',
    variantLabel: 'MTBF / MTTR',
  },
  {
    id: 'PCM-MAN-018',
    code: 'PCM-MAN-018',
    revision: 'R00',
    file: 'PCM-MAN-018_Manual-de-Gestao-de-Ativos_R00.docx',
    format: 'docx',
    area: 'Gestão documental',
    title: 'Gestão de ativos',
    detail: 'Manual de referência para adaptação.',
    suggestedCategory: 'ficha',
  },
  {
    id: 'PCM-MAN-019',
    code: 'PCM-MAN-019',
    revision: 'R00',
    file: 'PCM-MAN-019_Manual-de-Estrategia-de-Manutencao_R00.docx',
    format: 'docx',
    area: 'Gestão documental',
    title: 'Estratégia de manutenção',
    detail: 'Manual para adaptar metas e prazos.',
    suggestedCategory: 'ficha',
  },
];

function foldPcmText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function filterPcmCatalog<T extends PcmResourceMeta>(
  items: readonly T[],
  options: {
    query?: string;
    area?: '' | PcmArea;
    format?: '' | PcmFileFormat;
  }
): T[] {
  const qFold = foldPcmText(options.query ?? '');
  const words = qFold ? qFold.split(' ').filter(Boolean) : [];
  const area = options.area ?? '';
  const format = options.format ?? '';

  return items.filter((item) => {
    if (area && item.area !== area) return false;
    if (format && item.format !== format) return false;
    if (words.length === 0) return true;

    const numPart = item.code.replace(/\D+/g, '');
    const haystack = foldPcmText(
      [
        item.code,
        item.revision,
        item.file,
        item.title,
        item.detail,
        item.area,
        item.variantLabel ?? '',
        `PCMMAN${numPart}`,
        `PCM${numPart}`,
        `MAN${numPart}`,
        item.format === 'xlsx' ? 'excel planilha xlsx' : 'word documento docx',
      ].join(' ')
    );

    return words.every((w) => haystack.includes(w));
  });
}

export function buildDraftFromPcmResource(
  resource: PcmResourceMeta,
  existingDocs: Pick<ProcedureDocument, 'id'>[],
  defaultAuthor: string
): ProcedureDocument {
  const prefix =
    resource.suggestedCategory === 'checklist'
      ? 'CHK-MNT'
      : resource.suggestedCategory === 'seguranca'
        ? 'PROC-SEG'
        : 'PROC-EQP';

  const regex = new RegExp(`^${prefix}-(\\d+)$`);
  let maxNum = 0;
  for (const doc of existingDocs) {
    const match = doc.id.match(regex);
    if (match) {
      const n = Number.parseInt(match[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }
  const id = `${prefix}-${String(maxNum + 1).padStart(3, '0')}`;
  const now = new Date().toISOString();
  const isChecklist = resource.suggestedCategory === 'checklist';

  const draft: ProcedureDocument = {
    id,
    category: resource.suggestedCategory,
    status: 'Rascunho',
    version: 'v1.0-draft',
    title: resource.variantLabel
      ? `${resource.title} (${resource.variantLabel})`
      : resource.title,
    author: defaultAuthor.trim() || 'Autor local não informado',
    originTemplate: resource.code,
    subtitle: `Referência PCM: ${resource.file}`,
    createdAt: now,
    updatedAt: now,
    revisionToken: 1,
    isDemoData: false,
    checklistEnabled: isChecklist,
    safetySummary: `Rascunho vinculado ao arquivo ${resource.file} (${resource.area}). Revise tecnicamente antes da publicação ou uso em campo.`,
    params: [
      { id: `${id}-p-1`, label: 'Referência PCM', value: `${resource.code} (${resource.revision})` },
      { id: `${id}-p-2`, label: 'Área', value: resource.area },
      { id: `${id}-p-3`, label: 'Formato original', value: resource.format.toUpperCase() },
      { id: `${id}-p-4`, label: 'Arquivo base', value: resource.file },
    ],
    safetyItems: [
      {
        id: `${id}-s-1`,
        label: 'Revisão técnica',
        text: 'Validar requisitos de segurança, EPIs e bloqueios aplicáveis ao ativo antes da liberação.',
      },
    ],
    steps: [
      {
        id: `${id}-st-1`,
        title: `Adaptar escopo e campos do arquivo ${resource.code}`,
        detail: resource.detail,
        checked: false,
        note: '',
      },
      {
        id: `${id}-st-2`,
        title: 'Conferir critérios de segurança e revisão local',
        detail: 'Confirmar responsável declarado e registrar evidências no histórico de revisões.',
        checked: false,
        note: '',
      },
    ],
    history: [],
  };

  draft.history = [
    {
      version: draft.version,
      status: draft.status,
      title: draft.title,
      author: draft.author,
      category: draft.category,
      updatedAt: draft.updatedAt,
      safetySummary: draft.safetySummary,
      params: draft.params.map((p) => ({ ...p })),
      safetyItems: draft.safetyItems.map((s) => ({ ...s })),
      steps: draft.steps.map((s) => ({ ...s })),
      changeSummary: `Rascunho criado a partir do recurso PCM ${resource.code} (${resource.file}).`,
      immutable: false,
    },
  ];

  return draft;
}
