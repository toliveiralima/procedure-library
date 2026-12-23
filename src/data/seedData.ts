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

export const SEED_TEMPLATES: ProcedureTemplate[] = catalog.map((template) => {
  const { category, params, safetyItems, steps } = template;
  if (category !== 'ficha' && category !== 'checklist' && category !== 'seguranca') {
    throw new Error(`Categoria inválida no modelo ${template.id}`);
  }

  return {
    ...template,
    category,
    params: params.map((param, i) => ({ id: `p-${i + 1}`, ...param })),
    safetyItems: safetyItems.map((item, i) => ({ id: `s-${i + 1}`, ...item })),
    steps: steps.map((step, i) => ({
      id: `st-${i + 1}`,
      ...step,
      ...(category === 'checklist' ? { checked: false } : {}),
    })),
  };
});

const exampleDocuments: ProcedureDocument[] = [
  {
    id: 'PROC-EQP-042',
    category: 'ficha',
    status: 'Publicado',
    version: 'v1.0',
    title: 'Ficha de Equipamento: Compressor Parafuso Atlas Copco GA-37',
    author: 'Carlos Mendes (Manutenção)',
    originTemplate: 'MOD-EQP-01',
    createdAt: '2026-12-10T10:00:00.000Z',
    updatedAt: '2026-12-18T16:30:00.000Z',
    revisionToken: 1,
    isDemoData: true,
    safetySummary:
      'Todo procedimento com energia elétrica, ar comprimido ou bloqueio (LOTO) deve ser validado por responsável técnico qualificado.',
    params: [
      { id: 'p-1', label: 'Tag do ativo', value: 'CMP-UTL-02' },
      { id: 'p-2', label: 'Pressão de trabalho', value: '7,5 bar (máx. 8,5)' },
      { id: 'p-3', label: 'Potência nominal', value: '37 kW · 380V' },
      { id: 'p-4', label: 'Localização', value: 'Casa de Utilidades B' },
    ],
    safetyItems: [
      {
        id: 's-1',
        label: 'EPIs obrigatórios',
        text: 'Protetor auricular (nível 82 dB), óculos de proteção e calçado de segurança.',
      },
      {
        id: 's-2',
        label: 'Riscos mapeados',
        text: 'Ruído contínuo, superfície quente (> 85 °C no separador de óleo) e energia pneumática residual.',
      },
      {
        id: 's-3',
        label: 'Referência',
        text: 'Manual do fabricante GA-37 e procedimento PROC-SEG-007 (LOTO).',
      },
    ],
    steps: [
      {
        id: 'eqp42-1',
        title: 'Etapa 1 — Verificar painel Elektronikon e temperatura do elemento',
        detail:
          'Confirmar temperatura de descarga entre 72 °C e 95 °C em regime estável. Registrar horas totais e horas em carga.',
      },
      {
        id: 'eqp42-2',
        title: 'Etapa 2 — Inspecionar visor de nível de óleo lubrificante',
        detail:
          'Com o compressor parado há 10 minutos, o nível deve permanecer na faixa verde do visor. Nunca abrir o bujão sob pressão.',
      },
      {
        id: 'eqp42-3',
        title: 'Etapa 3 — Testar drenagem automática de condensado',
        detail:
          'Acionar o botão de teste do dreno eletrônico por 3 segundos e confirmar descarga desobstruída para o separador água/óleo.',
      },
    ],
    history: [],
  },
  {
    id: 'CHK-MNT-019',
    category: 'checklist',
    status: 'Em revisão',
    version: 'v1.1-rev',
    title: 'Checklist de Manutenção: Torno CNC Romi GL-240',
    author: 'Marina Silva (Processos)',
    originTemplate: 'MOD-CHK-02',
    createdAt: '2026-12-04T09:15:00.000Z',
    updatedAt: '2026-12-19T14:20:00.000Z',
    revisionToken: 2,
    isDemoData: true,
    safetySummary:
      'Acionar parada de emergência e verificar pressão hidráulica zero antes de abrir a porta de proteção do cabeçote. Conteúdo não gerado por IA; requer validação de responsável técnico qualificado.',
    params: [
      { id: 'p-1', label: 'Tag do ativo', value: 'CNC-USN-04' },
      { id: 'p-2', label: 'Rotação máxima', value: '4.500 rpm' },
      { id: 'p-3', label: 'Comando', value: 'Fanuc 0i-TF' },
      { id: 'p-4', label: 'Localização', value: 'Célula de Usinagem 1' },
    ],
    safetyItems: [
      {
        id: 's-1',
        label: 'EPIs obrigatórios',
        text: 'Óculos de proteção, calçado de segurança e avental resistente a fluido de corte.',
      },
      {
        id: 's-2',
        label: 'Riscos mapeados',
        text: 'Partida acidental do eixo-árvore, projeção de cavacos e contato com fluido solúvel.',
      },
      {
        id: 's-3',
        label: 'Referência',
        text: 'Manual Romi GL-240 cap. 4 e procedimento PROC-SEG-007.',
      },
    ],
    steps: [
      {
        id: 'chk19-1',
        title: 'Desenergizar chave geral e aguardar parada total do eixo-árvore',
        detail: 'Pré-requisito: confirmar bloqueio de energia antes da inspeção interna.',
        checked: true,
      },
      {
        id: 'chk19-2',
        title: 'Medir concentração do fluido refrigerante com refratômetro (faixa 6%–8%)',
        detail: 'Pré-requisito: refratômetro calibrado e luvas nitrílicas · Referência: Manual Romi cap. 4.',
        checked: true,
      },
      {
        id: 'chk19-3',
        title: 'Testar intertravamento da porta frontal e botão de emergência',
        detail: 'Risco: partida acidental · Critério: eixo-árvore deve travar imediatamente ao abrir a porta.',
        checked: false,
      },
    ],
    history: [
      {
        version: 'v1.0',
        status: 'Publicado',
        title: 'Checklist de Manutenção: Torno CNC Romi GL-240',
        author: 'Marcos Silva',
        category: 'checklist',
        updatedAt: '2026-12-04T09:15:00.000Z',
        safetySummary:
          'Verificar parada total antes da inspeção visual do equipamento.',
        params: [
          { id: 'p-1', label: 'Tag do ativo', value: 'CNC-USN-04' },
          { id: 'p-2', label: 'Rotação máxima', value: '4.500 rpm' },
          { id: 'p-3', label: 'Comando', value: 'Fanuc 0i-TF' },
          { id: 'p-4', label: 'Localização', value: 'Célula de Usinagem 1' },
        ],
        safetyItems: [
          {
            id: 's-1',
            label: 'EPIs obrigatórios',
            text: 'Óculos de proteção e calçado de segurança.',
          },
        ],
        steps: [
          {
            id: 'chk19-1',
            title: 'Desenergizar chave geral e aguardar parada total do eixo-árvore',
            detail: 'Pré-requisito: confirmar bloqueio de energia antes da inspeção interna.',
            checked: false,
          },
          {
            id: 'chk19-2',
            title: 'Verificar nível do fluido refrigerante visualmente no visor',
            detail: 'Checagem visual preliminar de nível no reservatório.',
            checked: false,
          },
        ],
        changeSummary: 'Publicação inicial local a partir do modelo Checklist de Manutenção.',
        immutable: true,
      },
    ],
  },
  {
    id: 'PROC-SEG-007',
    category: 'seguranca',
    status: 'Publicado',
    version: 'v2.0',
    title: 'Bloqueio e Etiquetagem (LOTO) — Painel 440V',
    author: 'Roberto Alves (Segurança)',
    originTemplate: 'MOD-SEG-01',
    createdAt: '2026-11-15T08:00:00.000Z',
    updatedAt: '2026-12-12T11:45:00.000Z',
    revisionToken: 2,
    isDemoData: true,
    safetySummary:
      'Isolamento de energias perigosas em painel trifásico 440V. Exige profissional habilitado NR-10 e validação local por responsável técnico.',
    params: [
      { id: 'p-1', label: 'Tensão nominal', value: '440V Trifásico' },
      { id: 'p-2', label: 'Disjuntor geral', value: 'QDG-B-01' },
      { id: 'p-3', label: 'Energia residual', value: 'Banco de capacitores (5 min)' },
      { id: 'p-4', label: 'Localização', value: 'Subestação Secundária B' },
    ],
    safetyItems: [
      {
        id: 's-1',
        label: 'EPIs obrigatórios',
        text: 'Vestimenta antichama ATPV 8 cal/cm², luva isolante classe 0 e viseira arco elétrico.',
      },
      {
        id: 's-2',
        label: 'Riscos mapeados',
        text: 'Choque elétrico, arco elétrico e energização inadvertida por terceiros.',
      },
      {
        id: 's-3',
        label: 'Referência',
        text: 'NR-10 e procedimento interno de isolamento de energias perigosas.',
      },
    ],
    steps: [
      {
        id: 'seg07-1',
        title: 'Etapa 1 — Desligar carga e seccionar disjuntor principal QDG-B-01',
        detail: 'Confirmar ausência de corrente na carga antes da abertura da seccionadora.',
      },
      {
        id: 'seg07-2',
        title: 'Etapa 2 — Aplicar cadeado individual, garra múltipla e etiqueta datada',
        detail: 'Cada integrante da equipe deve instalar seu próprio cadeado e etiqueta nominal.',
      },
      {
        id: 'seg07-3',
        title: 'Etapa 3 — Realizar teste de tensão zero (regra: testar-medir-testar)',
        detail:
          'Validar multímetro CAT IV em fonte conhecida antes e depois da medição no barramento.',
      },
    ],
    history: [
      {
        version: 'v1.0',
        status: 'Publicado',
        title: 'Bloqueio e Etiquetagem (LOTO) — Painel 440V',
        author: 'Roberto Alves (Segurança)',
        category: 'seguranca',
        updatedAt: '2026-11-15T08:00:00.000Z',
        safetySummary: 'Isolamento de energias perigosas em painel trifásico 440V.',
        params: [
          { id: 'p-1', label: 'Tensão nominal', value: '440V Trifásico' },
          { id: 'p-2', label: 'Disjuntor geral', value: 'QDG-B-01' },
          { id: 'p-3', label: 'Energia residual', value: 'N/A' },
          { id: 'p-4', label: 'Localização', value: 'Subestação Secundária B' },
        ],
        safetyItems: [
          {
            id: 's-1',
            label: 'EPIs obrigatórios',
            text: 'Luva isolante classe 0 e óculos de proteção.',
          },
        ],
        steps: [
          {
            id: 'seg07-1',
            title: 'Etapa 1 — Desligar carga e seccionar disjuntor principal QDG-B-01',
            detail: 'Confirmar ausência de corrente na carga antes da abertura da seccionadora.',
          },
          {
            id: 'seg07-2',
            title: 'Etapa 2 — Aplicar cadeado individual e etiqueta datada',
            detail: 'Instalar cadeado individual no ponto de bloqueio.',
          },
        ],
        changeSummary: 'Publicação inicial local de bloqueio LOTO.',
        immutable: true,
      },
    ],
  },
  {
    id: 'CHK-INS-031',
    category: 'checklist',
    status: 'Rascunho',
    version: 'v1.2-draft',
    title: 'Checklist Pré-Turno: Empilhadeira Elétrica 2,5t',
    author: 'Ana Paula Costa (Logística)',
    originTemplate: 'MOD-CHK-02',
    createdAt: '2026-12-08T08:30:00.000Z',
    updatedAt: '2026-12-19T10:10:00.000Z',
    revisionToken: 2,
    isDemoData: true,
    safetySummary:
      'Inspeção pré-turno obrigatória antes da movimentação de cargas. Conteúdo demonstrativo; requer validação de responsável técnico qualificado.',
    params: [
      { id: 'p-1', label: 'Tag do ativo', value: 'EMP-LOG-09' },
      { id: 'p-2', label: 'Capacidade nominal', value: '2.500 kg' },
      { id: 'p-3', label: 'Bateria', value: '48V · Lítio' },
      { id: 'p-4', label: 'Localização', value: 'Armazém Central' },
    ],
    safetyItems: [
      {
        id: 's-1',
        label: 'EPIs obrigatórios',
        text: 'Colete refletivo, calçado com biqueira e cinto de segurança retrátil.',
      },
      {
        id: 's-2',
        label: 'Riscos mapeados',
        text: 'Tombamento lateral, atropelamento em corredor estreito e falha de freio.',
      },
      {
        id: 's-3',
        label: 'Referência',
        text: 'NR-11 e manual do operador.',
      },
    ],
    steps: [
      {
        id: 'ins31-1',
        title: 'Item 1 — Verificar carga da bateria (mín. 30%) e ausência de alertas no visor',
        detail: 'Não iniciar turno com falha ativa de tração ou elevação.',
        checked: false,
      },
      {
        id: 'ins31-2',
        title: 'Item 2 — Testar buzina, giroflex, faróis e freio de estacionamento',
        detail: 'Confirmar acionamento imediato antes de retirar o equipamento da doca.',
        checked: false,
      },
      {
        id: 'ins31-3',
        title: 'Item 3 — Inspecionar estado dos garfos, correntes e vazamentos hidráulicos',
        detail: 'Adicionado na revisão v1.2-draft: verificar trincas na base do garfo.',
        checked: false,
      },
    ],
    history: [
      {
        version: 'v1.1',
        status: 'Publicado',
        title: 'Checklist Pré-Turno: Empilhadeira Elétrica 2,5t',
        author: 'Carlos Lima',
        category: 'checklist',
        updatedAt: '2026-12-08T08:30:00.000Z',
        safetySummary: 'Inspeção pré-turno básica antes da movimentação de cargas.',
        params: [
          { id: 'p-1', label: 'Tag do ativo', value: 'EMP-LOG-09' },
          { id: 'p-2', label: 'Capacidade nominal', value: '2.500 kg' },
          { id: 'p-3', label: 'Bateria', value: '48V · Lítio' },
          { id: 'p-4', label: 'Localização', value: 'Armazém Central' },
        ],
        safetyItems: [
          {
            id: 's-1',
            label: 'EPIs obrigatórios',
            text: 'Colete refletivo e calçado com biqueira.',
          },
        ],
        steps: [
          {
            id: 'ins31-1',
            title: 'Item 1 — Verificar carga da bateria (mín. 20%)',
            detail: 'Não iniciar turno com bateria abaixo do mínimo.',
            checked: false,
          },
          {
            id: 'ins31-2',
            title: 'Item 2 — Testar buzina, giroflex, faróis e freio de estacionamento',
            detail: 'Confirmar acionamento imediato antes de retirar o equipamento da doca.',
            checked: false,
          },
        ],
        changeSummary: 'Versão publicada anterior.',
        immutable: true,
      },
    ],
  },
  {
    id: 'PROC-EQP-011',
    category: 'ficha',
    status: 'Arquivado',
    version: 'v0.9',
    title: 'Ficha de Equipamento: Bomba Centrífuga KSB Meganorm',
    author: 'Acervo PCM Direto (Importado)',
    originTemplate: 'PCM-DIRETO-XML',
    originUrl: 'pcm-direto.local/acervo/proc-eqp-011',
    subtitle: 'Importado de PCM Direto · Arquivado (substituído por PROC-EQP-042)',
    createdAt: '2026-11-04T12:00:00.000Z',
    updatedAt: '2026-11-04T12:00:00.000Z',
    revisionToken: 1,
    isDemoData: true,
    safetySummary:
      'Documento arquivado apenas para consulta histórica; não utilizar em campo sem revisão técnica qualificada.',
    params: [
      { id: 'p-1', label: 'Tag do ativo', value: 'BMB-RES-01' },
      { id: 'p-2', label: 'Vazão nominal', value: '45 m³/h' },
      { id: 'p-3', label: 'Altura manométrica', value: '32 mca' },
      { id: 'p-4', label: 'Status no acervo', value: 'Arquivado (substituído)' },
    ],
    safetyItems: [
      {
        id: 's-1',
        label: 'EPIs obrigatórios',
        text: 'Óculos de proteção, luvas nitrílicas e calçado impermeável.',
      },
      {
        id: 's-2',
        label: 'Riscos mapeados',
        text: 'Vazamento de fluido sob pressão e eixo rotativo exposto caso sem proteção.',
      },
      {
        id: 's-3',
        label: 'Referência',
        text: 'Registro legado PCM Direto #11 — substituído por PROC-EQP-042.',
      },
    ],
    steps: [
      {
        id: 'eqp11-1',
        title: 'Etapa 1 — Inspecionar selo mecânico quanto a gotejamento',
        detail:
          'Documento arquivado apenas para consulta histórica; não utilizar em campo sem revisão.',
      },
    ],
    history: [
      {
        version: 'v0.9',
        status: 'Arquivado',
        title: 'Ficha de Equipamento: Bomba Centrífuga KSB Meganorm',
        author: 'Acervo PCM Direto (Importado)',
        category: 'ficha',
        updatedAt: '2026-11-04T12:00:00.000Z',
        safetySummary:
          'Documento arquivado apenas para consulta histórica; não utilizar em campo sem revisão técnica qualificada.',
        params: [
          { id: 'p-1', label: 'Tag do ativo', value: 'BMB-RES-01' },
          { id: 'p-2', label: 'Vazão nominal', value: '45 m³/h' },
          { id: 'p-3', label: 'Altura manométrica', value: '32 mca' },
          { id: 'p-4', label: 'Status no acervo', value: 'Arquivado (substituído)' },
        ],
        safetyItems: [
          {
            id: 's-1',
            label: 'EPIs obrigatórios',
            text: 'Óculos de proteção, luvas nitrílicas e calçado impermeável.',
          },
        ],
        steps: [
          {
            id: 'eqp11-1',
            title: 'Etapa 1 — Inspecionar selo mecânico quanto a gotejamento',
            detail:
              'Documento arquivado apenas para consulta histórica; não utilizar em campo sem revisão.',
          },
        ],
        changeSummary: 'Importado do acervo legado PCM Direto e arquivado.',
        immutable: true,
      },
    ],
  },
];

const currentRevisionSummaries = new Map([
  ['PROC-EQP-042', 'Publicação inicial local a partir do modelo Ficha de Equipamento.'],
  ['CHK-MNT-019', 'Adicionada medição com refratômetro e bloqueio da porta.'],
  ['PROC-SEG-007', 'Atualização de EPI antichama e inclusão de espera de 5 min para capacitores.'],
  ['CHK-INS-031', 'Incluído item de inspeção estrutural dos garfos e correntes.'],
]);

export const SEED_DOCUMENTS: ProcedureDocument[] = exampleDocuments.map((doc) => {
  // Archived imports keep their original history, including differences in safety items.
  if (doc.status === 'Arquivado') return doc;

  const summary = currentRevisionSummaries.get(doc.id);
  if (!summary) throw new Error('Resumo da revisão ausente para ' + doc.id);

  const current = createSnapshot(doc, summary, doc.status === 'Publicado');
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
