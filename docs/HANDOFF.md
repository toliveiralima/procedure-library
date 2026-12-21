# Handoff Técnico — Procedure Library (Google Antigravity)

Este documento consolida o estado técnico real do projeto **Procedure Library** ao final do ciclo de preparação no AI Studio, servindo de guia direto para continuidade no **Google Antigravity** sem alterar escopo, marca ou regras já consolidadas.

---

## 1. Propósito e Regras de Negócio Inegociáveis

1. **Identidade preservada**: nome **Procedure Library**, paleta principal azul royal (`#004AC6` claro / `#60A5FA` escuro), acento secundário índigo (`#4338CA` / `#A5B4FC`), superfícies discretas em cinza-azul no modo escuro (nunca preto puro) e slot reservado `[data-logo-slot="official"]` oculto enquanto vazio.
2. **Papel claro invariável para documentos**: a visualização de detalhe (`DetailPage`), a pré-visualização do editor (`EditorPage`) e os arquivos exportados (`MD`, `PDF`, `DOCX`) mantêm sempre fundo em papel claro (`#FFFFFF`, classe `.paper-sheet`), independentemente do tema da interface.
3. **Separação entre material de referência e procedimento validado**:
   - Registros iniciais têm `isDemoData: true` e usam exclusivamente pessoas/equipamentos fictícios (ex.: `Ana Souza`, `PROC-EQP-042`).
   - Nenhum procedimento de segurança, elétrica, pneumática ou LOTO deve ser tratado como validado para campo sem revisão formal por profissional habilitado.
   - O campo `author` representa **responsável declarado**, não assinatura digital autenticada.
4. **Imutabilidade e revisões não destrutivas**:
   - Versões com status `Publicado` ou `Arquivado` são somente leitura no editor.
   - Alterar um documento publicado cria nova revisão (`Em revisão` ou `Rascunho`) preservando os snapshots publicados anteriores (`immutable: true`) no array `history`.
   - Restaurar uma versão histórica (`restoreSnapshotAsNewRevision`) cria sempre uma **nova revisão** (`vX.Y-rev`) preservando a versão vigente e todo o histórico.
5. **Isolamento completo da importação PCM Direto**:
   - A tela `/importacoes` lê apenas snapshots JSON exportados previamente (`PcmDiretoSnapshot`), valida compatibilidade, sinaliza duplicidades/conflitos e importa apenas **cópias locais em rascunho** ou novas revisões locais preservando `originUrl`.
   - Nenhuma escrita, exclusão ou sincronização automática é feita no sistema externo PCM Direto.

---

## 2. Arquitetura Real e Estrutura de Arquivos

Aplicação SPA puramente client-side em **React 19 + TypeScript + Vite 8 + Tailwind CSS v4** com roteamento `HashRouter`:

| Caminho | Responsabilidade |
| --- | --- |
| `index.html` | Entrada HTML (`lang="pt-BR"`), meta tags, `manifest.webmanifest`, `theme-color`, fontes externas (com fallback local) e script síncrono anti-flash de tema (`procedure_library_theme`). |
| `public/manifest.webmanifest` | Web App Manifest nativo com `icons: []` preservado até fornecimento de ícone oficial. |
| `vite.config.ts` | Configuração Vite 8 + gancho `closeBundle` (`apply: 'build'`) que gera `dist/sw.js` apenas em produção. |
| `scripts/generateSw.ts` | Gerador build-time de `dist/sw.js` com hash SHA-256 sobre todos os ativos de `dist/` (incluindo chunks *lazy*). |
| `src/utils/swPolicy.ts` | Regras puras testáveis de validação do manifest, montagem do precache, bloqueio de URLs externas/APIs e limpeza seletiva de caches. |
| `src/utils/offlineSw.ts` | Registro de produção (`/sw.js`), verificação via `MessageChannel` (`VERIFY_PRECACHE`) e confirmação explícita de atualização (`SKIP_WAITING`). |
| `src/index.css` | Tokens semânticos claros/escuros (`@theme`), suporte a `prefers-reduced-motion`, regras `.paper-sheet` e `@media print`. |
| `src/App.tsx` | Roteamento `HashRouter` com `React.lazy` para páginas secundárias (`LibraryPage`, `TemplatesPage`, `DetailPage`, `EditorPage`, `RevisionsPage`, `ImportsPage`, `SettingsPage`). |
| `src/context/LibraryContext.tsx` | Estado global do acervo, tema (`light`/`dark`/`system`), busca global, filtros persistentes, toasts, mudanças entre abas e estado verificado do Service Worker (`offlineReady`, `swUpdateAvailable`, bloqueio de reload com rascunho sujo). |
| `src/db/indexedDb.ts` | Camada `IndexedDB` (`procedure_library_db` v1), seeding automático na primeira execução, `BroadcastChannel` (`procedure_library_sync`) e tradução de erros (`formatPersistenceError`). |
| `src/types/procedure.ts` | Contratos TypeScript (`ProcedureDocument`, `ProcedureSnapshot`, `ProcedureTemplate`, `AppPreferences`, `PcmDiretoSnapshot`, `LibraryBackupPayload`). |
| `src/data/seedData.ts` | `SCHEMA_VERSION = 1`, `DEFAULT_PREFERENCES`, 3 modelos (`SEED_TEMPLATES`), 5 procedimentos demo (`SEED_DOCUMENTS`) e `DEMO_PCM_SNAPSHOT`. |
| `src/utils/procedureLogic.ts` | Regras puras de criação, duplicação, versionamento, diff de etapas, filtros, sanitização de URLs (`isSafeReferenceUrl`) e remoção de caracteres de controle (`stripUnsafeControlChars`). |
| `src/utils/importBackup.ts` | Validação estrutural e de tamanho (`MAX_IMPORT_BYTES`), criação/parsing de backup versionado e importação/mapeamento PCM Direto. |
| `src/utils/download.ts` | Utilitário leve de download (`triggerDownload`, `downloadJson`) desacoplado de `docx`/`jspdf`. |
| `src/utils/exporters.ts` | Validação de exportabilidade (`assertExportableDocument`), sanitização de nomes (`safeFilename`) e geração real de `.md`, `.pdf` (`jspdf`) e `.docx` (`docx`). |
| `src/components/*` | `AppShell.tsx` (indicador honesto `Offline pronto` e barra de confirmação de atualização), `StatusBadge.tsx`, `ConfirmDialog.tsx`, `ExportModal.tsx` (carrega `exporters.ts` sob demanda). |
| `tests/swVmHarness.ts` | Harness isolado em `node:vm` com dublês de `CacheStorage`, `Cache`, `Request`, `Response` e `fetch` para executar o `sw.js` real gerado no build. |
| `tests/procedureLibrary.test.ts` | 21 testes automatizados (`node:test`) com fixtures isoladas cobrindo domínio, confiabilidade, manifest, política e execução do `sw.js` em `node:vm`. |
| `design/` | Artefatos HTML/prompt originais exportados do Stitch (referência histórica de design). |

### Nota sobre dependências em `package.json`

- **Usadas no app atual**: `react`, `react-dom`, `react-router-dom`, `lucide-react`, `docx`, `jspdf`, `@tailwindcss/vite`, `tailwindcss`, `@vitejs/plugin-react`, `vite`, `typescript`, `tsx`.
- **Presentes do template inicial, sem uso em runtime no MVP atual**: `@google/genai`, `express`, `dotenv`, `@types/express`. Não foram removidas para preservar o conjunto de dependências existente; podem ser auditadas ou removidas em uma limpeza futura caso o projeto continue 100% client-side.
- **Resultado do build após code splitting**: chunk inicial `index-*.js` reduzido de `1.411,36 kB` (`398,54 kB` gzip) para `554,11 kB` (`163,45 kB` gzip), isolando `exporters-*.js` (`647,17 kB` / `203,06 kB` gzip) e páginas secundárias em chunks carregados sob demanda.

---

## 3. Comandos Verificados (`package.json`)

Todos os comandos abaixo foram executados e verificados no ambiente atual (Node `v22.24.0`):

| Comando | O que executa | Observações |
| --- | --- | --- |
| `npm install` | Instala dependências do `package.json`. | — |
| `npm run dev` | `vite --port=3000 --host=0.0.0.0` | Servidor local na porta 3000. |
| `npm test` | `node --test tests/procedureLibrary.test.ts` | Usa type-stripping nativo do Node 22. |
| `npx tsx --test tests/procedureLibrary.test.ts` | Executa a mesma suíte via `tsx`. | Alternativa recomendada se rodar em Node 20. |
| `npm run lint` | `tsc --noEmit` | Checagem estrita de tipos TypeScript. |
| `npm run build` | `vite build` | Gera pacote de produção em `dist/`. |
| `npm run preview` | `vite preview` | Serve `dist/` localmente para validação. |
| `npm run clean` | `rm -rf dist server.js` | Limpa artefatos de build. |

---

## 4. Armazenamento, Schema e Limites

### `IndexedDB` (`procedure_library_db`, versão `1`)
- **`documents`** (`keyPath: 'id'`, índices `category`, `status`): armazena `ProcedureDocument` completo com `history: ProcedureSnapshot[]` e `revisionToken`.
- **`templates`** (`keyPath: 'id'`): armazena `ProcedureTemplate` separados dos documentos.
- **`preferences`** (`keyPath: 'id'`, registro `'default'`): armazena `defaultAuthor`, `language`, `defaultExportFormat`, `theme` e `updatedAt`.
- **Fallback e alertas de persistência**: `formatPersistenceError` traduz `QuotaExceededError`, `NS_ERROR_DOM_QUOTA_REACHED`, `SecurityError`, `AbortError`, `InvalidStateError` e `onblocked` para mensagens acionáveis em `pt-BR`.

### `localStorage`
- Chave `procedure_library_theme` (`'light' | 'dark' | 'system'`): evita flash de tema antes da hidratação do React e funciona mesmo se o IndexedDB estiver restrito.

### Limpeza de cache vs. exclusão de dados do site
- **Limpar apenas o cache (arquivos temporários/assets HTTP)** preserva os dados no `IndexedDB` e `localStorage`.
- **Excluir dados do site / cookies e armazenamento local / IndexedDB** apaga irreversivelmente procedimentos criados, rascunhos, revisões e preferências não exportadas em backup JSON.

### Validação de Importação e Backup (`importBackup.ts`)
- **Tamanho máximo**: `MAX_IMPORT_BYTES = 5 * 1024 * 1024` (5 MB) verificado antes de `file.text()` na UI e antes de `JSON.parse()` nos parsers.
- **Schema**: `SCHEMA_VERSION = 1`. Versões `<= 0`, não inteiras, `NaN` ou `> SCHEMA_VERSION` são rejeitadas.
- **Integridade**:
  - Backups exigem `app === 'Procedure Library'`, listas `documents` e `templates` válidas, `preferences` com enums válidos (`pt-BR`/`en`, `docx`/`pdf`/`md`, `light`/`dark`/`system`) e rejeitam IDs duplicados (documentos, modelos, parâmetros, itens de segurança, etapas) e referências órfãs `MOD-*`.
  - Snapshots PCM Direto aceitam apenas `.json` (`.zip` exibe erro explícito na UI), exigem `id` e `title` não vazios, sinalizam duplicidade interna (`duplicate`) e conflito com acervo local (`conflict`).
- **Segurança contra dados não confiáveis**:
  - `originUrl` bloqueia esquemas `javascript:`, `data:`, `vbscript:` e `file:`.
  - `stripUnsafeControlChars` remove caracteres de controle ASCII/XML inválidos (`\u0000–\u0008`, `\u000B`, `\u000C`, `\u000E–\u001F`, `\u007F`).
  - Objetos de entrada são reconstruídos por whitelist de propriedades para evitar poluição de protótipo ou campos extras arbitrários.

---

## 5. Exportações (`MD`, `PDF`, `DOCX`)

- **Pré-condição (`assertExportableDocument`)**: exige `id` e `title` preenchidos e ao menos um conteúdo em `params`, `safetyItems`, `steps` ou `safetySummary`. Seções vazias individuais geram texto fallback explícito em `pt-BR`.
- **Nomes de arquivo (`safeFilename`)**: remove caracteres especiais, sequências `..` e barras para evitar path traversal.
- **Markdown (`.md`)**: cabeçalho YAML com escape de aspas/barras invertidas (`escapeYamlScalar`) e escape de pipes `|` em tabelas (`escapeMdTableCell`).
- **PDF (`.pdf`)**: gerado via `jspdf` em A4, paleta clara fixa, paginação automática e rodapé com código/versão/página.
- **Word (`.docx`)**: gerado via `docx` com tabelas de parâmetros, lista de EPIs/riscos e etapas numeradas.

---

## 6. Riscos Conhecidos e Limitações Atuais

1. **Dependência de CDN para fontes externas**: `index.html` referencia Google Fonts (`Manrope` e `Fira Code`). O Service Worker não intercepta nem faz cache de origens externas; offline, o navegador utiliza o fallback local (`system-ui`, `monospace`) sem alegar que fontes externas foram baixadas.
2. **Instalação PWA limitada pela ausência de ícones oficiais**: verificado que não existem arquivos `.png`, `.svg`, `.ico` ou `.webp` em `public/`, `src/` ou `design/`. Por isso, `public/manifest.webmanifest` e `dist/manifest.webmanifest` mantêm `icons: []` para preservar o slot oficial sem inventar ícone de marca. Sem ícones PNG (`192x192` e `512x512`) aprovados, navegadores compatíveis não oferecem instalação PWA completa, embora o Service Worker e o carregamento offline em produção funcionem normalmente.
3. **Fontes padrão `jspdf` (`helvetica`)**: caracteres Unicode fora de Latin-1 estendido (ex.: alguns símbolos especiais) podem não renderizar perfeitamente no PDF padrão sem embutir fonte TTF customizada.
4. **Idioma `en`**: seletor em Configurações existe estruturalmente (`pt-BR` ativo, `en` preparado), porém os textos da interface ainda estão exclusivamente em `pt-BR`.
5. **Cota de navegador e perda sem backup**: todos os dados vivem exclusivamente no navegador local; não há sincronização remota.
6. **Validação em navegador desktop/mobile real ainda recomendada**: o ciclo de produção do Service Worker **foi validado** neste ambiente via Chromium headless shell (`155.0.8059.12`, Playwright pré-instalado em `/ms-playwright`) servindo uma cópia isolada de `dist/` em `127.0.0.1` efêmero; permanecem pendentes inspeção visual/tátil em dispositivos físicos (`320/390/768/1440px`), abertura dos arquivos exportados em Word/LibreOffice/leitores PDF e teste real de fontes externas sob rede instável.

---

## 7. Testes Executados vs. Testes Pendentes

### Já executados e aprovados neste checkpoint
- `npm test` (`node --test tests/procedureLibrary.test.ts`) e `npx tsx --test tests/procedureLibrary.test.ts`: **21/21 testes aprovados** cobrindo:
  - Criação por modelo, duplicação e reordenação de etapas;
  - Fluxo completo de versionamento (`Rascunho` -> `Publicado` imutável -> `Em revisão` -> `Rascunho` -> `Arquivado`);
  - Busca e filtros combinados;
  - Importação PCM Direto (validação, conflito, duplicidade interna, cópia isolada);
  - Geração real de `MD`, `PDF` (`arraybuffer > 500B`) e `DOCX` (`Buffer > 1000B`);
  - Round-trip de backup JSON com fixtures isoladas e restauração não destrutiva de revisões;
  - Limite de 5 MB, JSON corrompido, versões desconhecidas de schema e enums inválidos;
  - Bloqueio de URLs perigosas, caracteres de controle e sanitização YAML/tabela/filename;
  - Bloqueio de IDs duplicados e referências órfãs `MOD-*`;
  - Tradução de erros de cota/segurança/aborto do `IndexedDB` e rejeição de exportação vazia/sem título;
  - Validação do `public/manifest.webmanifest` preservando `icons: []`;
  - Geração do `sw.js` em fixture isolada com todos os chunks *lazy*, rotação de cache por hash SHA-256 e ausência de `skipWaiting()` automático no `install`;
  - Política de `fetch` restrita a *same-origin* precache + fallback `/index.html`, bloqueando APIs, origens externas/fontes/documentos e preservando caches fora do prefixo e `IndexedDB`;
  - Execução em ambiente isolado (`node:vm` + dublês de `CacheStorage`/`fetch`) do SW gerado em fixture e do artefato real `dist/sw.js`: ciclo completo offline com *query string* (`/?doc=...`, `/biblioteca?q=...`, `/index.html?v=2`) e chunks *lazy* (`EditorPage`, `RevisionsPage`, `exporters`), limpeza de cache parcial em falha de instalação (HTTP 500 / resposta `opaque`) preservando versão anterior e outros caches, bloqueio de prontidão falsa quando falta recurso, resposta não-`ok` (`503`, também ignorada na leitura do cache) ou não-`basic` (`cors`), exclusão de `/api`, `/auth`, `/oauth`, `/graphql`, terceiros e métodos não-`GET`, e verificação estrita de paridade do `dist/sw.js` (`PRECACHE_URLS`, hash SHA-256 e código-fonte do gerador) e do `dist/manifest.webmanifest`.
- `npm run lint` (`tsc --noEmit`): **0 erros**.
- `npm run build` (`vite build`) + inspeção real de `dist/`: **compilação bem-sucedida**, gerando `dist/manifest.webmanifest` (`396 B`, `icons: []`), `dist/index.html` (`2111 B`) e `dist/sw.js` (`5608 B`, `procedure-library-precache-v1-e76b770ee39b`) com **24 entradas no precache** (`22` ativos em `/assets/*` incluindo chunks *lazy* e exportadores + `/index.html` + `/manifest.webmanifest`).
- **E2E isolado em Chromium headless shell (`155.0.8059.12`, Playwright pré-instalado fora do PATH em `/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell`) sobre cópia temporária de `dist/` em `127.0.0.1:64414`** (sem alterar preview nem instalar pacotes):
  - **Online**: registro em `http://127.0.0.1:64414/`, cache único `procedure-library-precache-v1-e76b770ee39b` com **24/24** entradas `basic`/`200`, `hasExternalEntry: false`, `hasApiEntry: false`, `/api/ping` `GET`/`POST` respondendo direto do servidor, selo acessível `"Offline pronto"`.
  - **Offline (`setOffline(true)`)**: recarga com *query string* `/?doc=PROC-EQP-042&offline=1` retornou `200` com **0 requisições chegando ao servidor** (`offlineServerHitsTotal: 0`); rotas *lazy* `#/biblioteca`, `#/revisoes` e `#/editor/CHK-MNT-019` carregaram offline; `/api/ping` `GET` e `POST` falharam com `net::ERR_INTERNET_DISCONNECTED` (confirmando bypass, únicos 2 erros de console esperados); **0 `pageerror`**; exportações *lazy* reais concluídas offline: `CHK-MNT-019_v1.1-rev.md` (`1739 B`), `CHK-MNT-019_v1.1-rev.pdf` (`6938 B`) e `CHK-MNT-019_v1.1-rev.docx` (`10717 B`).
  - **Atualização `waiting` com rascunho fictício**: editado `#field-title` sem salvar e disparado `reg.update()` para `v1-e2e-update2`; banner `"Nova versão offline disponível"` exibido com alerta de alterações pendentes e botão `"Atualizar e recarregar"` **desabilitado** (`disabledWhileDirty: true`); após `1,5 s` não houve auto-reload e o rascunho permaneceu intacto (`draftPreservedNoAutoReload: true`). Após salvar rascunho, botão habilitou (`disabledAfterSave: false`); confirmação explícita recarregou para `procedure-library-precache-v1-e2e-update2`, removeu o cache antigo (`oldCacheCleanedUp: true`) e preservou o rascunho salvo no `IndexedDB` (`savedDraftPersistedAfterUpgrade: true`).
  - **Nota sobre fontes externas**: nenhuma falha externa foi emitida pelo carregamento headless isolado (`externalFailedRequests: []`).
- Correções adicionais aplicadas nesta revisão: `VERIFY_PRECACHE` e `matchPrecacheEntry` passaram a exigir `res.ok && res.type === 'basic'` (alinhados ao `install`); `src/utils/offlineSw.ts` passou a limpar `userApprovedReload` e `updateWaiting` no `controllerchange` e observar `reg.installing` já presente no registro.

### Pendentes (executar no Antigravity / ambiente com navegador)
- Testes visuais e de responsividade em **320px, 390px, 768px e 1440px** nos modos Claro, Escuro e Sistema (incluindo verificação de ausência de scroll horizontal indevido e alvos de toque `>= 44px` no mobile).
- Teste E2E multi-aba real de conflito via `BroadcastChannel` entre duas abas.
- Abertura manual dos arquivos exportados (`.md`, `.pdf`, `.docx`) em leitores reais (Word/LibreOffice Writer, leitor PDF, visualizador Markdown).
- Teste manual em `npm run dev` confirmando ausência de registro do Service Worker e teste de instalação PWA assim que ícones oficiais forem fornecidos (`icons: []` atual).

---

## 8. Roteiro de Smoke Test Manual Técnico

Execute após `npm run build && npm run preview` (ou `npm run dev`):

1. **Boot & Tema**: abrir `/` em desktop e mobile; alternar entre **Claro**, **Escuro** e **Sistema** em `/configuracoes`, recarregar a página (`F5`) e confirmar ausência de flash e persistência do tema e dos 5 documentos demo.
2. **Busca & Filtros**: usar `/` no desktop na barra de busca global; em `/biblioteca`, combinar categoria + status + texto, entrar em um documento, clicar em **Voltar** e confirmar preservação dos filtros; testar chip removível e **Limpar filtros**.
3. **Criação & Edição em Blocos**: em `/modelos`, criar rascunho a partir de `MOD-EQP-01`; editar título, reordenar etapa com botão e `Alt + Seta`, testar validação tentando publicar com campo obrigatório vazio (sumário de erros GOV.UK + foco no campo), salvar rascunho e publicar localmente.
4. **Imutabilidade & Revisões**: tentar editar o documento publicado (deve estar bloqueado), abrir em `/revisoes`, criar nova revisão ou restaurar uma versão anterior e confirmar que a versão publicada anterior permanece `Publicado (imutável)` na tabela de histórico.
5. **Papel Claro & Exportação**: abrir `/detalhe/PROC-EQP-042` com tema **Escuro** ativo; confirmar que a folha `.paper-sheet` permanece clara; exportar `.md`, `.pdf` e `.docx` e abrir os 3 arquivos localmente.
6. **Importação PCM Direto**: em `/importacoes`, baixar o snapshot JSON de exemplo, reimportá-lo (e também testar um JSON inválido / um `.zip` para validar feedback de erro), importar um item compatível e outro conflitante como cópia e confirmar que viram rascunhos locais com `originUrl` preservado.
7. **Backup & Restauração**: em `/configuracoes`, gerar backup JSON, alterar/criar um rascunho, restaurar o backup gerado e confirmar recuperação exata após confirmação explícita.
8. **Multi-aba (`BroadcastChannel`)**: abrir `/editor/CHK-MNT-019` em duas abas, salvar na Aba A e confirmar alerta de conflito na Aba B com opção de manter cópia ou carregar versão mais recente.
9. **Offline real (`vite preview` em produção)**: rodar `npm run build && npm run preview`, confirmar `Service Worker` ativo e indicador **Offline pronto**, ativar **Offline** no DevTools, recarregar e validar consulta, busca, edição com rascunho, revisões e exportações `PDF`/`DOCX`/`MD`. Confirmar também que em `npm run dev` nenhum Service Worker é registrado.

---

## 9. Próximos Passos Recomendados no Google Antigravity

1. Executar o **Smoke Test Manual** acima e adicionar suíte E2E (ex.: Playwright) cobrindo `IndexedDB`, responsividade (`320/390/768/1440px`) e abertura de fluxos offline.
2. Definir e registrar oficialmente a **licença do repositório** após aprovação do responsável pelo projeto.
3. Decidir sobre o escopo futuro já documentado em `/configuracoes` (sem misturar ao MVP atual):
   - remoção ou uso efetivo das dependências ociosas do template (`@google/genai`, `express`, `dotenv`);
   - empacotamento local das fontes `Manrope` e `Fira Code` para uso 100% offline sem fallback;
   - tradução completa para `EN` caso o seletor de idioma seja ativado;
   - eventual sincronização remota ou importação incremental PCM Direto somente mediante nova especificação aprovada.

---

## 10. Checklist Antes de Publicar (Pré-Deploy)

- [ ] Licença do projeto aprovada e incluída no repositório.
- [ ] Smoke test manual completo aprovado em desktop e mobile (`320/390/768/1440px`) nos temas claro e escuro.
- [ ] Revisão das cópias e avisos de segurança (`dados fictícios`, `responsável declarado`, exigência de validação técnica qualificada).
- [ ] Decisão sobre manter dados demonstrativos iniciais ou limpar/ajustar o seed inicial para ambiente alvo.
- [ ] Auditoria de `package.json` (remover dependências de servidor/IA não utilizadas se o deploy permanecer SPA estático).
- [ ] `npm test`, `npm run lint` e `npm run build` passando limpos no commit candidato a release.
- [ ] Verificação de ausência de chaves, credenciais, tokens ou dados pessoais no repositório e no bundle `dist/`.

---

## 11. Atualização — Execução do Protocolo Mestre (`0.1.0-beta.1`)

- **Baseline e dependências (`package.json`, `vite.config.ts`, `.env.example`, `index.html`)**: pacote renomeado para `procedure-library` (`0.1.0-beta.1`, `engines.node >=22.12.0`); removidas dependências ociosas/conflitantes (`@google/genai`, `dotenv`, `express`, `@types/express`, `autoprefixer`, `esbuild`); `__dirname` substituído por `fileURLToPath(import.meta.url)`; links externos Google Fonts removidos de `index.html` (zero requests de terceiros em runtime).
- **Persistência e concorrência (`src/db/indexedDb.ts`, `src/utils/importBackup.ts`, `src/context/LibraryContext.tsx`)**: `PersistenceError` tipado; política CAS/geração/imutabilidade (`evaluateDocumentWritePolicy`); `datasetGeneration` via chave reservada `__meta__` em `preferences` (sem migrar versão do banco); `patchPreferences` e `mergeBackupAtomic` transacionais; validação do backup **antes** do download; remoção de BOM UTF-8, bloqueio de chaves inseguras, validação ISO de datas e análise idêntico/divergente; `createHashRouter` + `useBlocker` com `ConfirmDialog` global contra perda de rascunho.
- **Offline e integridade PCM (`scripts/verifyPcm.ts`, `scripts/generateSw.ts`)**: verificação automatizada confirmando **20/20** arquivos originais (`biblioteca-v2/` ↔ `PCM_CATALOG` ↔ `dist/assets` SHA-256 ↔ `dist/sw.js`), **6.214.489 bytes** intactos. Inventário completo em `docs/PCM_INVENTORY.md`.
- **Produtividade e revisões**: favoritos/recentes sem mutar metadados de documentos (`DetailPage`, `PcmLibraryPage`, `OverviewPage`), limpeza de `lastApproval` em cópias/novas revisões/edições, detecção de reordenação de etapas em `computeDocumentDiff` e atalho `Ctrl/Cmd+K`.
- **Continuação e validação**: ver `docs/CONTINUATION.md` e `docs/RELEASE_VALIDATION.md`.

---

## 12. Atualização — Execução do Protocolo Mestre V2.0 (`0.1.0-beta.1`)

- **Design system preto neutro (`src/index.css`, `index.html`, `src/context/LibraryContext.tsx`)**: tema escuro migrado para preto neutro (`#000000`, `#080808`, `#101010`, `#181818`, `#222222`, `#2B2B2B`, textos `#F5F5F5`/`#B3B3B3`/`#929292`) e tema claro refinado (`#F7F8FA`, `#FFFFFF`, `#F1F3F5`, `#E2E5E9`, textos `#171717`/`#525252`), mantendo destaque azul royal e `.paper-sheet` sempre claro.
- **App Shell e produtividade (`AppShell.tsx`, `OverviewPage.tsx`, `LibraryPage.tsx`, `EditorPage.tsx`)**: sidebar desktop recolhível agrupada (`PRINCIPAL`, `RECURSOS`, `SISTEMA`), *breadcrumbs*, KPIs reais e estimativa de armazenamento na Visão Geral, filtros de favoritos/origem + ordenação + selo `Demo` + exportação rápida na Biblioteca, atalho `Ctrl/Cmd+S` e resumo de preenchimento no Editor.
- **Modelos, exportação e configurações (`seedData.ts`, `exporters.ts`, `SettingsPage.tsx`, `tmp/verify-a11y-complete.mjs`)**: 10 modelos estruturais genéricos editáveis adicionados aos 3 originais (13 no total, sem parâmetros operacionais inventados); PDF com cabeçalho responsivo e tabela zebrada de parâmetros; `@media print` reforçado; nova seção de ajuda/atalhos/privacidade/cache em Configurações; caminhos fixos removidos de `tmp/verify-a11y-complete.mjs`.
- **Verificação real desta rodada**: `compile_applet` aprovado, `lint_applet` (`tsc --noEmit`) com 0 erros, `npm run verify:pcm` **20/20** (`6.214.489 bytes`), `npm run verify:production` exit 0 com **33/33 testes aprovados**. Ver `CHANGELOG.md`, `docs/CONTINUATION.md` e `docs/RELEASE_VALIDATION.md`.

---

## 13. Atualização — Execução do Protocolo Mestre V3.0 (`0.1.0-beta.1`)

- **Segurança de precache SW e manifest (`src/utils/swPolicy.ts`, `public/manifest.webmanifest`)**: excluídos `assets/aistudio/` e `branding/` do precache (`dist/sw.js` `v1-1bb68255d368`, **47 URLs**, `HAS_AISTUDIO: false`, `HAS_BRANDING: false`, `PCM_IN_PRECACHE: 20`); `background_color` ajustado para `#F7F8FA` mantendo `icons: []`; `public/assets/aistudio/` sinalizado para exclusão antes de hospedagem estática pública.
- **Biblioteca, Editor, Modelos, Leitura e Revisões**:
  - `LibraryPage.tsx` + `LibraryContext.tsx` + `importBackup.ts`: persistência de filtros/ordenação/scroll, **filtros salvos** (CRUD com `ConfirmDialog` e rejeição estrita de enums inválidos em backup sem bump de schema do IndexedDB), menu contextual com flip nas últimas linhas, ações rápidas mobile e estados vazios diferenciados.
  - `EditorPage.tsx`: botão **Duplicar** etapa (`handleDuplicateStep`).
  - `TemplatesPage.tsx`: busca local, filtro por categoria com contagem, contagem de campos e modal acessível de **Prévia**.
  - `DetailPage.tsx`, `RevisionsPage.tsx`, `PcmLibraryPage.tsx`, `ImportsPage.tsx`: impressão, badge dinâmico demo/local, etapas numeradas, auto-seleção da primeira pendência, indicação de etapas movidas (`movida de #X para #Y`), ordenação PCM (20 arquivos / 19 códigos únicos) e métrica dinâmica de URLs preservadas.
  - `OverviewPage.tsx` e `SettingsPage.tsx`: status de cache offline, lembrete discreto de backup (ausente ou ≥ 30 dias), scrims neutros (`bg-black/70`) e guia expandido de persistência/PWA/troca de dispositivo.
- **Identidade candidata e documentação**: 6 SVGs candidatos em `public/branding/` (não aprovados; rasterização PNG indisponível sem `rsvg-convert`/`inkscape`/`cairosvg`/Chromium). Script espelhado em `scripts/audit/verify-a11y.mjs`. Novos documentos: `docs/DESIGN_SYSTEM.md`, `docs/BRANDING.md`, `docs/TESTING.md`, `docs/PRIVACY.md` e `docs/RELEASE_CHECKLIST.md`.
- **Verificação real V3.0**: `compile_applet` aprovado, `lint_applet` (`tsc --noEmit`) **0 erros**, `npm run verify:pcm` **20/20** (`6.214.489 bytes`), `npm run verify:production` exit 0 com **35/35 testes aprovados**.

