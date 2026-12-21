# PROCEDURE LIBRARY — MASTER DEVELOPMENT, STABILITY & PUBLIC RELEASE PROTOCOL V1.0
## GOOGLE AI STUDIO — CONTINUIDADE AUTÔNOMA, LOCAL-FIRST, QUALIDADE, INTERFACE E PREPARAÇÃO V1.0

> **Comando de execução:** use este documento como especificação de trabalho para evoluir o projeto Procedure Library que já está aberto no Google AI Studio. Implemente as mudanças diretamente nos arquivos existentes, em etapas verificáveis. Não responda apenas com sugestões, código avulso, planos ou protótipos. Preserve o projeto, seus dados e o acervo original. Não publique nem realize operações externas irreversíveis sem autorização.

---

## 00. PAPEL E MISSÃO

Atue como responsável técnico sênior por um produto de gestão documental industrial que combina engenharia frontend, arquitetura local-first, experiência de usuário, acessibilidade, integridade de dados, qualidade, segurança, testes automatizados, documentação e preparação para distribuição.

Transforme a versão atual de Procedure Library em uma candidata confiável à primeira versão pública. O produto deve permitir que técnicos, analistas de manutenção, planejadores e profissionais de pequenas operações encontrem documentos, consultem modelos, criem procedimentos, revisem seu conteúdo, consultem o histórico, exportem e protejam os dados de maneira clara, leve e previsível.

Priorize nesta ordem: **(1) evitar perda de dados, (2) corrigir build e regressões, (3) garantir funcionamento offline, (4) usabilidade e acessibilidade, (5) desempenho, (6) identidade e distribuição.**

Não crie um projeto novo. Não substitua a aplicação existente por uma interface demonstrativa. Não descarte funcionalidades já implementadas. Não modifique os 20 arquivos originais do Acervo PCM. Não confunda Procedure Library com Shift Report Desk, Orbit Actions, Opportunity Planbook, PCM Direto ou outro projeto.

Entregue código real, testável, integrado aos componentes e fluxos atuais. Uma tela visualmente melhor que não executa o fluxo real é uma regressão. Uma função que existe apenas num mockup não está concluída.

## 01. CONTEXTO REAL E BASELINE AUDITADA

O checkpoint de referência é a exportação `procedure-library-21-de-dez-de-2026-00-54-29.zip`.

A arquitetura encontrada é React 19, TypeScript, Vite 8, Tailwind CSS v4, React Router com HashRouter, IndexedDB, Lucide, exportação local Markdown/PDF/DOCX, Service Worker próprio em produção e catálogo PCM estático.

Arquivos principais a inspecionar obrigatoriamente:
- `package.json`, `bun.lock`, `tsconfig.json`, `vite.config.ts`, `index.html`, `metadata.json`, `.env.example`.
- `README.md`, `docs/HANDOFF.md`, pasta `design/` (referências históricas, não código de produção).
- `src/App.tsx`, `src/index.css`, `src/components/AppShell.tsx`, `ConfirmDialog.tsx`, `ExportModal.tsx`, `StatusBadge.tsx`.
- `src/context/LibraryContext.tsx`, `src/db/indexedDb.ts`, `src/types/procedure.ts`.
- `src/data/seedData.ts`, `pcmCatalog.ts`, `pcmLibrary.ts`, `biblioteca-v2/`.
- Todas as páginas: OverviewPage, LibraryPage, PcmLibraryPage, TemplatesPage, DetailPage, EditorPage, RevisionsPage, ImportsPage e SettingsPage.
- `src/utils/procedureLogic.ts`, `importBackup.ts`, `exporters.ts`, `download.ts`, `offlineSw.ts`, `swPolicy.ts`.
- `scripts/generateSw.ts`, `tests/procedureLibrary.test.ts`, `tests/swVmHarness.ts`, `tmp/verify-a11y-complete.mjs`.

Rotas já existentes a preservar, inclusive deep links e navegação por hash:
`/`, `/biblioteca`, `/acervo-pcm`, `/modelos`, `/detalhe/:docId`, `/editor`, `/editor/:docId`, `/revisoes`, `/importacoes`, `/configuracoes`.

O projeto já tem:
- visão geral, busca global com resultados rápidos, filtros por status/categoria, biblioteca em tabela/lista e quadro;
- três modelos estruturados, cinco procedimentos demo iniciais conforme seed, editor em blocos, parâmetros, alertas, etapas, checkboxes, notas, mudanças e exportação;
- aprovação local declaratória e diff de parâmetros, segurança e etapas;
- publicação imutável, novas revisões e recuperação de snapshot como nova revisão;
- importação PCM Direto por snapshot JSON local, e Acervo PCM com 20 arquivos separados de documentos editáveis internos;
- backup JSON compactado por serialização sem indentação, contadores e compatibilidade com arquivos antigos sem contadores, mesclagem e substituição;
- indicador de offline com verificação do cache, atualização explícita de Service Worker e carregamento parcial sob demanda;
- temas claro, escuro e sistema; folha clara invariável para leitura e impressão.

**Resultados da auditoria externa do mesmo ZIP (21/12/2026):**
1. Instalação limpa de dependências original falhou com `ERESOLVE`: Vite 8.4.4 requer peer opcional esbuild ^0.27.0 ou ^0.28.0, e o projeto declara esbuild ^0.25.0 diretamente. O lock também registra essa incompatibilidade.
2. Em uma cópia isolada de teste, removendo SOMENTE a dependência direta de esbuild (sem editar código-fonte), `npm install` e `npm run verify:production` concluíram com sucesso no Node 24.24.0: TypeScript sem erros, build aprovado e **28/28 testes aprovados**, sem testes ignorados. O arquivo original permanece intacto.
3. Verificação estrutural independente dos arquivos Office: 20 ZIPs OOXML íntegros, sendo 16 XLSX e 4 DOCX, com XML principal esperado. O build corrigido gerou 46 entradas de precache, 20 delas PCM; hashes SHA-256 dos 20 arquivos do build coincidem com o acervo original; cerca de 7,9 MB totais de precache. Esses números são baseline, não limites rígidos.
4. Há dois avisos relevantes de manutenção: `__dirname` no config-loader do Vite e chunk de exportadores acima de 500 kB (carregado sob demanda). Não esconder avisos: resolver ou justificar com medição.
5. README e HANDOFF estão desatualizados em relação a 28 testes e ao acervo PCM. O manifesto ainda está com `icons: []`. Há um listener de instalação em SettingsPage, mas ter listener não significa instalação PWA comprovada.
6. Dependências e configuração ociosas de IA/servidor (`@google/genai`, `express`, `dotenv`, `@types/express`, `.env.example` com Gemini e capacidade server-side no metadata) precisam de auditoria, porque o app é local-first e não necessita IA em runtime.
7. Riscos confirmados pela leitura estática: `saveDocument` usa `put` sem comparar atomicamente a revisão da versão persistida; BroadcastChannel não impede a janela de corrida. Mesclagem de backup usa arrays do contexto e chama replaceAllData, de modo que a mesclagem pode perder uma alteração feita por outra aba após a leitura. O download do backup é iniciado antes de checar a validação; um backup acima de 5 MB pode ser baixado, mas não restaurável. A confirmação de saída existente protege ações internas do editor e beforeunload, porém deve proteger também navegação global/links/voltar no histórico. Esses cenários precisam de reprodução e testes, não apenas mensagem de alerta.
8. Existem sugestões simples de correção ortográfica, atalhos e badge de pendências. Não reimplemente em paralelo. Aperfeiçoe o comportamento atual.
9. A paleta no CSS já tem fundo grafite `#1B1B1B` e contêineres `#202020`, `#242424`, `#292929`, `#313131`; o azul claro principal é `#004AC6`, e o destaque escuro atual é `#95B5FF`. O README descreve outro resultado antigo. Preserve o estado real aprovado.
10. Não foi realizado nesta auditoria externa E2E em navegador com dispositivos simulados, testes físicos, testes de leitor Office, auditoria de vulnerabilidades/licenças completa ou validação técnica das planilhas. Não trate esses itens como aprovados.

Esses resultados devem ser confirmados de novo no ambiente do AI Studio; ele pode ter uma revisão diferente. A realidade dos arquivos prevalece.

## 02. REGRAS INEGOCIÁVEIS DO PRODUTO

### Continuidade
- Preserve o nome Procedure Library, o projeto e os fluxos existentes. Evolua incrementalmente e reutilize os componentes.
- Preserve referências de origem, IDs, revisões, estados, documentação útil e compatibilidade com arquivos exportados anteriormente.
- Mantenha dados estruturados reais no IndexedDB. Não transforme persistência local em mock/localStorage volumoso nem em backend.
- Não use uma migração destrutiva ou renomeie o banco para "resolver" bugs.
- Não execute restore ou reset de registros reais para testar. Use um banco/origem/contexto isolado, fixtures sintéticas e backup verificável.

### Gratuidade, privacidade e autonomia
- Aplicação utilizável offline, sem cadastro obrigatório, assinatura, analytics, publicidade, login, servidor, chaves API ou sincronização remota.
- Não adicionar Gemini runtime, OpenRouter, NVIDIA, Groq, OpenAI, Codex, Firebase, Supabase, AI externa, serviços pagos, recursos Cloud cobrados ou dependências pesadas sem necessidade.
- Google AI Studio é o ambiente de desenvolvimento, não uma dependência de execução para usuários finais.
- Nenhum arquivo do usuário, texto de procedimento, busca, backup, dados industriais ou identificação de autor pode ser enviado a terceiros.
- Não adicionar secrets; não expor tokens, dados pessoais, e-mails privados nem credenciais.
- Não usar dados de Thiago como autor padrão de procedimentos do usuário, exemplo de login, credencial, identificador local ou conteúdo de demonstração.
- Não acessar ou modificar repositórios externos, contas, domínio, serviços de hospedagem, infraestrutura ou acervo do PCM Direto.
- Pode preparar arquivos de configuração, documentação, scripts e CI; publicar, criar repositório externo, escolher licença definitiva e configurar um domínio exigem aprovação específica do responsável.

### Segurança industrial
- Distinguir material de referência, modelo em branco, rascunho, dados demo, revisão e documento publicado localmente.
- Todo seed deve ser explicitamente marcado como demonstração; preservar `isDemoData`.
- Aprovação local é registro declaratório, não assinatura digital, certificação ou aprovação corporativa autenticada. Não usar selos que sugiram validação oficial.
- LOTO, energia elétrica, segurança, pressão, máquinas, procedimentos de emergência e riscos industriais precisam de revisão profissional qualificada e validação da organização antes do uso em campo. Não inventar parâmetros, sequências operacionais perigosas, EPIs, limites técnicos ou requisitos normativos para completar documentos.
- Não afirmar conformidade legal, certificações ISO ou atendimento a NR sem evidência verificável. Mantenha os avisos atuais, objetivos e visíveis quando necessário.
- Conteúdo original PCM é referência, nunca um procedimento automaticamente validado por download, prévia, checklist ou importação.

### Identidade
- Manter racional gráfico industrial/profissional aprovado: grafite + azul royal, sem fundo preto puro, sem fundo significativamente azulado no escuro.
- Não inserir gradientes chamativos, glassmorphism excessivo, imagens irrelevantes, ilustrações de fábrica decorativas, animações pesadas, badges vazios ou emojis como ícones de navegação.
- Não copiar visualmente interfaces de concorrentes. Use princípios funcionais como referência e identidade própria.
- Preserve slot de logo oficial e placeholder funcional neutro. Marca nova só com asset aprovado. Se não houver arquivo de logo aprovado no projeto, registrar pendência; preparar estrutura sem fingir que a marca final existe.
- Não alterar a identidade nem o conteúdo de documentos PCM. Leitura, prévia interna, PDF, Word e impressão permanecem sempre em folha branca, com texto contrastante e margens profissionais.

## 03. PROTOCOLO ANTI-REGRESSÃO E EXECUÇÃO EM CICLOS

Antes de editar, faça um inventário real dos arquivos e seus usos. Leia fontes e docs. Não confiar em comentários, mockups ou contagens antigas sem conferir.

1. Registre baseline em `docs/RELEASE_VALIDATION.md`: data, versões de Node/gerenciador, pacote e lock, rotas, testes já existentes, estrutura do banco, tamanho inicial/final de bundle, estado offline, hash de arquivos PCM e falhas.
2. Crie uma lista viva de tarefas P0/P1/P2/P3. Cada item deve ter motivação, arquivos envolvidos, critérios de aceite, teste e status: PENDENTE, EM ANDAMENTO, TESTADO, BLOQUEADO ou ADIADO.
3. Execute uma etapa de cada vez. Primeiro alterações pequenas e reversíveis. Não fazer refatoração ampla durante correção de dados.
4. Antes de mudar schema/backup, escreva ou amplie testes que reproduzem uma falha. Depois corrija e prove o comportamento.
5. Ao terminar cada etapa, rode os testes pertinentes e o gate `npm run verify:production`; se falhar, pare o avanço, corrija a causa, repita e registre.
6. Preserve os 28 testes existentes e acrescente testes para os novos fluxos. Só modifique expectativa antiga se o requisito mudou legitimamente e explique. Nunca apagar testes, usá-los como mocks de sucesso ou marcar skipped para fazer verde.
7. Não mascarar TypeScript com `any` indiscriminado, `@ts-ignore`, tipo duplo sem motivo, `--force`, `--legacy-peer-deps`, `skip`, `catch` vazio em operações críticas ou aumento artificial de limites de tamanho. Não afirmar zero erros sem log.
8. Se faltar capacidade real de terminal, navegador, Playwright ou rede, execute o que for possível e registre exatamente o comando e a verificação que não foi feita. Não instalar ferramenta paga, não simular resultado de navegador, não afirmar que publicou.
9. Não faça alterações destrutivas sem confirmação. Alterações de código normais deste protocolo podem ser automáticas. Se uma etapa exigir decisão exclusiva de autor, use o que for reversível e vá para a próxima tarefa independente com a pendência anotada.
10. Se o AI Studio interromper, ficar sem contexto, limite de tokens ou tempo, atualizar `docs/CONTINUATION.md` antes de encerrar: último gate executado, tarefas concluídas, arquivos modificados, erros não resolvidos, próximo passo preciso. A próxima execução deve retomar, não reiniciar.
11. Ao fim de cada ciclo, entregar um checkpoint de código consistente, não uma mistura de funcionalidades parcialmente conectadas. Não manter botões de produção que fazem nada.
12. Se uma melhoria não couber no ciclo sem comprometer estabilidade, adie com justificativa, mas conclua P0 primeiro. Não prometer ausência absoluta de bugs; comprovar progressivamente.

## 04. P0 — REPRODUTIBILIDADE E DEPENDÊNCIAS

Corrija primeiro o erro npm real:
- Verifique o grafo de importações e confirme que esbuild direto é ocioso (a auditoria encontrou apenas a declaração no pacote e lock). A solução mínima validada é removê-lo do devDependencies; preservar o transitive esbuild usado por tsx. Se alguma revisão posterior tiver uso direto, alinhar à versão compatível e testar.
- Não usar `--force` nem `--legacy-peer-deps` como solução definitiva.
- Escolher um gerenciador canônico conforme ambiente do AI Studio. Se npm, gerar `package-lock.json` coerente, testar `npm ci` e explicar relação com `bun.lock`; não deixar dois locks divergentes. Se o ambiente realmente exige Bun, atualizar e verificar `bun install --frozen-lockfile` e documentar; não remover artefato que AI Studio exige sem comprovação.
- Normalizar nome do pacote para `procedure-library`, manter `private: true` enquanto não se decide distribuição do pacote; definir versão candidata apenas quando consistente (por exemplo, 0.1.0-beta.1 ou 1.0.0-rc.1, conforme maturidade).
- Declarar baseline de Node compatível testada (preferencialmente 22 LTS com versão mínima necessária, ex. >=22.12 se compatível; Node 24 também foi testado externamente). Confirmar suporte aos testes TS nativos e fornecer opção tsx onde necessário. Não presumir que Node 20 pode rodar `node --test` com TS nativo.
- Resolver warning de `__dirname` com forma ESM compatível (por exemplo, import.meta.dirname quando suportado, ou fileURLToPath) e preservar plugins específicos do AI Studio, DISABLE_HMR e cópia de assets.
- Preservar geração real de dist/sw.js e validação de build. Separar funções de verificação sem enterrar falhas em logs.
- Auditar imports de `@google/genai`, `express`, `dotenv`, `@types/express`, `autoprefixer`, `esbuild` e ferramentas de build. Eliminar somente o que comprovadamente está sem uso e o ambiente não requer. Ajustar metadata.json e .env.example para não exigir Gemini indevidamente; preservar campos obrigatórios do AI Studio.
- Auditar dependências e respectivas licenças, de produção e desenvolvimento. Usar versão compatível e estável; não atualizar tudo automaticamente para versão principal nova.
- Produzir saída estática que não depende de backend nem variáveis secretas.
- Acrescentar verificação de pacote, lock, ausência de credenciais, SW e assets; permitir rodar CI a partir de instalação limpa.

**Gate P0.1:** instalação limpa reproduzível sem conflito, `npm run lint`, `npm run build`, `npm test`, `npm run verify:production` aprovados. Registrar warnings e número real de testes (28 de referência). Se faltar dist, teste de artefato não pode ficar silenciosamente skipped no gate de release.

## 05. P0 — PERSISTÊNCIA, CONCORRÊNCIA E IMUTABILIDADE

### Contrato do banco
- Preservar `procedure_library_db`, stores documents/templates/preferences e dados existentes. Separar evolução de versão do banco IndexedDB e schema de backup; não são o mesmo número.
- Faça operações críticas com uma transação atômica. A UI só sinaliza salvo após transaction.oncomplete. Trate erro síncrono de request e aborto sem emitir falso sucesso.
- Retornar erros de domínio tipados (conflito, inexistente, imutável, cota, bloqueio, invalidez), traduzidos para feedback acionável em pt-BR.
- Não apagar dados válidos por falha de leitura, nem reativar seed quando a coleção está vazia intencionalmente.
- Se houver migração, incluir no teste uma base v1 realista, vazia e contendo preferências customizadas, revisões antigas, aprovação e checklist. Preservar dados e falhar com segurança. Tratar onversionchange, onblocked, abas antigas e falha/quota.
- Efetuar gravação de metadados de organização (favoritos, recentes etc.) sem alterar status/version/revisionToken de conteúdo técnico publicado.

### Concorrência sem perda de dados
Auditar `saveDocument`: hoje o IndexedDB faz put sem precondição, com alertas BroadcastChannel fora da transação. Isso é insuficiente para evitar duas abas salvando simultaneamente.

Implemente compare-and-swap no mesmo readwrite transaction:
- Para UPDATE, leia versão existente e compare token esperado e identidade a partir da versão carregada no editor. Se divergente, abortar SEM alterar DB.
- Implemente token/geração de dataset ou mecanismo equivalente para impedir sobrescrever documento deletado ou restaurado com mesmo token; revisar stale tabs após restore.
- Para CREATE, usar add/checar ID na transação e tratar código colidido; não sobrescrever. Geração de código sequencial deve ser segura mesmo em duas abas.
- Revisar todos os chamadores: edição, criação, duplicação, importação, nova revisão, arquivamento, publicação, aprovação e recuperação. Nenhum caminho deve escapar da regra.
- Nunca editar versão publicada/arquivada diretamente; exigir ação de revisão explícita e validada pelo domínio, não só desabilitar botão. Preservar snapshots imutáveis exatamente.
- Rejeitar gravação incompatível com a versão/status que está no DB. Não usar auto merge cego de campos técnicos. Mostrar opções: carregar última versão, salvar cópia com novo ID ou voltar e comparar. Preservar draft da aba conflitante até usuário escolher.
- BroadcastChannel continua útil para sincronizar UI, mas segurança deve existir mesmo sem ele. Ignorar mensagens inválidas; tratar DB restaurado/exclusão, atualizar abas limpas e alertar abas sujas.
- Usar trava de operação (isSaving/disabled) e proteção de duplo clique. Liberar em finally; salvar somente uma vez. Não perder mudanças digitadas enquanto gravação está em andamento.
- Considerar concorrência das preferências: alterações de favorito não podem reverter tema ou autor salvos noutra aba. Atualizar campos específicos em transação ou stores separados.
- E2E: duas abas editam mesmo documento, salvam quase simultaneamente; apenas versão compatível vence. Outra recebe conflito real. Aba suja após exclusão/restauração não recria silenciosamente. Dois novos documentos não colidem.
- Testar navegação rápida e atualizações de estado assíncronas fora de ordem com respostas antigas.

### Revisão e aprovação
- Manter versionamento existente e relação de cada snapshot com metadados, parâmetros, itens de segurança, passos, notas e aprovação.
- Verificar se configuração de checklist/estado das etapas e metadados necessários integram snapshots quando apropriado; se os contratos antigos não armazenam, migrar com valores compatíveis sem inventar histórico.
- Não herdar uma aprovação local vigente automaticamente ao editar conteúdo relevante, duplicar ou criar revisão; preservar registro histórico e marcar revisão atual para nova avaliação. Mostrar versão/data do registro, responsável declarado e natureza local.
- Diff deve detectar alteração e reordenação de etapas, mudança de parâmetros, EPIs/riscos, resumo, responsável, título, categoria, notas e checks quando aplicável. Diferenciar inclusão/remoção/edição/reordenação. Não apresentar texto igual como alterado só por formatação.
- Restaurar snapshot cria nova revisão com nova identidade/versionamento, sem trocar silenciosamente a versão publicada. Validar status em todos os caminhos.
- Não tratar execução de checklist marcado no editor como prova de inspeção de campo; execução operacional e gestão de ordens de serviço não fazem parte deste MVP.
- Exclusão permanente exige confirmação com código/título e efeito sobre histórico; preferir arquivar quando apropriado. Não introduzir lixeira sofisticada antes de proteger integridade.
- Testar cópia/duplicata com novo ID, referências válidas, histórico coerente, status de rascunho e ausência de aprovação vigente indevida; conservar a origem sem falsificar autoria.

**Gate P0.2:** testes unitários/integrados de imutabilidade e transações, teste com concorrência real (ou pendência explícita se navegador não disponível), nenhuma sobrescrita silenciosa, nenhuma alteração de revisão causada por favoritos/preferences; persistência após reload.

## 06. P0 — BACKUP, RESTAURAÇÃO E RECUPERAÇÃO

Reaproveitar `createBackupPayload`, `parseAndValidateBackup`, `analyzeBackupAgainstLocal`, `mergeBackupWithLocal`, SettingsPage e indexedDb. Não criar um segundo sistema conflitante.

### Exportação
- Valide o payload, estrutura, contadores, referências e serialização ANTES de acionar `triggerDownload`. Hoje a ordem do download e validação deve ser invertida no fluxo normal.
- Garanta que o backup produzido pelo app seja aceito pelo próprio restaurador. Limite de 5 MB atualmente se aplica a arquivos JSON. Medir cenários grandes de revisões. Não permitir mensagem de sucesso para backup que excede limite ou não pode ser restaurado.
- Separar limite de importação PCM de limite de backup se necessário, fundamentado por testes de memória, bytes UTF-8 e tamanho realista. Nunca aumentar limite cegamente. Se houver necessidade futura de exportação de recuperação de dados excepcionalmente grande, disponibilizar modo claramente identificado e estratégia de restauração verificável; nunca dizer que arquivo inválido é backup seguro.
- Gerar backup a partir de snapshot consistente das stores em transação readonly, não combinar arrays desatualizados, estados de formulário não salvos ou registros de momentos diferentes. Comunicar se existem alterações editoriais ainda não persistidas.
- Preservar campos de documentos, snapshots, notas, checklist, origem, templates e preferências (incluindo novas preferências validadas). Se migrar schema, suportar leitura v1 com/sem counts.
- Contadores devem refletir documentos, modelos e revisões reais; não são checksum. Não chamar mera contagem de verificação criptográfica. Opcionalmente adicionar checksum de payload canônico apenas com especificação, compatibilidade e testes.
- Usar nome com data e hora segura. Respeitar ISO internamente e pt-BR na exibição.
- `lastBackupAt` só atualiza depois de validar e iniciar download; não afirmar que arquivo foi gravado no disco se navegador não permite verificar. Texto sugerido: "Backup validado. Download iniciado em …". Se possível, mostrar estado “há alterações desde a última exportação” por geração/revisão local, não apenas relógio.
- O backup JSON guarda o acervo local da pessoa; os 20 assets PCM originais são distribuídos com a aplicação e não precisam ser repetidos no JSON (informar). Se favoritos PCM forem adicionados, apenas referências por ID.

### Importação e análise
- Validar tamanho em bytes antes de ler/parsing, UTF-8, JSON malformado, BOM, chaves, tipos, datas, valores enumerados, IDs/referências, arrays, campos de texto e URLs. Verificar dados atuais e snapshots históricos, aceitar campos compatíveis em v1; reconstruir whitelist para evitar prototype pollution.
- Tratar sanitização sem destruir conteúdo legítimo. JSON com schema desconhecido nunca deve ser restaurado parcialmente.
- Resposta apresenta versão, data, contagens, novos, idênticos, conflitos reais, somente locais, modelos, preferências e warnings. Não confundir mesmo ID com mesmo conteúdo.
- Uma seleção nova invalida resultados antigos; use identificador de requisição para evitar que file.text atrasado substitua o arquivo selecionado posteriormente.
- Não carregar arquivo remoto, não extrair ZIP arbitrário como backup. Exibir erro de formato claro.
- Gerar preflight sem gravar nada. Cancelar não altera nenhuma store.
- Diferenciar mesclar e substituir: padrão **mesclar preservando locais**; substituição destrutiva requer confirmação específica, aviso e opção de backup dos dados atuais.
- Em conflitos de documento, padrão manter local; opção de cópia isolada com origem e novo ID, sem aprovação vigente indevida. Não inventar versão publicada, não modificar snapshots do original. Revisar conflitos de equivalência e templates mesmo ID com conteúdo diferente; reportar ação tomada. Remapear referências conforme política definida; não criar referências a templates errados.
- Verificar integralidade e schema do resultado final antes de gravar. Não descartar dados de arquivo antigo quando preencher defaults.

### Aplicação atômica
- Mesclagem não deve calcular com snapshots React e depois limpar/regravar tudo: transacionar sobre estado mais recente das stores e inserir somente novas cópias/novos registros, validar pré-condições/geração e confirmar novamente se plano mudou.
- Substituir todos os dados requer uma única transação readwrite nas stores afetadas (incluindo novos metadados), abortando integralmente na falha. Se a geração mudou após confirmação, reavaliar e solicitar confirmação revisada.
- Antes de restore/reset, oferecer cópia de segurança validada e explicitar que navegador apagar dados do site elimina tudo. Não afirmar que Cache Storage é backup.
- Após sucesso e reload, atualizar tema, preferências, contadores, filtros, estados e notificação entre abas; remover referências órfãs de favoritos/recentes em operação consistente.
- Após exceção de cota/aborto, preservar banco anterior e seleção, permitir corrigir/tentar novamente. Não emitir toast sucesso.
- Não registrar conteúdo sensível no console.

### Matriz de testes
- Backup v1 sem counts e v1 com counts, v futuro rejeitado; divergências dos três counts.
- Backup exportado pelo app -> restore em perfil limpo -> exportar novamente -> comparar conteúdo normalizado (ignorar só os campos voláteis explicitamente previstos).
- Mesclar com locais exclusivos, idênticos e conflitantes; modelo em colisão, cópia escolhida, template referenciado, preferências preservadas.
- UTF-8 com acentos, emojis e controles indevidos; tamanho perto do limite; coleção vazia válida; revisão longa; registros com notas/aprovação; URLs inválidas e ID duplicado.
- Falha após clear/put, quota, cancelamento, restauração atrasada, aba concorrente realizando save no meio da mesclagem; nenhum dado local perdido.
- Download não iniciado para payload inválido. Gerador e parser validam a mesma política.
- Restaurar backup em navegador isolado e confirmar deep link, recarga, temas, históricos, status, favoritos, recentes e acervo PCM. Teste de restauração precisa usar IndexedDB real, não só comparar objetos em memória.

**Gate P0.3:** round trip real e testes de falha/concorrência; integridade comprovada e operações destrutivas exigem confirmação. Se teste de navegador não for possível, status BLOQUEADO/PENDENTE, não aprovado.

## 07. P0 — PROTEÇÃO CONTRA PERDA DE RASCUNHO E RECUPERAÇÃO DE CRASH

A proteção atual não pode ficar limitada a botões internos do EditorPage e beforeunload.
- Centralizar estado de edição suja e navegação segura; respeitar HashRouter e compatibilidade da versão instalada. Use solução real de bloqueio de rotas/back/forward, baseada no roteamento disponível. Se escolher um router com blocker, migrar cuidadosamente e preservar hashes/links/estado. Não usar interceptação incompleta que só funciona em um botão.
- Todos os caminhos: menu lateral, menu mobile, busca global/resultado, breadcrumb, botão voltar, favoritos, mudança de docId, back/forward, recarga/fechar aba, atalhos, mudanças SW e ações destrutivas.
- Dialog "Há alterações não salvas": continuar editando, salvar rascunho e navegar (somente após commit), descartar com confirmação clara. Esc e ação padrão conservam mudanças. Bloquear enquanto gravando. Antes de navegar, lidar com conflito e validação.
- Não anexar listener beforeunload permanentemente se editor limpo; respeitar limitação dos browsers mobile que nem sempre disparam esse evento.
- Caso implementar recuperação de rascunho de sessão após crash, manter cópia temporária local separada, limitada e versionada vinculada ao documento/token. Não publicar, sobrescrever ou transformar em revisão sem ação explícita. Revisar política de backup e opção de descartar recuperação.
- Indicador discreto "Não salvo", "Salvando…", "Salvo às …", "Conflito detectado", "Falha ao salvar" com aria-live moderado.
- Debounce somente para tarefas apropriadas; não usar debounce para esconder saves ainda não concluídos. Mostrar claramente que edição temporária não é salva de forma permanente.
- Testar teclado, menu global, troca de documento na mesma rota, atualização SW, restauração em outra aba, clique duplo, reload acidental e erro de IndexedDB.

## 08. P0/P1 — OFFLINE REAL, SERVICE WORKER, INSTALAÇÃO PWA

Preserve o gerador SW próprio. Não instalar Workbox ou outro PWA plugin sem benefício concreto e compatibilidade provada.
- Somente registrar SW em produção; `npm run dev` e hot reload não devem ganhar SW antigo nem esconder atualização de código. Não desregistrar de modo destrutivo o worker de outra aplicação.
- Tratar primeiro acesso online, instalação precache em progresso, pronta, offline parcialmente disponível, cache incompleto, manutenção/atualização e erro permanente.
- "Offline pronto" só após controller ativo E verificação bem-sucedida de todos os recursos essenciais, inclusive chunks lazy, preview, exportadores, app shell, fontes locais se usadas e todos os 20 PCM. Não deduzir prontidão de navigator.onLine, duração do cronômetro ou presença de manifest.
- Não declarar rede confiável apenas por navigator.onLine; diferenciar "sem conexão detectada" de "cache verificado". Oferecer Verificar disponibilidade offline ao usuário.
- Valide igualdade entre assets no build, manifest, URLs mapeadas e precache. Testar downloads reais cacheados com hash e MIME/formato, não apenas existência do path. Se faltar um arquivo obrigatório, build de release falha.
- Cache same-origin, somente GET e recursos permitidos. Não cachear API/auth/oauth/graphql, URLs externas, credenciais, dados de usuários ou backup de disco. Preserve caches fora do namespace. Suporte base path escolhido para deploy, sem quebrar caminhos absolutos do preview.
- Conteúdo PCM de cerca de 6 MB e cache total atual de ~7,9 MB: exibir tamanho estimado/medido quando útil. Tratar quota, instalação interrompida, falha de download, atualização com cache parcial, cache removido pelo browser. Não obrigar dupla cópia desnecessária.
- SW aguardando atualização não deve fazer skipWaiting na instalação automaticamente. Confirmar explicitamente, não recarregar editor sujo, não remover cache anterior antes da nova versão íntegra. Testar cenários simultâneos com múltiplas abas e versões antigas: evitar quebrar a aba ainda aberta com chunks antigos; definir política segura de retenção e limpeza sem acumular indefinidamente.
- Verificar cache novamente após retorno ao app e após falha de fetch; não fazer polling agressivo.
- Remover chamadas externas de fontes Google do fluxo normal. Preferir fontes locais com licença redistribuível (Manrope/Fira Code quando assets aprovados e já disponíveis), ou system-ui/monospace coerentes sem baixar de terceiros. Não inventar binários de fontes e não usar CDN para office preview.
- Solicitação de persistência `navigator.storage.persist` somente por ação explícita se aplicável; browser pode negar e a UI deve informar. `storage.estimate` é estimativa, nunca garantia de espaço. Mostrar orientação para backup antes de limpar dados do site.
- Manifesto: nome, short_name, descrição, start_url, scope, id, lang, display, theme_color/background_color coerentes com aplicação e hospedagem. Para instalar plenamente, preparar ícones PNG 192 e 512, maskable separado (safe zone), favicon e apple touch apenas com logo aprovado. Manter `icons: []` quando não existe asset aprovado; não fingir instalação.
- Centralizar evento beforeinstallprompt em um contexto de longa duração, não capturá-lo só ao montar SettingsPage, pois ele pode acontecer na inicialização. Button aparece somente quando evento/estado compatível. Consumir uma vez; lidar com dismiss, appinstalled, standalone e eventos não suportados. iOS pode ter instalação manual; instruções condicionais e atuais, sem prometer botão nativo.
- Se ícones oficiais ausentes, mostrar "Instalação completa pendente de ícone aprovado; uso offline de navegador disponível quando verificado". Orientar criação de atalho quando suportada sem confundir com instalação.

### Prova real de offline (obrigatória para candidato público)
Em contexto limpo, servir build de produção por localhost/HTTPS. Abrir online, aguardar SW e verificação, recarregar, desligar rede no contexto do navegador (não apenas mudar indicador CSS). Verificar que não há hits ao servidor para navegação/cache:
- abrir visão geral, biblioteca, acervo PCM, modelos, detalhe, editor, revisões, importações, configurações pelo hash e por links;
- pesquisar, filtrar, abrir detalhes e criar/editar/salvar rascunho;
- alternar temas, gravar preferências, fechar/reabrir/recarregar;
- baixar **todos os 20** arquivos PCM e comparar tamanho e SHA-256 (testes automatizados; não abrir 20 janelas de uma vez);
- fazer prévia local se implementada, exportar MD/PDF/DOCX, backup validado, restore com arquivo local;
- verificar falhas externas e APIs intencionais sem mascarar cache bypass; não enviar nada ao servidor;
- testar recuperação após volta de rede, atualização waiting, bloqueio dirty, cache incompleto/corrompido, primeira visita offline sem cache (estado honesto, jamais prometer funcionar), instalação não disponível e dev sem SW.

**Gate P0.4:** node:vm + build real + E2E isolado, todas as entradas PCM hash-identical. Se navegador efetivo indisponível, registrar explicitamente o que ficou pendente para Antigravity.

## 09. P1 — ACERVO PCM E PRÉ-VISUALIZAÇÃO OFFICE

Os 20 arquivos originais são ativos imutáveis distribuídos pelo app. Leia `biblioteca-v2/`, `pcmCatalog.ts`, `pcmLibrary.ts` e a tela real.
- 16 planilhas XLSX: PCM-MAN-001 até PCM-MAN-016.
- 4 arquivos DOCX: duas variantes de PCM-MAN-017, PCM-MAN-018 e PCM-MAN-019.
- Manter IDs distintos `PCM-MAN-017-BASE` e `PCM-MAN-017-MTBF`, código exibido PCM-MAN-017 e labels distinguíveis. Usar ID estável para rotas, favoritos, preview e testes, nunca apenas código.
- Não alterar arquivos originais, fórmulas, macros, estilos, tabelas, planilhas, XML, datas ou nomes. Não confundir checksum de asset com validação técnica de fórmula do documento.
- Automatizar inventário com filename, unique ID, código, área, formato, bytes, SHA-256 e versão R00. Assegurar correspondência 1:1 diretório/catalog/map/build/cache. Detectar arquivo faltante, mapeamento vazio, duplicado ou extra.
- Download deve preservar o nome original legível com revisão, não nome de hash de Vite. Validar integridade e MIME. Permitir baixar mesmo offline após cache pronto.
- Na ficha de cada recurso: código, revisão, título, área, formato, tamanho verificado, breve descrição útil e ações “Pré-visualizar”, “Baixar original”, “Criar rascunho vinculado”.
- Rascunho vinculado é um procedimento interno estruturado criado com dados de referência conhecidos, NÃO conversão integral de XLSX/DOCX. Informar essa distinção. Não prometer editabilidade do arquivo original no navegador.
- Mais detalhes sob expansão, evitando cartões enormes. Lista/tabela compacta como opção. Manter filtros e status de resultados.
- Permitir favoritos e histórico de abertura de catálogo usando namespace separado dos documentos internos.

### Prévia Office: somente leitura, local e segura
1. Implementar preview primeiro para o acervo empacotado, não upload de Office arbitrário. Se leitor de arquivos do usuário for futuro, exigirá especificação e proteção adicional.
2. Pesquisar dependências locais apropriadas (ex.: leitor leve de OOXML para DOCX e parser XLSX reconhecido; ExcelJS ou biblioteca equivalente somente após validar biblioteca/bundle/licença/vulnerabilidades e web worker quando necessário). Não instalar combinação pesada redundante, nem depender de Google Docs Viewer ou Microsoft online viewer. Preferir extração prévia segura no build caso seja mais leve e fiel ao escopo; evitar informações privadas ocultas na prévia.
3. Componente sob demanda lazy, error boundary, progresso, cancelar/fechar, liberar memória e não bloquear main thread. Não carregar parser Office na entrada inicial. Não empacotar todas as workbooks em objetos JS no boot.
4. XLSX: abas visíveis por nome, grade com cabeçalhos de linha/coluna, informação de dimensões/limite, scroll dentro da área, display string segura de valores cached existentes, formatos numéricos quando suportados, truncamento/virtualização. Não executar fórmulas, macros, links externos, objetos incorporados ou recalcular; informar quando valor/formatação/fórmula não renderizados. Não exibir automaticamente abas ocultas ou metadata sensível. Não prometer fidelidade completa.
5. DOCX: leitura sem execuções ativas, texto, títulos, listas e tabelas com estrutura semântica; limitar quantidade renderizada. Bloquear imagens externas, objetos ativos, iframes, links inseguros. Sanitizar HTML se usar conversão; preferir dados estruturados e React escaping. Nenhum dangerouslySetInnerHTML sem sanitização robusta e teste.
6. Renderizar documento em papel claro. Mostrar “Prévia para consulta; use o arquivo original no Excel/Word/LibreOffice para conferir formatação e cálculos”. Exibir ações Baixar original e Fechar, com foco retornando ao acionador. Não oferecer edit/save Office falso.
7. Limitar bytes de entrada, descompressão, número de entradas ZIP, planilhas, células e páginas; rejeitar partes grandes/malformadas, evitar ZIP bombs. Como fontes empacotadas são conhecidas, gerar limites a partir do inventário real mais margem testada. Não aplicar parser inseguro indiscriminadamente.
8. Acessibilidade: tabela com legenda e headers, navegação por teclado, não prender scroll, modal responsivo/rota própria quando leitura extensa. Tratar arquivo inválido sem remover botão de download.
9. Testar prévia de 16 XLSX e 4 DOCX, todas as abas relevantes visíveis, conteúdo com caracteres pt-BR, erros controlados, offline, mobile e uso de memória. Conferir semântica com arquivos abertos em leitor real quando disponível. Uma miniatura genérica não conta como preview real.
10. Se o parser aumentar demais bundle/tempo ou apresentar incompatibilidade, faça fallback explícito para detalhes/metadados e download, registre P1. Não inventar prévias, fotos ou tabela fictícia.

## 10. P1 — ARQUITETURA DE EXPERIÊNCIA DO USUÁRIO (UX)

Use princípios de organização de Notion, revisão documental de Confluence/SharePoint, clareza operacional de MaintainX e SafetyCulture e facilidade de busca/arquivo de Google Drive como **referência funcional**, não como cópia de interface, marcas, ícones, textos ou design.

A jornada prioritária é: **Encontrar -> Consultar -> Criar/Adaptar -> Revisar -> Exportar/Proteger**. Reduza cliques, preserve contexto e torne resultado previsível. Não adicionar gestão de OS, equipes, estoque, IoT, indicadores industriais em tempo real, chat, CO-Pilot ou automação de campo ao MVP.

### Layout desktop
- Evoluir AppShell para navegação lateral responsiva recolhível, largura expandida aproximada 228–252 px e compacta 64–76 px, sem comprometer editor e folha. Que seja fácil restaurar e não esconder item ativo.
- Usar ícones Lucide consistentes, rótulos claros, agrupamento moderado: Visão geral; Biblioteca; Acervo PCM; Modelos; Revisões; Importações; Configurações. Editor é ação/contexto de documento, mantenha rota e acesso existente sem duplicar entradas desnecessárias.
- Barra superior funcional: busca, ação Novo documento, indicador offline/atualização, tema (colocar preferências secundárias dentro de configurações). Evitar barras redundantes.
- Estado recolhido persistente como preferência de interface; no mobile não herdar largura desktop indevidamente. Tooltips acessíveis ao foco/hover; nunca depender só de hover.
- Breadcrumb contextual em detalhe/editor/revisões/fichas, voltar respeitando filtros, seleção e origem.
- Foco principal acima da dobra, largura controlada para leitura, editor aproveita espaço restante. Não deixar blocos essenciais cortados por ação sticky.
- Nenhum texto decorativo/filler ("Workspace", "Hub", “Bem-vindo à eficiência” sem ação útil) ou contador redundante.

### Layout mobile e tablet
- 320, 360, 390, 412, 768, 1024, 1440 e 1920 px; layout utilizável mesmo a 320. Breakpoints por conteúdo, não só dispositivo.
- Menu inferior com até quatro/cinco destinos essenciais, por exemplo Início, Biblioteca, Acervo, Mais e/ou ação Novo. Mais abre uma folha/menu acessível com Modelos, Revisões, Importações e Configurações. Não ocultar recursos existentes. Evitar concorrência de bottom nav com FAB, toasts e toolbar do editor; escolher uma ação primária clara.
- safe-area-inset-bottom/top, viewport dinâmico e teclado virtual: padding de conteúdo e scroll-margin para elementos focados; nada por baixo do menu/barras.
- Alvos interativos confortáveis de pelo menos 44x44 CSS px em toque, espaçamento, sem exigir gesto de arrastar ou hover.
- Tabelas largas: lista móvel com mesmas informações/ações, ou scroll contido com cabeçalhos contextuais; não aplicar overflow hidden global para mascarar conteúdo cortado. Prévia XLSX pode ter scroll horizontal local identificado.
- Filtros em drawer/popover acessível com aplicar/limpar, chips ativos e contador útil. Botão voltar nativo deve funcionar. Preserve busca e filtros ao voltar de detalhe.
- Dialogs e folhas responsivos a teclado, landscape, scroll, safe area. Não prender foco fora do dialog.
- Editor mobile com navegação por seções e área de ações Salvar/Preview na medida, sem duas barras sobrepostas; botões de reordenação sempre disponíveis.

### Design system existente
- Centralizar tokens em `src/index.css` e componentes reutilizáveis. Priorizar CSS semântico e classes coerentes com Tailwind v4.
- Claro: respeitar `#F4F7FC`, fundos brancos e superfícies atuais, azul royal `#004AC6`. Escuro: grafite real `#1B1B1B` com superfícies neutras `#202020/#242424/#292929/#313131`, azul para destaques; manter `#95B5FF` quando contraste exigir. Não pintar grandes áreas de azul. Ajustes finos só por contraste/usabilidade.
- Cores de sucesso, atenção, erro e informação devem acompanhar texto/ícone. Não indicar status unicamente por cor. Ajustar contraste de texto sobre botão azul no dark para uso real de on-primary, inclusive placeholder/logo temporário.
- Tipografia Manrope/system-ui conforme fontes disponíveis; tamanho base legível (mínimo prático 14–16 em corpo, 12–13 para metadados secundários), contraste AA, hierarquia sem títulos repetidos. Monospace para códigos, datas e versões quando útil.
- Ícones em geral 18–22 px e 24 px no mobile, com áreas de clique maiores. Bordas discretas, cantos moderados, sombras leves só quando funcionais.
- Espaçamento consistente 4/8/12/16/24/32; distinguir grupos por espaço e divisores simples.
- Transições curtas e opcionais; respeitar prefers-reduced-motion. Desabilitar efeitos custosos sobre scroll.
- Skeleton/loading simples e com dimensões estáveis; vazio com explicação curta e uma ação pertinente. Erro com causa/recuperação; evitar mensagens genéricas.
- Sem conteúdo duplicado entre header, banner e card. Exibir badge só quando representa estado/contagem útil.
- Refatorar duplicações óbvias em componentes do sistema sem quebrar APIs. Evitar páginas gigantes novas; dividir seletivamente as áreas complexas do editor/configurações/biblioteca com props tipadas.

## 11. P1 — VISÃO GERAL, BIBLIOTECA E PRODUTIVIDADE

### Visão geral
- Mostrar trabalho relevante: rascunhos e itens em revisão (já existe lógica), favoritos/fixados, abertos recentemente e ação rápida de criar. Status contagem clicável vai para filtro correto da Biblioteca.
- Distinguir "Atualizados recentemente" (updatedAt) de "Acessados recentemente" (openedAt real). Não usar edição como proxy de leitura.
- Evitar uma dashboard inflada com KPIs fictícios, saudação genérica ou gráficos desnecessários. O objetivo é recuperar trabalho.
- Se acervo vazio, CTA criar documento, explorar modelos e acervo PCM. Para usuário recorrente, priorizar “Retomar trabalho”.

### Biblioteca
- Reutilizar tabela/lista/quadro e filtros existentes. Implementar ordenação estável: mais recentes, título A–Z, código, status, data de criação e responsável quando fizer sentido. Critério de desempate estável (ID); usar locale pt-BR e ordenação numérica para códigos.
- Filtros combináveis: texto, categoria, status, favorito, fixado; opcionalmente origem/modelo e data sem poluir a primeira versão. Não esconder filtros ativos. “Limpar” restaura estado previsto; busca e ordenação persistem conforme decisão documental.
- Tabela desktop com cabeçalhos e estados de ordenação `aria-sort`; ações comuns visíveis e demais em menu. Nunca menus sem teclado.
- Remover padrões de ações duplicadas. Abrir detalhe ao clicar no título; não clicar em row inteiro se contiver botões interativos conflitando.
- Quadro agrupa por status, não permite mover por drag para publicar sem validação. Se houver drag, fornecer botões/alternativas acessíveis e domínio deve validar cada transição.
- Mostrar código, título, categoria, status, revisão e atualização conforme largura; secundários reduzem no mobile, nunca omitir estado crítico.
- Para grande acervo usar paginação/virtualização apenas se medição justificar. Não renderizar dezenas de milhares de passos/previews no listão.
- As buscas devem retornar contagem correta, sem mutar arrays fonte.

### Favoritos, fixados e recentes (metadados pessoais locais)
- Favoritar documentos internos, modelos e PCM se útil. Namespace explícito: doc:<id>, pcm:<id>, model:<id>. Não colidir IDs iguais.
- Favoritos e fixados têm funções distintas: favorito é coleção de interesse; fixar prioriza acesso. Se duas funções não agregarem valor real, implementar primeiro favorito e um modo “Fixar na visão geral” com relação clara.
- Toggle acessível com aria-pressed e rótulo “Adicionar/Remover dos favoritos”. Persistência após reload e offline, sem alterar updatedAt, status, histórico ou conteúdo publicado.
- Recentes só registram abertura real do detalhe/preview (não hover, render de card ou busca). Armazenar tipo, ID e lastOpenedAt (sem texto de documento); deduplicar e limitar, por exemplo últimos 30–50. Permitir limpar histórico com confirmação simples, desativar histórico nas preferências se implementado.
- Atualizar entradas por ID e resolver conteúdo na leitura, evitando cachear cópia sensível ou obsoleta do título.
- Arquivado pode aparecer com status explícito; deletado não aparece e referências órfãs são removidas. Após restore, revalidar IDs.
- Guardar metadados em IndexedDB (store separado ou extensão segura de preferences). Incluir no backup novo ou documentar de forma honesta se determinado estado for apenas dispositivo; preservar compatibilidade e migrar defaults.
- Testar em duas abas, coleções vazias, read-only publicado, exclusão, reset demo, restore versão antiga e backup com novos campos. Sem contagem duplicada por render StrictMode.

### Busca global e sugestões
- Melhorar `filterDocuments`, `filterPcmCatalog`, busca de templates e `SpellingHint` existentes, não criar quatro motores incompatíveis.
- Normalização comum (NFD/diacríticos, case-insensitive respeitando pt-BR, espaços, pontuação útil e códigos). “pcm005”, “PCM-MAN-005”, “manutencao”, “manutenção” devem retornar resultados pertinentes, com distinção de variantes 017.
- Pesquisar código, título, responsável, categoria, parâmetros/etapas conforme conteúdo permitido, metadados do acervo e descrição de modelo. Não pesquisar automaticamente dentro de 20 Office no boot.
- Ranking simples, previsível: código exato > início do código/título > título > metadados > corpo. Combinar com filtros; não ampliar filtro de categoria por fuzzy. Sugestões ortográficas opcionais e poucas; não substituir consulta silenciosamente.
- Resultados agrupados: Procedimentos, Acervo PCM, Modelos; exibir quantidade real, selecionar com teclado (setas, Enter, Esc, foco robusto e ARIA combobox/listbox quando aplicável), tocar no mobile, marcar item ativo e retornar foco.
- Evitar busca global esconder ao rolar e perder consulta inadvertidamente. Estado de filtro contextual distinto do global quando necessário; não deixar termo de pesquisa antigo bloquear outra tela sem aviso.
- Atalho "/", Ctrl/Cmd+K se adequado, Esc para fechar. Desabilitar quando foco em input, textarea, contenteditable, dialog, IME/composição ou ações do editor; não sequestrar atalhos do browser/sistema. Adicionar ajuda curta de atalhos acessível.
- Testar caracteres longos, ausência de resultados, correspondências ambíguas, consulta vazia, termos acentuados e 1.000 documentos sintéticos. Não enviar buscas externas nem registrar texto sensível.
- Debounce de busca somente se necessário; cancelamento para tarefas de indexação. useMemo/worker após medir, não micro-otimização abstrata.

## 12. P1 — DETALHE, MODELOS, EDITOR, REVISÕES E IMPORTAÇÕES

### Detalhe
- Papel claro, índice navegável, metadados e revisão, status explícito, origem e responsável declarado. Providenciar voltar preservando filtros.
- Ações contextuais: editar rascunho, criar nova revisão se publicado, duplicar, favoritar/fixar, exportar, consultar história, arquivar quando permitido. Não mostrar “Editar” que falha em documento publicado.
- Clique no código pode copiar com fallback; exibir feedback acessível. Links externos seguros com indicação, sem abrir automaticamente e sem permitir URL maliciosa.
- Prévia do conteúdo deve coincidir semanticamente com exportadores. Conteúdo longo com quebras de linha e wrapping, tabelas nos limites.
- Se documento inexistente/deletado, estado “Documento não encontrado” e voltar/abrir biblioteca, sem escolher aleatoriamente outro documento.

### Catálogo de modelos
- Preservar três modelos estruturados reais e explicar objetivo de cada tipo (ficha, checklist, segurança).
- Mostrar campos/seções e criar a partir de modelo em um clique seguro; evitar duplicatas por clique duplo.
- Criar rascunho com ID único, sem aprovação e sem dados técnicos perigosos inventados. Indicar origem e dados de exemplo.
- Separar visualmente modelos internos estruturados do Acervo PCM (arquivos Office originais).

### Editor
- Manter metadados, parâmetros, resumo e itens de segurança, etapas, notas, checklist, reordenação, preview e status.
- Dividir em seções com navegação acessível e indicador de seção atual; sequência clara sem excesso de forms simultâneos.
- Rótulos explícitos, ajuda contextual só quando necessária, required/erros vinculados via aria-describedby, sumário focável. Não depender apenas de placeholder.
- Botões adicionar/remover/reordenar com nomes acessíveis; manter foco previsível ao inserir/excluir; confirmar remoção de conteúdo preenchido quando risco real.
- Campos longos com wrap e tamanho responsivo; nenhuma perda ao alternar aba blocos/preview.
- Validar rascunho com regras mínimas e publicação com regras mais fortes. Sem publicar campos obrigatórios inválidos, títulos/vazios; não confundir validação de formulário com validação de segurança industrial.
- Preservar estado de revisão e histórico, não criar snapshots duplicados quando nada mudou. Revisar lógica do versionamento para incrementos não ambíguos.
- Atalho de salvar (Ctrl/Cmd+S) pode ser implementado restrito ao editor, se não conflitar com ambiente; mostrar alternativa em botão e lidar com erro. Preservar Alt+setas para reordenar.
- Estados claros para conflito, documento somente leitura, carregamento, salvamento, erro e publicação local.
- Testar seleção de docId rápido, tecla voltar, rascunho muito longo, clipboard indisponível, campo inválido, offline, publish e scroll mobile.
- Exportar rascunho deve identificar o status e versão; se exportar alterações ainda não persistidas, perguntar salvar ou deixar explícito que exportação é do conteúdo não salvo, sem alterar o DB.

### Revisões
- Layout comparativo lado a lado em desktop e alternância/sumário em mobile, seções cabeçalhos e informações completas para entender antes/depois.
- Escolher duas revisões válidas, sinalizar versão atual/baseline e status. Tratar quando só existe uma revisão, snapshots ausentes ou IDs inválidos.
- Diff de dados estruturados incluindo notas e reordenação; não usar exclusivamente verde/vermelho, adicionar rótulo textual e símbolos.
- Registro de aprovação pede responsável declarado, decisão, comentário e data real; não preencher autor a partir de identidade pessoal do desenvolvedor. Confirmar ação e impedir dupla gravação.
- "Restaurar como nova revisão" com explicação non-destructive, mostrar versão que será restaurada. Não alterar o snapshot publicado.
- Testes de imutabilidade, comparação sem diff falso, aprovação invalidada para conteúdo mudado, conflitos concorrentes.

### Importações PCM Direto
- Preservar fluxo snapshot JSON de PCM Direto como cópia local, sem rede/escrita externa. Não confundir com arquivos do Acervo PCM.
- Upload simples, limite conhecido, validação com resposta clara e resumo antes da ação; opções pular, cópia nova ou nova revisão quando domínio permite.
- Garantir transação de importação em lote/resultado consistente e atomicidade conforme especificação; se itens independentes forem importados parcialmente por opção explícita, reportar ID, motivo e dados persistidos, nunca sucesso total falso.
- Revalidar conflito na hora de gravar (ou lock/token de dataset), não confiar apenas na análise anterior. Revisar origem/URL, duplicidades internas e código, título, versão, estado.
- Não converter .zip nem DOCX/XLSX importado arbitrariamente no fluxo JSON. Arquivo errado: instrução precisa de formato.
- Cancelar/pular não altera local; fechar dialog com segurança; feedback e botão acessar importados.
- A importação de referência não herda publicação ou aprovação remota; marca rascunho e origem. Não simular sincronização. Teste com snapshot demo, inválido, conflito e base vazia.

## 13. P1/P2 — EXPORTAÇÕES, IMPRESSÃO E DOCUMENTOS

Preserve MD, PDF e DOCX reais e download local. Não substituir Word/PDF por screenshot, PNG, HTML renomeado ou arquivo vazio.
- Conferir `assertExportableDocument`, saneamento de texto, nomes de arquivo, Unicode pt-BR, checkboxes, notas, aprovação, origem, versão, status e avisos.
- Exportadores lazy permanentemente, incluídos no precache; tentar separar MD leve de Office/PDF se reduzir chunk inicial/exportação sem comprometer offline.
- PDF em A4, fundo branco, margem segura, cabeçalho com título/código/status/version, rodapé com página e revisão. Quebra de títulos, tabelas, passos longos e parágrafos; não cortar linhas, sobrepor cabeçalho/rodapé ou deixar páginas vazias.
- Word com tabelas reais, estilos de títulos, listas/etapas, metadados e caracteres corretos. Não rasterizar texto. MD com YAML/table escaping, sem conteúdo HTML ativo indevido.
- Validar caracteres brasileiros, símbolos usados por checkboxes, textos longos e quebras de página. Se fonte padrão jsPDF não suporta símbolo, escolher solução licenciada offline ou representação textual inequívoca; não prometer suporte universal se não verificado.
- Personalização discreta opcional na exportação: formato padrão, cabeçalho organizacional informado pelo usuário, inclusão de revisão, aviso e paginação. Logo organizacional local só se especificado e validado; nenhum dado pessoal por padrão. Não permitir ocultar avisos críticos para produzir documento enganoso.
- Modal Exportar acessível, formatos com descrição breve e extensão, estado carregando, falha, retry, close/esc e foco de volta. Prevenir múltiplos downloads por duplo clique. Não prometer exportação do Office original convertida automaticamente.
- Verificar MD texto legível; DOCX OOXML real com word/document.xml; PDF assinatura e conteúdo/páginas. Testes de assinatura/tamanho são necessários mas insuficientes. Abrir uma amostra em Word ou LibreOffice e leitor PDF se disponível; se não, instrução de validação manual.
- Print CSS sem navegação, botões, toast, badge decorativa, sobreposição, fundo escuro; tabelas não cortadas de forma incompreensível.
- Não permitir formula injection em eventual exportação CSV; CSV não faz parte das prioridades atuais.
- Nenhum upload, converter via serviço remoto ou cobrança.

## 14. P1 — ACESSIBILIDADE E RESPONSIVIDADE VERIFICÁVEIS

Meta: seguir critérios WCAG 2.2 nível AA aplicáveis ao produto, sem afirmar certificação ou conformidade total sem auditoria própria.
- Contraste de texto normal >= 4.5:1, texto grande >= 3:1 e componentes visuais essenciais/foco >= 3:1 conforme critérios aplicáveis. Medir pares de CSS efetivamente renderizados em ambos temas; transparência e hover/disabled também revisar.
- Semântica: header/nav/main/aside/footer quando úteis, um H1 lógico por página, headings em ordem, botões/links nativos e nomes acessíveis. Skip link funcional.
- Botões apenas ícones com aria-label e tooltip, labels para todo input, erros vinculados, aria-live para status não intrusivo. Status e progressão não dependem exclusivamente de cor.
- Foco visível por teclado, ordem lógica, modal com role/dialog, aria-modal, trapping adequado e retorno ao acionador; Esc quando seguro. Não ocultar elemento focável com aria-hidden. Menus/drawers ajustam foco corretamente.
- Não impedir zoom (pinch/200%), suporte zoom/reflow, redução de movimento, alto contraste e tamanho de fonte quando viável. Não usar tabindex positivo nem outline none sem alternativa.
- Avatar/ícone/arquivo sem texto redundante; decoração aria-hidden. Links com descrição/rotas claras.
- Validar leitor de tela básico (NVDA/VoiceOver quando disponível), teclado completo e uso touch. Teste automatizado axe-core (somente se dependência gratuita, segura, dev/test) complementa inspeção manual.
- Aproveitar `tmp/verify-a11y-complete.mjs`: converter para suite com configuração reproduzível e, se usar Playwright, caminho configurável e instalação documentada. Remover dependência de caminhos temporários absolutos ou ambiente de tool específico.
- Testar rotas, modais e estados vazios/erro/dirty/readonly nos tamanhos 320/360/390/412/768/1024/1440 e 1920 px em temas claro e escuro (sistema segue OS). Prioridade matriz 320/390/768/1440.
- Inspecionar screenshots produzidos no tamanho final, verificar scrollWidth/clientWidth e elementos cortados. Scroll horizontal apenas intencional e contido (tabelas, planilhas); não mascarar falha com overflow-x-hidden.
- Testar com título muito longo, responsável grande, tags/códigos, 0 registros, lista extensa, timestamps e idioma pt-BR.
- Reportar violações com seletor/rota/viewport/tema, corrigir e reexecutar. Não declarar "100% acessível" por um único teste.

**Gate P1 UX:** navegação, pesquisa, estado, favoritos, recent, detalhes, editor, revisões, importação, configurações, dialogs e exportação funcionam por teclado e toque; nenhum erro crítico conhecido, sem corte de conteúdo nos viewports prioritários, contraste validado.

## 15. P2 — CONFIGURAÇÕES, ONBOARDING, AJUDA E IDENTIDADE

- Organizar SettingsPage em seções: Aparência/preferências, Dados e backup, Offline/instalação, Ajuda e Sobre. Manter funções existentes.
- Tema Claro/Escuro/Sistema com persistência correta em IndexedDB e mecanismo anti-flash; alinhar a cor do meta theme-color. Quando sistema muda, atualizar sem apagar a preferência. Não transformar “Sistema” em “Escuro” involuntariamente.
- Densidade compacta/confortável e navegação recolhida, se for útil e testada. Formato padrão de exportação, autor declarado informado pelo usuário. Não autofill com dados pessoais do desenvolvedor.
- Interface é pt-BR. Idioma en já existe no schema mas não está traduzido integralmente. Desabilitar opção “English” com texto honesto “Ainda não disponível” ou implementar i18n de ponta a ponta somente após P0/P1. Preservar leitura de preferências antigas en e usar fallback pt-BR documentado; nunca exibir seletor ativo que não muda interface.
- Onboarding curto, dispensável e reabrível em ajuda. Mostrar 3–4 passos reais: encontrar acervo/modelos, criar rascunho, revisar/exportar, backup offline. Não exigir cadastro, não bloquear acesso e não se repetir a cada reload. Preferir empty states úteis a tutorial invasivo.
- Dados demo: deixar explícito e permitir explorar/começar biblioteca vazia sem remover dados de produção. Se houver bases de demo removíveis, apagar apenas os que isDemoData; não excluir rascunhos derivados sem consentimento. Reset total exige confirmação e backup.
- Documentação de atalhos, armazenamento e recuperação; instruções mobile e instalação PWA condicionais.
- Status de armazenamento aproximado e última exportação, botão “Verificar offline” e preferência de lembretes locais de backup não invasivos. Não criar automação de notificação externa nem push sem necessidade.
- Sobre: nome do produto, versão real do build, descrição, origem, licenças confirmadas, créditos de recursos. Se for apropriado e aprovado, “Desenvolvido por toliveiralima” com link GitHub público `https://github.com/toliveiralima` e site `https://toliveiralima.pages.dev/` **somente após confirmar que os links/identidade continuam adequados**. Não inventar domínio `toliveiralima.dev` ativo nem publicar e-mail privado, telefone ou dados de usuário. Manter branding em local discreto; não ocupar cabeçalho com divulgação do desenvolvedor.
- A identidade visual do logo deve usar asset aprovado; caso ele não exista, preparar `public/icons/` com documentação de dimensões esperadas, manter placeholder textual/ícone funcional discreto. Não usar logotipos de concorrentes, PCM Direto ou outra marca como logo da Procedure Library. Não gerar logo definitivo sem aprovação nem fingir que ícones de PWA estão prontos.
- Metatags, favicon, título, descrição e manifest consistentes. Sem claims publicitários como “totalmente seguro” ou “garante conformidade industrial”.

## 16. P1 — SEGURANÇA, PRIVACIDADE E DEPENDÊNCIAS

Faça auditoria de segurança proporcional ao app local-first.
- Nada de tokens reais em .env, metadata, bundle, código, fixtures ou logs. .gitignore deve cobrir .env e variantes, node_modules, dist, relatórios temporários, backups reais e dados locais, sem ignorar lockfile/documentação.
- Valide todos os limites externos: JSON, strings, números, enums, versões, IDs, URLs, arrays, arquivo selecionado, conteúdo de Office e exportação. Tratar tamanho por bytes (não .length de string).
- Não renderizar HTML vindo de usuário/importado sem sanitização. Não interpolar em scripts/URLs/atributos perigosos; não usar eval/Function ou carregamento remoto. Validar links http(s) conforme política existente; rel=noopener noreferrer nos links externos.
- Verificar dados de exemplo e arquivos PCM por informações identificáveis, links externos, macros/objetos e metadados antes de distribuir, sem reescrever originais. Se houver questão de direito de redistribuição, manter pendência e não publicar; não apagar arquivos silenciosamente.
- Auditoria de vulnerabilidades por ferramentas disponíveis, distinguir produção e desenvolvimento, corrigir riscos relevantes com update compatível e repetir testes. Não usar `npm audit fix --force`; não alegar zero CVEs se rede/auditoria falhar.
- Cabeçalhos CSP/referrer-policy/nosniff e política de isolamento de embed compatíveis com o ambiente de preview e hospedagem estática. Não colocar CSP quebrando inline script anti-flash, Worker, Blob de download, assets ou preview; validar em build de produção. Não inventar configuração de hospedagem atuante.
- Política de privacidade em português baseada no comportamento real: dados locais no navegador, arquivos de backup exportados pelo usuário, riscos de exclusão de dados do site, terceiros/telemetria ausentes se comprovados, links externos opcionais. Se fontes/CDN forem removidas, comprovar sem requisições externas no app.
- Rascunho de termos de uso/aviso de responsabilidade técnica: aplicação é ferramenta de organização, documentos exigem validação profissional, registro local não autentica assinatura, sem garantia de substituição de documentação oficial. Não afirmar assessoria jurídica ou conformidade legal certificada.
- Licença de código ainda depende do responsável. Há header SPDX Apache-2.0 em um arquivo, mas README diz decisão pendente — verificar proveniência; não assumir aprovação de todo o app/PCM e não remover avisos. Preparar matriz de licenças de código, assets/fontes e documentos e recomendação (por exemplo MIT ou Apache-2.0 para código próprio, licença separada para acervo quando autorizado). Gerar arquivo final LICENSE apenas após decisão.
- Nenhuma ação de publicação, push, autenticação ou criação de conta sem confirmação.

## 17. P1 — DESEMPENHO, ARQUITETURA E MINI PC

Objetivo: app profissional utilizável em Windows 10/11, mini PC modesto (Intel Celeron J4125, 8 GB RAM) e telefone comum, sem depender de máquina potente.
- Medir, não supor: baseline de bundle inicial JS/CSS gzip, chunks lazy, total precache, cold boot, warm boot, navegação, busca e memória. Na auditoria de referência, app inicial JS ~366 kB bruto/~108 kB gzip, CSS ~55 kB bruto/~10 kB gzip, chunk exporters ~649 kB bruto/~203 kB gzip e precache ~7,9 MB. Números podem variar com versões.
- Meta de engenharia: evitar regressão injustificada > 15% no JS inicial gzip; manter inicial aproximado <=150 kB gzip quando viável sem remover funcionalidade. Parser Office e exportadores fora do bundle inicial. Registrar exceções reais, não ajustar limite para esconder regressão.
- Reaproveitar React.lazy, Suspense, splitting, Tree shaking com importações Lucide específicas. Não pré-carregar módulos pesados no boot. Cautela com árvores de ícones completas.
- Evitar recalcular filtros/diffs/previews quando inputs iguais; memoização onde medição indicar, não useMemo em tudo. Separar contextos muito amplos se re-render de páginas pesadas for demonstrado.
- Limitar jobs concorrentes e listeners. Liberar Blob URL, event listener, timers/observer/worker e subscriptions no cleanup. Tratar promises após unmount para não restaurar dados incorretos.
- Cache de busca/modais e requests conforme necessidade; não duplicar os mesmos 20 binários em memória simultânea. Office preview incremental ou pré-processado.
- Testar 100/1.000 documentos sintéticos e histórico realista; verificar latência perceptível de busca/scroll; tabela paginada quando necessário. Não armazenar fixtures de performance em base real.
- Testar throttling CPU/rede quando ferramenta disponível; metas indicativas LCP <=2,5 s e CLS <=0,1 em cenário razoável online, INP <=200ms quando medições disponíveis. Não afirmar desempenho do mini PC real sem testá-lo; relay instruções para teste de campo.
- Não aumentar tamanho máximo de importação sem teste de consumo de memória. Cache/offline completo deve continuar mesmo com chunks separados.
- Evitar animações e imagens de fundo desnecessárias. Manter system fonts quando economizar recursos e respeitar offline.
- Code review: funções longas complexas podem ser extraídas em hooks/componentes testáveis, priorizando editor, SettingsPage, LibraryPage, RevisionsPage e AppShell. Evitar reescrever arquivos inteiros sem necessidade.
- Revisar tsconfig; TypeScript do ZIP não declara strict global. Acrescentar strict gradualmente após revisar erros e tipos, com gate. Se não couber, documentar melhoria técnica, não mentir que strict atual foi confirmado.

## 18. P0/P1 — PLANO DE TESTES E GATES DE ENTREGA

### Testes automatizados de domínio e integração
Preserve `tests/procedureLibrary.test.ts` e `tests/swVmHarness.ts`. Organize novos testes por área se útil. Use node:test/tsx já presentes; não introduzir framework redundante sem motivo.
- IDs, status, versionamento, publicação imutável, histórico, restauração, duplicação, aprovação declaratória, checkboxes/notas, diff e reordenação.
- Busca com códigos/acento/agrupamento, filtros combinados, stable sort, favoritos/fixados e recentes.
- Backup v1 e novo schema, counts, referências, importação e limites em bytes, mesclagem/transação, rollback, quota, cancelamento, ordem de download, conflitos concorrentes.
- IndexedDB com fake-indexeddb em teste unitário/integrado se necessário; não substituir testes em navegador real. Fixtures isoladas e teardown.
- SW policy/harness: respostas basic/ok, precache hash, assets, update, cache incompleto, bypass API/terceiro/POST, base paths, não apagar IDB. Build real obrigatório no gate.
- Exportação inputs, sanitização, conteúdo/status/formatos, arquivos PCM e preview.
- Error boundary, validação de URL e input, migração IndexedDB e schema antigo.
- Testes de UI/E2E por comportamento: seletores por role/label/testid estáveis; não depender só de posição visual ou sleep. Espere estado observável.

### Matriz E2E (criar suíte Playwright se disponível e documentar)
| ID | Fluxo | Resultado esperado |
|---|---|---|
| E01 | Instalação limpa e boot dev | Sem console error inesperado; nenhum SW dev |
| E02 | Produção -> SW -> offline | Todas rotas/ações suportadas carregam |
| E03 | Novo rascunho via modelo | ID único, origem e status corretos |
| E04 | Editar/reordenar/salvar/reload | Conteúdo persistido e histórico correto |
| E05 | Publicar -> editar | Bloqueado; revisão nova explícita |
| E06 | Comparar/restaurar snapshot | Nova revisão sem dano histórico |
| E07 | Duas abas salvando | Conflito real, sem perda silenciosa |
| E08 | Navegar com draft sujo | Guard funciona em links, voltar e busca |
| E09 | Exportar backup -> restore limpo | Round trip sem perdas |
| E10 | Mesclar durante outra gravação | Locais preservados; plano atualizado |
| E11 | Backup inválido/grande/quota | Sem falsa confirmação e sem alteração |
| E12 | Todos 20 arquivos PCM offline | Downloads hash-identical ao original |
| E13 | Prévia 20 Office, se pronta | Conteúdo real de leitura, sem rede |
| E14 | MD/PDF/DOCX offline | Formatos válidos, legíveis e com status |
| E15 | Temas e preferências | Persistem e sistema reage corretamente |
| E16 | Favoritos/fixados/recentes | Persistem, IDs distintos, sem tocar revisão |
| E17 | Busca/filtros/sort/atalhos | Resultados relevantes e teclado funcional |
| E18 | 320/390/768/1440 px | Sem conteúdo crítico cortado/scroll global |
| E19 | Dialogs/menutab/teclado | Foco gerenciado, contraste e labels |
| E20 | Worker update com draft sujo | Não recarrega; atualização segura após salvar |
| E21 | Rede/cota/cache interrompidos | Erro honesto e recuperação |
| E22 | Base antiga/migrada/vazia | Sem reset; schema compatível |
| E23 | Limpar cache vs apagar dados site | Avisos corretos; cache não apaga IDB |
| E24 | Importação PCM snapshot | Cópias locais, nenhuma escrita externa |
| E25 | Acesso/instalação compatível | Só prometer instalação onde suportada |
| E26 | 1.000 documentos sintéticos | Busca/navegação responsivas |
| E27 | Tema claro/escuro + 200% zoom | Controles legíveis, sem perda de ação |
| E28 | Verificar rede runtime | Zero chamadas de dados a terceiros |

Além de E2E, produção deve ter zero `pageerror` inesperado e nenhum console error não explicado. Logs de falha de rede induzida em teste offline intencional devem ser separados. Não mascarar warnings relevantes.

### Comandos canônicos
Com base no gerenciador decidido, documentar equivalente. Para npm:
```bash
node --version
npm --version
npm ci
npm run lint
npm run build
npm test
npm run verify:production
npm run preview
```
Criar scripts adicionais somente quando realmente implementados, por exemplo `test:e2e`, `test:a11y`, `verify:pcm`, `verify:release`. Usar nomes coerentes e comandos multiplataforma. Não mencionar script que não existe. O gate de release deve gerar dist, validar manifest/sw/PCM e executar testes do artefato real; E2E pode ter gate separado com instruções de browser.

### Critérios de aprovação
- Instalação limpa, build, lint e testes passam. Nenhum skipped não autorizado no gate obrigatório.
- Nenhuma perda de dados/revisão em cenários de gravação, restore, merge e concorrência testados.
- 20/20 assets íntegros, precache completo, sem rede externa para funções locais.
- Todos os fluxos principais têm CTAs funcionais e tratamento de erro/vazio.
- Bugs P0 abertos impedem candidatura pública. P1 críticos impedem candidatura; P1/P2 adiados só quando alternativas honestas e impacto descrito.
- Limitações de ambiente não contam como testes aprovados. Registrar status com evidência e instrução reproduzível.

## 19. P2/P3 — PREPARAÇÃO PARA PRIMEIRA VERSÃO PÚBLICA

### Estrutura de documentação
Atualizar `README.md` e `docs/HANDOFF.md` com a arquitetura real, 20 PCM (16/4 e duas variantes 017), número real de testes, requisitos/instalação, gerenciador escolhido, offline, storage, limitações, screenshots reais quando possível, guia de uso/testes e documentação de continuidade. Eliminar descrição antiga de acervo inexistente, 21 testes, cor incorreta, suporte EN fictício ou "sem IA runtime" incompatível com capacidades configuradas.
Criar, se apropriado:
- `docs/RELEASE_VALIDATION.md`: logs/evidências, matriz de teste e riscos.
- `docs/CONTINUATION.md`: etapa atual e próxima ação.
- `docs/DATA_SCHEMA.md`: stores, migrações, invariantes, backup, limites e privacidade.
- `docs/TESTING.md`: comandos, fixtures e checklist físico/mobile.
- `docs/DEPLOYMENT.md`: como compilar e servir dist/ por HTTPS, root/base path, SW scope/update, instalação e rollback.
- `docs/SECURITY.md` ou `SECURITY.md`: reporte de falha, riscos e controles.
- `CHANGELOG.md`: mudanças reais e decisão de versão.
- `CONTRIBUTING.md`: setup, testes, estilo, contribuição sem segredos.
- `docs/PRIVACY_DRAFT.md`, `docs/TERMS_DRAFT.md`, `docs/LICENSE_DECISION.md`: textos preliminares, sinalizar pendência de validação e aprovação.
- `docs/PCM_INVENTORY.md` ou JSON: inventário e hashes dos 20 originais.

### Preparação de hospedagem sem gasto
- O projeto é SPA estático, preferir opção gratuita de hospedagem estática (Cloudflare Pages ou GitHub Pages, dependendo da aprovação e condições do serviço).
- Não provisionar backend, bucket, domínio, banco, API, plano pago nem subir site automaticamente. Preparar instruções e arquivos de configuração para uma opção, sem forçar dependência.
- Verificar caminhos /dist, hash routes, base URL, assets, SW no scope correto, HTTPS, mime-types Office, CSP e cache-control: index/sw/manifest coerentes, assets hashed imutáveis quando aplicável, não cachear conteúdo local do usuário via servidor.
- Separar deploy preview vs produção, nunca usar um preview como instalação pública comprovada.
- Preparar GitHub Actions ou CI genérico com Node LTS e clean install, lint, build, testes, verificação assets e artefatos. Não publicar nem criar repositório/push sem autorização explícita. Evitar tokens de escrita, permissões mínimas.
- Rollback técnico da versão deve preservar IndexedDB e compatibilidade (ou detectar versionamento incompatível com mensagem e instruções). Não recomendar limpar dados do site como correção de rotina.

### Teste real com pessoas e critérios de usabilidade
Propor teste curto sem coleta de informação sensível, com 3 usuários técnicos voluntários, em desktop e celular. Tarefas: achar PCM-MAN-005; distinguir as duas variantes 017; baixar original offline; criar rascunho de um modelo; salvar e abrir novamente; consultar revisão; gerar backup e restaurar num perfil isolado. Observar erros, tempo, cliques e dúvidas; não inventar feedback ou realizar publicação/recrutamento sem autorização.
Critérios sugeridos: conseguir encontrar item em até poucos passos, finalizar tarefa sem instrução externa, entender diferença entre referência e publicação, confirmar estado salvo e backup. Registrar apenas dados anônimos ou fictícios, não alegar teste realizado sem execução.

## 20. ROADMAP E ORDEM DE IMPLEMENTAÇÃO (NÃO PULAR GATES)

| Etapa | Prioridade | Escopo | Saída mínima |
|---|---|---|---|
| 0 | P0 | Inventário + instalação limpa | baseline, lock e gate reproduzível |
| 1 | P0 | IndexedDB/concorrência/backup/guard | proteção contra perda, testes de falha |
| 2 | P0 | Offline e integridade PCM | SW e 20/20, teste de produção |
| 3 | P1 | Layout responsivo/acessibilidade | sidebar/mobile, teclado, contraste |
| 4 | P1 | Produtividade | favoritos, fixados, acesso recente, busca/ordenação |
| 5 | P1 | Documentos | preview Office local, exportadores e revisão com qualidade |
| 6 | P2 | Preferências/instalação/ajuda | onboarding leve, ajustes e identidade sem inventar assets |
| 7 | P1 | Performance e validação | matriz de testes, regressões e documentação |
| 8 | P3 | Distribuição preparada | CI, handoff, drafts, licença e autorização pendentes |

A ordem pode mudar somente para desbloquear uma dependência real. Não gastar todo o ciclo em layout antes de concluir estabilidade. Não adicionar centenas de funcionalidades de uma vez. Entregue o máximo possível com qualidade, priorizando o trabalho que o AI Studio consegue executar e deixando Antigravity apenas o que exige ambiente externo, navegador específico, CI remota, distribuição autorizada ou teste físico.

## 21. MODELO OBRIGATÓRIO DE RELATÓRIO FINAL DA EXECUÇÃO

Não escreva um relatório meramente promocional. Forneça:
1. **Resumo da versão:** o que foi realmente alterado, estado de candidatura (não publicado).
2. **Problemas encontrados/corrigidos:** descrição, causa, arquivos, evidência.
3. **Tabela de etapas:** P0/P1/P2/P3, situação, gate e evidência.
4. **Testes executados:** comandos, ambiente, PASS/FAIL/SKIP, contagem real, data, outputs relevantes. Se corrigir e repetir, informar resultado inicial e final.
5. **Integridade do Acervo PCM:** 20/20 arquivos esperados, 16 XLSX + 4 DOCX, hashes, build, precache, downloads e prévias (se implementadas).
6. **Backup/concorrência:** quais cenários reais foram reproduzidos, testados e aprovados; quais dependem de E2E/ambiente externo.
7. **Responsividade/acessibilidade:** viewports/temas efetivamente testados, violações abertas e capturas reais se disponíveis.
8. **Desempenho:** métricas antes/depois comparáveis, tamanho do bundle/precache e impactos.
9. **Privacidade/segurança/licenças:** estado de dependências, fontes, requests externos, direitos de redistribuição e decisões pendentes.
10. **Pendências e justificativas:** não esconder falha; identificar ações que exigem Thiago ou Antigravity.
11. **Handoff:** caminho dos documentos atualizados, próximo comando e próximo item.
12. **Veredito:** “Apto para avaliação de usuário”, “Candidato técnico condicionado” ou “Bloqueado para publicação”, com motivo. Não declarar ausência total de bugs, aprovação industrial, licença final, instalação PWA ou publicação sem evidência.

## 22. COMANDO FINAL

Comece **agora** pela Etapa 0 e P0. Aplique a correção de dependências, execute e registre o gate; depois reproduza e corrija concorrência, backup e proteção de rascunho; avance para offline, integridade PCM, responsividade, produtividade, prévias e documentação, sem ignorar falhas.

Faça alterações reais no código existente. Continue automaticamente até o limite seguro da sessão. Não interrompa para perguntar sobre decisões pequenas e reversíveis dentro deste protocolo. Interrompa apenas ações externas/irreversíveis ou decisões exclusivas de marca/licença/dados. Quando uma dessas decisões bloquear apenas uma parte, registre-a e prossiga em tarefas independentes.

Não substitua o produto por um novo design. Não altere arquivos originais do acervo. Não apague dados. Não crie backend, integração de IA ou custo de operação. Não publique. Não seja superficial. Teste antes de declarar conclusão. Atualize continuamente `docs/CONTINUATION.md` para permitir retomada imediata. Finalize com um checkpoint funcional e um relatório verificável.

**Inicie a execução e não apenas descreva o que faria.**
