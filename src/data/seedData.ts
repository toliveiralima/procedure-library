import examples from './exampleDocuments.json' with { type: 'json' };
import { isValidCategory, isValidStatus } from '../utils/documentGuards.ts';
import catalog from './templateCatalog.json' with { type: 'json' };
import { createSnapshot } from '../utils/procedureLogic.ts';
import type {
  AppPreferences,
  PcmDiretoSnapshot,
  ProcedureDocument,
  ProcedureTemplate,
} from '../types/procedure.ts';

export const SCHEMA_VERSION = 1;

export const DEFAULT_PREFERENCES: AppPreferences = {
  id: 'default',
  defaultAuthor: 'Ana Souza',
  language: 'pt-BR',
  defaultExportFormat: 'docx',
  theme: 'system',
  updatedAt: '2026-12-19T14:00:00.000Z',
};

type BlockSource = {
  params: Omit<ProcedureDocument['params'][number], 'id'>[];
  safetyItems: Omit<ProcedureDocument['safetyItems'][number], 'id'>[];
};

function withBlockIds<T extends BlockSource>(row: T) {
  return {
    ...row,
    params: row.params.map((param, i) => ({ id: `p-${i + 1}`, ...param })),
    safetyItems: row.safetyItems.map((item, i) => ({ id: `s-${i + 1}`, ...item })),
  };
}

export const SEED_TEMPLATES: ProcedureTemplate[] = catalog.map((template) => {
  const { category, steps } = template;
  if (!isValidCategory(category)) {
    throw new Error(`Categoria inválida no modelo ${template.id}`);
  }

  return {
    ...withBlockIds(template),
    category,
    steps: steps.map((step, i) => ({
      id: `st-${i + 1}`,
      ...step,
      ...(category === 'checklist' ? { checked: false } : {}),
    })),
  };
});

function exampleBlocks<T extends BlockSource & { category: string; status: string; title: string }>(row: T) {
  const { category, status } = row;
  if (!isValidCategory(category) || !isValidStatus(status)) {
    throw new Error('Categoria ou status inválido no exemplo ' + row.title);
  }
  return { ...withBlockIds(row), category, status };
}

export const SEED_DOCUMENTS: ProcedureDocument[] = examples.map((example) => {
  const { currentSummary, ...fields } = exampleBlocks(example);
  const doc: ProcedureDocument = {
    ...fields,
    history: example.history.map((revision) => exampleBlocks(revision)),
  };
  // O histórico arquivado contém diferenças que devem ser mantidas.
  if (doc.status === 'Arquivado') return doc;
  if (!currentSummary) throw new Error('Resumo da revisão ausente para ' + doc.id);
  const current = createSnapshot(doc, currentSummary, doc.status === 'Publicado');
  return { ...doc, history: [current, ...doc.history] };
});

export const DEMO_PCM_SNAPSHOT: PcmDiretoSnapshot = {
  source: 'PCM Direto',
  snapshotName: 'pcm-direto-snapshot-2026-12.json',
  exportedAt: '2026-12-19T12:00:00.000Z',
  schemaVersion: 1,
  items: [
    {
      id: 'CHK-MNT-024',
      version: 'v2.1',
      title: 'Checklist: Bomba Centrífuga KSB',
      category: 'checklist',
      originUrl: 'pcm-direto.local/acervo/chk-mnt-024',
      formats: ['MD', 'PDF', 'DOCX'],
      author: 'Acervo PCM Direto',
      safetySummary:
        'Verificar despressurização da sucção e recalque antes de inspecionar o selo mecânico. Requer validação técnica local.',
      params: [
        { id: 'pm-1', label: 'Tag do ativo', value: 'BMB-UTL-04' },
        { id: 'pm-2', label: 'Vazão nominal', value: '60 m³/h' },
        { id: 'pm-3', label: 'Rotação', value: '1.750 rpm' },
        { id: 'pm-4', label: 'Origem', value: 'PCM Direto' },
      ],
      safetyItems: [
        {
          id: 'sm-1',
          label: 'EPIs obrigatórios',
          text: 'Óculos de proteção, luvas nitrílicas e calçado impermeável.',
        },
      ],
      steps: [
        {
          id: 'pcm24-1',
          title: 'Verificar ruído e aquecimento nos mancais de rolamento',
          detail: 'Temperatura máxima esperada: 70 °C em regime contínuo.',
          checked: false,
        },
        {
          id: 'pcm24-2',
          title: 'Inspecionar selo mecânico e gaxetas quanto a vazamento',
          detail: 'Qualquer gotejamento contínuo exige bloqueio e registro para revisão.',
          checked: false,
        },
      ],
    },
    {
      id: 'PROC-SEG-015',
      version: 'v1.0',
      title: 'Bloqueio e Etiquetagem: Subestação 13.8kV',
      category: 'seguranca',
      originUrl: 'pcm-direto.local/acervo/proc-seg-015',
      formats: ['MD', 'PDF'],
      author: 'Acervo PCM Direto',
      safetySummary:
        'Média tensão (13,8 kV). Conteúdo demonstrativo importado; proibido uso em campo sem validação formal por engenheiro eletricista habilitado.',
      params: [
        { id: 'pm-1', label: 'Tensão nominal', value: '13,8 kV' },
        { id: 'pm-2', label: 'Cubículo', value: 'SE-PRI-01' },
        { id: 'pm-3', label: 'Aterramento', value: 'Temporário obrigatório' },
        { id: 'pm-4', label: 'Origem', value: 'PCM Direto' },
      ],
      safetyItems: [
        {
          id: 'sm-1',
          label: 'EPIs obrigatórios',
          text: 'Conjunto arco elétrico classe compatível, luva isolante classe 2 e bastão de salvamento.',
        },
      ],
      steps: [
        {
          id: 'pcm15-1',
          title: 'Abrir disjuntor de média tensão e extrair para posição teste/extraído',
          detail: 'Exige autorização formal de operação e comunicação em rádio dedicado.',
        },
        {
          id: 'pcm15-2',
          title: 'Detectar ausência de tensão e instalar conjunto de aterramento temporário',
          detail: 'Usar detector compatível com 13,8 kV testado antes e após a verificação.',
        },
      ],
    },
    {
      id: 'PROC-EQP-042',
      version: 'v1.0',
      title: 'Ficha de Equipamento: Compressor GA-37',
      category: 'ficha',
      originUrl: 'pcm-direto.local/acervo/proc-eqp-042',
      formats: ['MD', 'PDF', 'DOCX'],
      author: 'Acervo PCM Direto',
      safetySummary:
        'Cópia externa referente ao mesmo código já existente localmente (PROC-EQP-042).',
      params: [
        { id: 'pm-1', label: 'Tag do ativo', value: 'CMP-UTL-02' },
        { id: 'pm-2', label: 'Pressão de trabalho', value: '7,5 bar' },
        { id: 'pm-3', label: 'Potência nominal', value: '37 kW' },
        { id: 'pm-4', label: 'Origem', value: 'PCM Direto' },
      ],
      safetyItems: [
        {
          id: 'sm-1',
          label: 'EPIs obrigatórios',
          text: 'Protetor auricular e óculos de proteção.',
        },
      ],
      steps: [
        {
          id: 'pcm42-1',
          title: 'Verificar pressostato e válvula de segurança calibrada',
          detail: 'Registro oriundo do snapshot PCM Direto para comparação de conflito.',
        },
      ],
    },
  ],
};
