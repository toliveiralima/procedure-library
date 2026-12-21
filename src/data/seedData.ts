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

export const SEED_TEMPLATES: ProcedureTemplate[] = [
  {
    id: 'MOD-EQP-01',
    codePrefix: 'PROC-EQP',
    category: 'ficha',
    title: 'Ficha de Equipamento',
    description:
      'Inclui identificação nominal, bloco obrigatório de segurança/EPIs e etapas sequenciais de inspeção.',
    blockLabel: '3 blocos padrão',
    safetySummary:
      'Desenergizar e despressurizar o equipamento antes de inspeções internas. Conteúdo demonstrativo; requer validação de responsável técnico qualificado.',
    params: [
      { id: 'p-1', label: 'Tag do ativo', value: 'EQP-XXX-00' },
      { id: 'p-2', label: 'Parâmetro nominal', value: 'A definir' },
      { id: 'p-3', label: 'Potência / Tensão', value: 'A definir' },
      { id: 'p-4', label: 'Localização', value: 'A definir' },
    ],
    safetyItems: [
      {
        id: 's-1',
        label: 'EPIs obrigatórios',
        text: 'Óculos de proteção, calçado de segurança e protetor auricular conforme avaliação da área.',
      },
      {
        id: 's-2',
        label: 'Riscos mapeados',
        text: 'Superfícies quentes, energia residual e partes móveis.',
      },
      {
        id: 's-3',
        label: 'Referência',
        text: 'Manual do fabricante e procedimento PROC-SEG-007 (LOTO).',
      },
    ],
    steps: [
      {
        id: 'st-1',
        title: 'Identificar placa nominal e estado geral do ativo',
        detail: 'Conferir tag física, integridade das proteções mecânicas e vazamentos aparentes.',
      },
      {
        id: 'st-2',
        title: 'Verificar instrumentos e parâmetros de operação',
        detail: 'Registrar pressões, temperaturas ou vibrações dentro da faixa recomendada pelo fabricante.',
      },
      {
        id: 'st-3',
        title: 'Confirmar condições de parada segura e limpeza',
        detail: 'Registrar pendências técnicas para revisão antes do retorno à operação.',
      },
    ],
  },
  {
    id: 'MOD-CHK-02',
    codePrefix: 'CHK-MNT',
    category: 'checklist',
    title: 'Checklist de Manutenção',
    description:
      'Estrutura com itens verificáveis, pré-requisitos, riscos mapeados e critérios de aceitação.',
    blockLabel: '3 blocos padrão',
    safetySummary:
      'Acionar parada de emergência e confirmar ausência de energia antes de intervenções. Conteúdo não gerado por IA; requer validação de responsável técnico qualificado.',
    params: [
      { id: 'p-1', label: 'Tag do ativo', value: 'MNT-XXX-00' },
      { id: 'p-2', label: 'Periodicidade', value: 'Pré-turno / Semanal' },
      { id: 'p-3', label: 'Sistema / Linha', value: 'A definir' },
      { id: 'p-4', label: 'Localização', value: 'A definir' },
    ],
    safetyItems: [
      {
        id: 's-1',
        label: 'EPIs obrigatórios',
        text: 'Óculos de proteção, calçado de segurança e luvas adequadas ao risco mecânico ou químico.',
      },
      {
        id: 's-2',
        label: 'Riscos mapeados',
        text: 'Partida acidental, projeção de partículas e contato com fluidos.',
      },
      {
        id: 's-3',
        label: 'Referência',
        text: 'Manual de manutenção do equipamento e normas internas de segurança.',
      },
    ],
    steps: [
      {
        id: 'st-1',
        title: 'Conferir níveis de lubrificação e fluidos operacionais',
        detail: 'Pré-requisito: equipamento nivelado · Critério: dentro da faixa recomendada.',
        checked: false,
      },
      {
        id: 'st-2',
        title: 'Testar intertravamentos de segurança e botão de emergência',
        detail: 'Risco: partida acidental · Critério: parada imediata ao acionar proteção.',
        checked: false,
      },
    ],
  },
  {
    id: 'MOD-SEG-01',
    codePrefix: 'PROC-SEG',
    category: 'seguranca',
    title: 'Bloqueio e Etiquetagem (LOTO)',
    description:
      'Modelo dedicado a isolamento de energias perigosas com verificação de tensão zero e registro de responsável técnico.',
    blockLabel: 'Revisão técnica',
    safetySummary:
      'Procedimento crítico de isolamento de energias perigosas. Exige revisão obrigatória por profissional habilitado (NR-10 / NR-12) antes de qualquer uso real.',
    params: [
      { id: 'p-1', label: 'Tensão / Energia', value: 'A definir' },
      { id: 'p-2', label: 'Ponto de bloqueio', value: 'A definir' },
      { id: 'p-3', label: 'Energia residual', value: 'Descarregar / Aguardar' },
      { id: 'p-4', label: 'Localização', value: 'A definir' },
    ],
    safetyItems: [
      {
        id: 's-1',
        label: 'EPIs obrigatórios',
        text: 'Vestimenta antichama, luva isolante compatível com a classe de tensão e proteção facial.',
      },
      {
        id: 's-2',
        label: 'Riscos mapeados',
        text: 'Choque elétrico, arco elétrico e energização inadvertida por terceiros.',
      },
      {
        id: 's-3',
        label: 'Referência',
        text: 'NR-10, NR-12 e diretriz interna de bloqueio e etiquetagem.',
      },
    ],
    steps: [
      {
        id: 'st-1',
        title: 'Desligar carga e isolar fonte principal de energia',
        detail: 'Confirmar ausência de carga antes da abertura do dispositivo seccionador.',
      },
      {
        id: 'st-2',
        title: 'Aplicar cadeado individual, garra múltipla e etiqueta datada',
        detail: 'Cada integrante da equipe deve instalar seu próprio cadeado e etiqueta nominal.',
      },
      {
        id: 'st-3',
        title: 'Realizar teste de energia zero (testar-medir-testar)',
        detail: 'Validar instrumento CAT IV em fonte conhecida antes e após a medição.',
      },
    ],
  },
  {
    id: 'MOD-POP-01',
    codePrefix: 'POP',
    category: 'ficha',
    title: 'Procedimento Operacional Padrão (POP)',
    description:
      'Estrutura genérica editável para padronizar objetivo, escopo, responsabilidades, recursos e sequência de execução.',
    blockLabel: 'Estrutura POP',
    safetySummary:
      'Modelo estrutural genérico sem parâmetros operacionais predefinidos. Exige preenchimento e validação formal por responsável técnico antes do uso.',
    params: [
      { id: 'p-1', label: 'Área / Processo', value: 'A definir' },
      { id: 'p-2', label: 'Aplicabilidade', value: 'A definir' },
      { id: 'p-3', label: 'Responsável pela execução', value: 'A definir' },
      { id: 'p-4', label: 'Periodicidade de revisão', value: 'A definir' },
    ],
    safetyItems: [
      {
        id: 's-1',
        label: 'EPIs e proteções',
        text: 'Definir conforme análise de risco da atividade e normas internas.',
      },
      {
        id: 's-2',
        label: 'Riscos envolvidos',
        text: 'Mapear riscos físicos, químicos, ergonômicos ou de energia antes da liberação.',
      },
    ],
    steps: [
      {
        id: 'st-1',
        title: 'Preparação e verificação de pré-requisitos',
        detail: 'Descrever ferramentas, materiais, liberações e condições iniciais.',
      },
      {
        id: 'st-2',
        title: 'Execução da sequência operacional',
        detail: 'Detalhar cada etapa com critério objetivo de verificação.',
      },
      {
        id: 'st-3',
        title: 'Encerramento e registro',
        detail: 'Descrever condições de entrega, organização do local e registros obrigatórios.',
      },
    ],
  },
  {
    id: 'MOD-IT-01',
    codePrefix: 'IT',
    category: 'ficha',
    title: 'Instrução de Trabalho (IT)',
    description:
      'Modelo enxuto para detalhar uma tarefa específica com materiais, passos diretos e critérios de qualidade.',
    blockLabel: 'Estrutura IT',
    safetySummary:
      'Esqueleto editável. Inserir somente parâmetros confirmados em manual técnico ou engenharia interna e validar antes da aplicação.',
    params: [
      { id: 'p-1', label: 'Posto / Equipamento', value: 'A definir' },
      { id: 'p-2', label: 'Ferramentas necessárias', value: 'A definir' },
      { id: 'p-3', label: 'Referência técnica', value: 'A definir' },
    ],
    safetyItems: [
      {
        id: 's-1',
        label: 'Cuidados obrigatórios',
        text: 'Registrar EPIs, bloqueios e advertências aplicáveis à tarefa.',
      },
    ],
    steps: [
      {
        id: 'st-1',
        title: 'Confirmar condição segura e insumos',
        detail: 'Descrever o que checar antes de iniciar a tarefa.',
      },
      {
        id: 'st-2',
        title: 'Executar ação principal',
        detail: 'Detalhar passo a passo com linguagem direta e inequívoca.',
      },
      {
        id: 'st-3',
        title: 'Validar resultado',
        detail: 'Informar o critério de aceitação e o encaminhamento em caso de desvio.',
      },
    ],
  },
  {
    id: 'MOD-INS-01',
    codePrefix: 'INS',
    category: 'checklist',
    title: 'Inspeção Técnica',
    description:
      'Lista verificável para inspeções visuais, funcionais ou dimensionais com espaço para observações.',
    blockLabel: 'Checklist editável',
    safetySummary:
      'Modelo genérico de inspeção. Definir pontos de parada segura, riscos e tolerâncias oficiais do fabricante antes de ir a campo.',
    params: [
      { id: 'p-1', label: 'Tag / Ativo', value: 'A definir' },
      { id: 'p-2', label: 'Tipo de inspeção', value: 'Visual / Funcional' },
      { id: 'p-3', label: 'Frequência', value: 'A definir' },
    ],
    safetyItems: [
      {
        id: 's-1',
        label: 'Condição de acesso',
        text: 'Confirmar se a inspeção ocorre em operação protegida ou com ativo parado/bloqueado.',
      },
    ],
    steps: [
      {
        id: 'st-1',
        title: 'Verificar integridade externa e proteções',
        detail: 'Critério: preencher conforme padrão aplicável.',
        checked: false,
      },
      {
        id: 'st-2',
        title: 'Verificar ruídos, folgas ou vazamentos anormais',
        detail: 'Registrar localização e gravidade de qualquer anomalia.',
        checked: false,
      },
      {
        id: 'st-3',
        title: 'Consolidar pendências e recomendação',
        detail: 'Indicar se o ativo segue liberado ou requer intervenção programada.',
        checked: false,
      },
    ],
  },
  {
    id: 'MOD-LUB-01',
    codePrefix: 'LUB',
    category: 'checklist',
    title: 'Plano / Rota de Lubrificação',
    description:
      'Esqueleto para registrar pontos de lubrificação, tipo de lubrificante, método e frequência definidos pelo fabricante.',
    blockLabel: 'Checklist editável',
    safetySummary:
      'Não contém especificações de óleo, graxa, volume ou intervalo. Preencher exclusivamente a partir do manual do equipamento.',
    params: [
      { id: 'p-1', label: 'Equipamento / Linha', value: 'A definir' },
      { id: 'p-2', label: 'Lubrificante homologado', value: 'A definir' },
      { id: 'p-3', label: 'Método / Aplicador', value: 'A definir' },
      { id: 'p-4', label: 'Periodicidade', value: 'A definir' },
    ],
    safetyItems: [
      {
        id: 's-1',
        label: 'EPIs e risco químico',
        text: 'Consultar FISPQ/FDS do produto homologado e descartar resíduos conforme procedimento ambiental.',
      },
    ],
    steps: [
      {
        id: 'st-1',
        title: 'Preparar ponto e identificar bico/reservatório correto',
        detail: 'Limpar externamente antes da aplicação para evitar contaminação.',
        checked: false,
      },
      {
        id: 'st-2',
        title: 'Aplicar lubrificante homologado conforme especificação',
        detail: 'Registrar quantidade/nível efetivamente verificado.',
        checked: false,
      },
    ],
  },
  {
    id: 'MOD-PM-01',
    codePrefix: 'PM',
    category: 'checklist',
    title: 'Manutenção Preventiva',
    description:
      'Roteiro editável para manutenção preventiva periódica com pré-requisitos, verificação de componentes e liberação.',
    blockLabel: 'Checklist editável',
    safetySummary:
      'Modelo sem parâmetros técnicos fixos. Exige revisão do PCM/manutenção e validação de isolamento de energias antes da execução.',
    params: [
      { id: 'p-1', label: 'Tag / Sistema', value: 'A definir' },
      { id: 'p-2', label: 'Plano / Frequência', value: 'A definir' },
      { id: 'p-3', label: 'Tempo estimado', value: 'A definir' },
      { id: 'p-4', label: 'Especialidade', value: 'A definir' },
    ],
    safetyItems: [
      {
        id: 's-1',
        label: 'Isolamento de energias',
        text: 'Referenciar o procedimento de bloqueio/etiquetagem (LOTO) aplicável ao ativo.',
      },
    ],
    steps: [
      {
        id: 'st-1',
        title: 'Confirmar liberação, peças e bloqueio seguro',
        detail: 'Garantir disponibilidade de materiais antes de iniciar a parada.',
        checked: false,
      },
      {
        id: 'st-2',
        title: 'Executar inspeções, ajustes ou substituições previstas',
        detail: 'Detalhar critérios oficiais do fabricante ou plano interno.',
        checked: false,
      },
      {
        id: 'st-3',
        title: 'Realizar teste funcional e encerramento',
        detail: 'Registrar observações, pendências e confirmação de recolocação das proteções.',
        checked: false,
      },
    ],
  },
  {
    id: 'MOD-DIA-01',
    codePrefix: 'DIA',
    category: 'ficha',
    title: 'Diagnóstico de Falhas',
    description:
      'Guia estruturado para mapear sintoma, verificações iniciais, causas prováveis e ação recomendada.',
    blockLabel: 'Estrutura lógica',
    safetySummary:
      'Modelo genérico de apoio ao diagnóstico. Diagnósticos envolvendo sistemas energizados ou pressurizados exigem profissional habilitado.',
    params: [
      { id: 'p-1', label: 'Equipamento / Subsistema', value: 'A definir' },
      { id: 'p-2', label: 'Sintoma principal', value: 'A definir' },
      { id: 'p-3', label: 'Criticidade', value: 'A definir' },
    ],
    safetyItems: [
      {
        id: 's-1',
        label: 'Limites de intervenção',
        text: 'Descrever quando interromper a análise e acionar equipe especializada.',
      },
    ],
    steps: [
      {
        id: 'st-1',
        title: 'Registrar sintoma e histórico recente',
        detail: 'Coletar alertas, alarmes, condição operacional e intervenções anteriores.',
      },
      {
        id: 'st-2',
        title: 'Executar verificações progressivas',
        detail: 'Listar hipóteses da mais simples para a mais complexa, com evidências esperadas.',
      },
      {
        id: 'st-3',
        title: 'Definir ação de contenção ou encaminhamento',
        detail: 'Registrar causa confirmada (se houver) e recomendação de ação corretiva.',
      },
    ],
  },
  {
    id: 'MOD-LUP-01',
    codePrefix: 'LUP',
    category: 'seguranca',
    title: 'Lição de Um Ponto (LUP)',
    description:
      'Formato objetivo para comunicar um único risco crítico, boa prática ou padrão visual de operação/segurança.',
    blockLabel: 'Comunicação rápida',
    safetySummary:
      'A LUP não substitui procedimentos completos de segurança nem treinamentos obrigatórios. Validar conteúdo com a área técnica responsável.',
    params: [
      { id: 'p-1', label: 'Tema central', value: 'A definir' },
      { id: 'p-2', label: 'Público-alvo', value: 'A definir' },
      { id: 'p-3', label: 'Local de aplicação', value: 'A definir' },
    ],
    safetyItems: [
      {
        id: 's-1',
        label: 'Ponto crítico de atenção',
        text: 'Destacar o erro comum a evitar e a condição correta esperada.',
      },
    ],
    steps: [
      {
        id: 'st-1',
        title: 'Situação incorreta / risco identificado',
        detail: 'Explicar de forma objetiva o que não deve ser feito e o risco associado.',
      },
      {
        id: 'st-2',
        title: 'Condição correta / padrão esperado',
        detail: 'Descrever o procedimento correto de maneira simples e verificável.',
      },
    ],
  },
  {
    id: 'MOD-SET-01',
    codePrefix: 'SET',
    category: 'ficha',
    title: 'Setup e Troca de Formato',
    description:
      'Estrutura para organizar atividades internas/externas, ajustes de mudança de produto e checagem de partida.',
    blockLabel: 'Estrutura setup',
    safetySummary:
      'Modelo editável sem valores de ajuste predefinidos. Inserir somente parâmetros validados pela engenharia de processo.',
    params: [
      { id: 'p-1', label: 'Linha / Máquina', value: 'A definir' },
      { id: 'p-2', label: 'Produto origem / destino', value: 'A definir' },
      { id: 'p-3', label: 'Meta de tempo', value: 'A definir' },
    ],
    safetyItems: [
      {
        id: 's-1',
        label: 'Segurança na troca',
        text: 'Indicar bloqueios necessários durante remoção e montagem de ferramentas ou guias.',
      },
    ],
    steps: [
      {
        id: 'st-1',
        title: 'Atividades externas (antes da parada)',
        detail: 'Separar dispositivos, ferramentas, documentação e insumos previamente.',
      },
      {
        id: 'st-2',
        title: 'Troca e ajustes mecânicos/operacionais',
        detail: 'Registrar ordem segura de desmontagem, limpeza e montagem.',
      },
      {
        id: 'st-3',
        title: 'Verificação inicial e liberação da linha',
        detail: 'Conferir primeiras unidades e confirmar todas as proteções instaladas.',
      },
    ],
  },
  {
    id: 'MOD-TRN-01',
    codePrefix: 'TRN',
    category: 'checklist',
    title: 'Passagem de Turno',
    description:
      'Checklist padronizado para comunicar status dos equipamentos, pendências abertas, riscos ativos e prioridades.',
    blockLabel: 'Checklist de turno',
    safetySummary:
      'Registro informativo de continuidade operacional. Condições inseguras ou bloqueios ativos devem ser comunicados imediatamente ao supervisor.',
    params: [
      { id: 'p-1', label: 'Setor / Área', value: 'A definir' },
      { id: 'p-2', label: 'Turno entregue', value: 'A definir' },
      { id: 'p-3', label: 'Turno recebido', value: 'A definir' },
    ],
    safetyItems: [
      {
        id: 's-1',
        label: 'Avisos críticos de segurança',
        text: 'Listar bloqueios LOTO ativos, áreas isoladas e permissões de trabalho em andamento.',
      },
    ],
    steps: [
      {
        id: 'st-1',
        title: 'Revisar equipamentos em falha ou restrição',
        detail: 'Informar código do ativo, sintoma e status da ordem de serviço.',
        checked: false,
      },
      {
        id: 'st-2',
        title: 'Confirmar pendências prioritárias para o próximo turno',
        detail: 'Alinhar responsáveis, peças pendentes e prazos combinados.',
        checked: false,
      },
    ],
  },
  {
    id: 'MOD-MEL-01',
    codePrefix: 'MEL',
    category: 'ficha',
    title: 'Registro de Melhoria',
    description:
      'Modelo simples para documentar oportunidade de melhoria, situação atual, proposta, risco e resultado esperado.',
    blockLabel: 'Estrutura melhoria',
    safetySummary:
      'Alterações em máquinas, processos ou proteções exigem gestão de mudança e aprovação técnica formal antes da implantação.',
    params: [
      { id: 'p-1', label: 'Área / Ativo', value: 'A definir' },
      { id: 'p-2', label: 'Categoria', value: 'Segurança / Qualidade / Confiabilidade' },
      { id: 'p-3', label: 'Proponente', value: 'A definir' },
    ],
    safetyItems: [
      {
        id: 's-1',
        label: 'Avaliação de risco da mudança',
        text: 'Confirmar se a melhoria introduz novos riscos ou exige atualização de POP/NR.',
      },
    ],
    steps: [
      {
        id: 'st-1',
        title: 'Descrever problema ou oportunidade atual',
        detail: 'Apresentar fatos observados, impacto e evidências disponíveis.',
      },
      {
        id: 'st-2',
        title: 'Detalhar proposta de solução e recursos',
        detail: 'Informar etapas de execução, responsáveis e necessidade de validação técnica.',
      },
      {
        id: 'st-3',
        title: 'Definir critério de acompanhamento',
        detail: 'Registrar como será medido o resultado após implantação.',
      },
    ],
  },
];

export const SEED_DOCUMENTS: ProcedureDocument[] = [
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
    history: [
      {
        version: 'v1.0',
        status: 'Publicado',
        title: 'Ficha de Equipamento: Compressor Parafuso Atlas Copco GA-37',
        author: 'Carlos Mendes (Manutenção)',
        category: 'ficha',
        updatedAt: '2026-12-18T16:30:00.000Z',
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
        changeSummary: 'Publicação inicial local a partir do modelo Ficha de Equipamento.',
        immutable: true,
      },
    ],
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
        version: 'v1.1-rev',
        status: 'Em revisão',
        title: 'Checklist de Manutenção: Torno CNC Romi GL-240',
        author: 'Marina Silva (Processos)',
        category: 'checklist',
        updatedAt: '2026-12-19T14:20:00.000Z',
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
        changeSummary: 'Adicionada medição com refratômetro e bloqueio da porta.',
        immutable: false,
      },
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
        version: 'v2.0',
        status: 'Publicado',
        title: 'Bloqueio e Etiquetagem (LOTO) — Painel 440V',
        author: 'Roberto Alves (Segurança)',
        category: 'seguranca',
        updatedAt: '2026-12-12T11:45:00.000Z',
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
        changeSummary: 'Atualização de EPI antichama e inclusão de espera de 5 min para capacitores.',
        immutable: true,
      },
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
        version: 'v1.2-draft',
        status: 'Rascunho',
        title: 'Checklist Pré-Turno: Empilhadeira Elétrica 2,5t',
        author: 'Ana Paula Costa (Logística)',
        category: 'checklist',
        updatedAt: '2026-12-19T10:10:00.000Z',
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
        changeSummary: 'Incluído item de inspeção estrutural dos garfos e correntes.',
        immutable: false,
      },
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
