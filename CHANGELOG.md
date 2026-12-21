# Changelog — Procedure Library

Todas as mudanças relevantes verificáveis deste repositório.

## `0.1.0-beta.1` — 2026-12-20

### Protocolo V3.0 (Refinamento, Produtividade, Identidade Candidata e Segurança de Precache)
- **Segurança de precache SW (`src/utils/swPolicy.ts`)**: excluídos `assets/aistudio/` e `branding/` do precache de produção (`dist/sw.js` com 47 entradas, 0 `aistudio`, 0 `branding`, 20 PCM; cache `procedure-library-precache-v1-1bb68255d368`).
- **Manifesto e scrims neutros (`public/manifest.webmanifest`, `ConfirmDialog.tsx`, `ExportModal.tsx`)**: `background_color` alinhado para `#F7F8FA` (mantendo `icons: []`); scrims de modais padronizados em `bg-black/70`.
- **Biblioteca (`LibraryPage.tsx`, `LibraryContext.tsx`, `types/procedure.ts`, `importBackup.ts`)**: persistência de filtros (`favoritos`, `origem`, `ordenação`) e posição de rolagem; **filtros salvos** com salvar/aplicar/renomear/excluir (validados estritamente em backup JSON sem bump de schema do IndexedDB); menu contextual por linha com inversão automática nas últimas linhas; ações rápidas de favorito/exportação no mobile; estados vazios diferenciados.
- **Editor (`EditorPage.tsx`)**: ação **Duplicar** etapa (`handleDuplicateStep`) com anúncio acessível.
- **Modelos (`TemplatesPage.tsx`)**: busca local, filtros por categoria com contagem, contagem de campos por card e modal acessível de **Prévia** (Escape, Tab trap e retorno de foco).
- **Leitura, Revisões, PCM e Importações (`DetailPage.tsx`, `RevisionsPage.tsx`, `PcmLibraryPage.tsx`, `ImportsPage.tsx`)**: botão **Imprimir**, badge dinâmico `Demonstração`/`Acervo local`, numeração de etapas, auto-seleção da primeira pendência em revisões, indicação de etapas movidas (`movida de #X para #Y`), ordenação e estado vazio com limpeza no acervo PCM (esclarecendo 20 arquivos / 19 códigos únicos) e métrica dinâmica de URLs preservadas em Importações.
- **Visão Geral e Configurações (`OverviewPage.tsx`, `SettingsPage.tsx`)**: status de prontidão offline e lembrete discreto de backup ausente ou ≥ 30 dias; guia expandido de cache vs. dados do site vs. desinstalação PWA vs. troca de dispositivo.
- **Ativos candidatos de marca (`public/branding/`)**: 6 propostas vetoriais SVG (não aprovadas, não vinculadas ao manifesto/slot oficial). Rasterização PNG não executada por ausência de `rsvg-convert`/`inkscape`/`cairosvg`/Chromium no ambiente.
- **Auditoria e documentação**: `tmp/verify-a11y-complete.mjs` espelhado em `scripts/audit/verify-a11y.mjs`; novos guias `docs/DESIGN_SYSTEM.md`, `docs/BRANDING.md`, `docs/TESTING.md`, `docs/PRIVACY.md` e `docs/RELEASE_CHECKLIST.md`.
- **Testes**: suíte ampliada de 33 para **35/35 aprovados** (incluindo `savedFilters` em backup e exclusões de `buildPrecacheList`).

### Protocolo V2.0 (UX/UI, Produtividade e Padronização)
- **Tema escuro preto neutro (P01)**: migrado de `#1B1B1B` para paleta neutra (`#000000` fundo, `#080808` sidebar, `#101010` superfície, `#181818` elevada, `#222222` hover, `#2B2B2B` borda, `#F5F5F5` / `#B3B3B3` / `#929292` textos). Tema claro refinado (`#F7F8FA` fundo, `#FFFFFF` superfície, `#F1F3F5` secundária, `#E2E5E9` borda, `#171717` / `#525252` textos). Mantido destaque azul royal (`#004AC6` / `#2957D4` / `#95B5FF`) e papel claro fixo (`.paper-sheet`).
- **App Shell com barra lateral recolhível (P03)**: navegação agrupada (`PRINCIPAL`, `RECURSOS`, `SISTEMA`), cabeçalho compacto, *breadcrumbs* em rotas internas, atalhos `Ctrl/Cmd+K` e `/`, slot reservado `[data-logo-slot="official"]` e menu mobile com `Escape`.
- **Visão Geral (P04)**: KPIs reais do IndexedDB (`Total`, `Publicados`, `Em revisão`, `Rascunhos`, `Arquivados`), distinção entre registros demo e criados/importados, estimativa de armazenamento local (`navigator.storage.estimate`), data do último backup e ações rápidas.
- **Biblioteca (P05)**: filtros de **favoritos** e **origem** (criados/importados vs. demonstrativos), ordenação (mais recentes, código A–Z, título A–Z), selo `Demo`, botão de favorito e exportação rápida por linha.
- **Editor (P06)**: atalho `Ctrl/Cmd+S` para salvar rascunho (bloqueando diálogo do navegador e respeitando versões imutáveis/modais) e resumo de preenchimento dos blocos.
- **Modelos (P08)**: preservados `MOD-EQP-01`, `MOD-CHK-02` e `MOD-SEG-01`, adicionados 10 modelos estruturais genéricos editáveis sem parâmetros operacionais fabricados (`MOD-POP-01`, `MOD-IT-01`, `MOD-INS-01`, `MOD-LUB-01`, `MOD-PM-01`, `MOD-DIA-01`, `MOD-LUP-01`, `MOD-SET-01`, `MOD-TRN-01`, `MOD-MEL-01`).
- **Exportação e impressão (P14)**: quebra de linha segura no cabeçalho do PDF, tabela zebrada com bordas para parâmetros e regras `@media print` mais limpas (papel claro forçado, remoção de diálogos/navegação e controle de quebra de página).
- **Configurações e ajuda (P19)**: seção de ajuda, atalhos de teclado, explicação de limpeza de cache vs. dados do site e exibição da versão real `0.1.0-beta.1`.
- **Scripts de auditoria (P16)**: removidos caminhos absolutos fixos de Chromium/Playwright em `tmp/verify-a11y-complete.mjs`.
- **Testes**: suíte ampliada de 32 para **33/33 aprovados** (incluindo integridade e exportação MD/PDF/DOCX dos 13 modelos).

### Protocolo V1.0 (Base Local-First Endurecida)
- Reprodutibilidade (`package.json`, `vite.config.ts`, `.env.example`, remoção de Google Fonts externas).
- Integridade PCM automatizada (`scripts/verifyPcm.ts`, **20/20** SHA-256, `6.214.489 bytes`).
- Persistência endurecida (`evaluateDocumentWritePolicy`, `datasetGeneration`, `patchPreferences`, `mergeBackupAtomic`, validação de backup antes do download, proteção `createHashRouter` + `useBlocker`).
- Favoritos, recentes, limpeza de `lastApproval` em cópias/revisões e detecção de reordenação em `computeDocumentDiff`.
