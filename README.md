# Procedure Library

Create, revise and export technical procedures and checklists locally. Sample documents are for demonstration only. Licensed under [Apache License 2.0](./LICENSE).

Aplicação web **local-first** (React + TypeScript + Vite) para consulta, edição estruturada em blocos, controle de revisões e exportação local de procedimentos técnicos, fichas de equipamento, checklists de manutenção e instruções de segurança (LOTO).

> **Aviso importante — Materiais de referência vs. procedimentos validados**
> - Os registros iniciais (`SEED_DOCUMENTS`, `SEED_TEMPLATES`, `DEMO_PCM_SNAPSHOT`) são **dados fictícios de demonstração** (`isDemoData: true`).
> - Procedimentos envolvendo energia elétrica, ar comprimido, máquinas ou bloqueio e etiquetagem (LOTO) **exigem validação formal por profissional qualificado/habilitado** antes de qualquer aplicação em campo. O registro de autoria no aplicativo é **declaratório** (sem assinatura digital autenticada).
> - **Armazenamento local e limpeza do navegador:** limpar apenas o *cache* de arquivos do navegador não apaga os dados salvos; porém, **excluir "dados do site" / cookies e dados locais / armazenamento IndexedDB** remove permanentemente rascunhos, revisões e preferências que não tenham sido exportados em backup JSON.

---

## Escopo do MVP atual

- **Visão Geral (`/`)**: indicadores reais do IndexedDB (`Total`, `Publicados`, `Em revisão`, `Rascunhos`, `Arquivados`), distinção entre registros demo e locais, status de cache offline, estimativa de armazenamento, último backup (com lembrete discreto quando ausente ou ≥ 30 dias), busca rápida e fila priorizada.
- **Biblioteca (`/biblioteca`)**: busca por código, título, responsável, parâmetro ou etapa; filtros persistidos entre navegações (categoria, status, favoritos, origem, ordenação e posição de rolagem); **filtros salvos** (salvar, aplicar, renomear, excluir com confirmação); menu contextual por linha (`Abrir leitura`, `Editar`, `Favoritar`, `Duplicar`, `Exportar`, `Abrir nova revisão`, `Arquivar`/`Reabrir`, `Excluir`); ações rápidas no mobile; estados vazios diferenciados e alternância **Tabela** / **Quadro**.
- **Catálogo de Modelos (`/modelos`)**: **13 modelos estruturados** (3 originais + 10 esqueletos genéricos editáveis sem parâmetros operacionais inventados) com busca local, filtro por categoria, contagem de campos e modal acessível de **Prévia** antes de criar rascunho.
- **Detalhe (`/detalhe/:docId`)**: leitura em folha de **papel claro fixo** (mesmo no tema escuro), botão **Imprimir**, selo dinâmico `Demonstração` / `Acervo local`, numeração de etapas, índice de seções, histórico resumido, favoritos, cópia rápida de código, duplicação, criação de nova revisão e exportação.
- **Editor em Blocos (`/editor`, `/editor/:docId`)**: edição de metadados, parâmetros nominais, bloco de segurança e etapas (reordenação por botões e `Alt + Seta cima/baixo`, **duplicação de etapa**), salvamento por `Ctrl/Cmd+S`, resumo de preenchimento, guarda global de alterações não salvas (`useBlocker`), detecção de conflito entre abas via `BroadcastChannel` e bloqueio de edição direta em versões **Publicadas** ou **Arquivadas**.
- **Revisões e Comparação (`/revisoes`)**: comparação lado a lado no desktop (e alternável no mobile) entre baseline publicada e revisão atual, com detecção de reordenação (`movida de #X para #Y`), seleção automática da primeira pendência e **restauração não destrutiva** (`vX.Y-rev`).
- **Acervo PCM (`/acervo-pcm`)**: catálogo pesquisável dos **20 arquivos originais** (16 `.xlsx`, 4 `.docx`, 19 códigos únicos — `PCM-MAN-017` possui duas variantes), ordenação por código/título/área/formato e integridade verificada por SHA-256.
- **Importações PCM Direto (`/importacoes`)**: pré-validação isolada de snapshots `.json` (até 5 MB), detecção de duplicidades e conflitos de código, preservação dinâmica de `originUrl` e gravação somente como cópia/rascunho local.
- **Configurações e Backup (`/configuracoes`)**: alternância de tema (**Claro**, **Escuro** preto neutro `#000000`, **Sistema**), preferências locais, exportação/restauração atômica de backup JSON versionado (incluindo `savedFilters`), lembrete discreto de backup, ajuda/atalhos, explicação de cache vs. dados do site vs. desinstalação PWA vs. troca de dispositivo e reinício dos dados demonstrativos.
- **Exportação local (`MD`, `PDF`, `DOCX`) e impressão**: geração 100% client-side em papel claro com cabeçalho responsivo, tabela de parâmetros e `@media print` limpo.

---

## Arquitetura resumida

- **Frontend SPA**: React 19, TypeScript, React Router (`createHashRouter` + `RouterProvider`), Tailwind CSS v4, ícones `lucide-react`.
- **Persistência local**: `IndexedDB` (`procedure_library_db`, versão `1`) com três *object stores* (`documents`, `templates`, `preferences`) + `localStorage` (`procedure_library_theme`) para evitar flash visual antes da montagem do React.
- **Carregamento offline nativo (somente produção)**: Service Worker gerado em `dist/sw.js` (`scripts/generateSw.ts` + `src/utils/swPolicy.ts` + `src/utils/offlineSw.ts`), registrado exclusivamente quando `import.meta.env.PROD` é verdadeiro (jamais em `vite` dev/HMR). Faz precache versionado por hash de conteúdo dos arquivos próprios do build (incluindo todos os chunks *lazy* de rotas e exportadores `MD`/`PDF`/`DOCX`), limpa automaticamente cache parcial se a instalação falhar (preservando versão anterior e demais caches), valida `response.ok && response.type === 'basic'` tanto no `install` quanto em `VERIFY_PRECACHE` e na leitura de cache, aplica fallback de navegação restrito a rotas *same-origin* do app com ou sem *query string* (`/index.html`), nunca armazena URLs externas, documentos externos, APIs, `/auth`, `/oauth` ou métodos não-`GET` em Cache Storage, e nunca apaga o `IndexedDB`.
- **Manifest e ícone oficial**: `public/manifest.webmanifest` mantém `icons: []` e `background_color: "#F7F8FA"` (sem inventar marca oficial enquanto `[data-logo-slot="official"]` estiver vazio). Propostas vetoriais candidatas aguardando aprovação estão isoladas em `public/branding/` (excluídas do precache do Service Worker).
- **Atualizações seguras e indicador honesto**: o indicador **Offline pronto** só é exibido depois que o Service Worker controla a página e confirma que todos os recursos do precache estão íntegros no cache (`VERIFY_PRECACHE`). O precache exclui `sw.js`, `*.map`, `assets/aistudio/` e `branding/`. Novas versões aguardam confirmação explícita do usuário e nunca recarregam a página automaticamente enquanto houver alterações pendentes no editor.
- **Fontes offline**: zero CDNs ou fontes externas em `index.html`; utiliza exclusivamente pilhas nativas do sistema (`system-ui`, `monospace`).
- **Sincronização entre abas**: `BroadcastChannel('procedure_library_sync')` combinado com `revisionToken` incremental por documento.
- **Exportadores sob demanda**: `docx` e `jspdf` são carregados por importação dinâmica apenas ao acionar a exportação no modal (e incluídos no precache offline de produção).
- **Backend / Nuvem**: **nenhum ativo neste MVP**. Não há chamadas de API externa, autenticação, IA gerativa em runtime, cobrança ou publicação configurada.

---

## Pré-requisitos e Comandos

Requisitos verificados: **Node.js 22+** e `npm`.

```bash
# 1. Instalar dependências
npm install

# 2. Subir servidor de desenvolvimento na porta 3000
npm run dev

# 3. Executar suíte de testes automatizados (35 testes: domínio, fixtures, backup, templates e node:vm SW)
npm test
# Integridade dos 20 arquivos PCM originais vs. dist/assets e precache SW
npm run verify:pcm
# Gate completo (lint + build + verify:pcm + manifest/sw + testes)
npm run verify:production

# 4. Verificar tipos TypeScript
npm run lint

# 5. Gerar build de produção (dist/) e pré-visualizar localmente
npm run build
npm run preview
```

---

## Armazenamento, Limites e Backup

- **Limite de importação**: arquivos de backup JSON e snapshots PCM Direto são validados antes do parsing com limite máximo de **5 MB** (`MAX_IMPORT_BYTES = 5 * 1024 * 1024`). Arquivos `.zip` não são extraídos localmente no MVP.
- **Backup versionado (`schemaVersion: 1`)**: inclui `documents`, `templates` e `preferences` com validação estrita de schema, detecção de IDs duplicados, bloqueio de referências órfãs `MOD-*` e bloqueio de esquemas de URL não confiáveis (`javascript:`, `data:`, `vbscript:`, `file:`).
- **Recomendação operacional**: exporte um backup JSON em **Configurações** antes de restaurar outro arquivo, reiniciar dados de demonstração ou limpar dados do navegador. Limpar Cache Storage do Service Worker não apaga o `IndexedDB`; apagar dados do site apaga ambos.

---

## Documentação Consolidada

- [`docs/HANDOFF.md`](docs/HANDOFF.md) — arquitetura, schema, riscos conhecidos e continuidade técnica.
- [`docs/DESIGN_SYSTEM.md`](docs/DESIGN_SYSTEM.md) — tokens de cor, tipografia, papel claro `.paper-sheet` e padrões de modal.
- [`docs/BRANDING.md`](docs/BRANDING.md) — candidatos vetoriais em `public/branding/`, status de aprovação e passos de rasterização.
- [`docs/TESTING.md`](docs/TESTING.md) — suíte verificada, script `scripts/audit/verify-a11y.mjs` e pendências E2E.
- [`docs/PRIVACY.md`](docs/PRIVACY.md) — garantias local-first, controles de segurança e exclusões para hospedagem estática.
- [`docs/RELEASE_CHECKLIST.md`](docs/RELEASE_CHECKLIST.md) — checklist de release, bundles e nota sobre subdiretório.
- [`docs/CONTINUATION.md`](docs/CONTINUATION.md) e [`docs/RELEASE_VALIDATION.md`](docs/RELEASE_VALIDATION.md) — status das frentes do protocolo.

---

## Licença

Distribuído sob a [Apache License 2.0](./LICENSE) (`Copyright 2026 Thiago Oliveira Lima`).

## Protótipos avulsos

Mantenha `tailwind.config.js` e `desktop-header.js` junto dos HTMLs em `design/`. O cabeçalho e a navegação usam JavaScript e preservam a busca e o link ativo de cada tela.
Para usar um HTML isolado no Stitch ou no AI Studio, execute na raiz com Python 3
`python scripts/exportar_html.py . ../procedure-html` e use o arquivo gerado.
Escolha uma pasta de saída nova a cada exportação.

## Portfólio oficial e estudo de caso

- **Portfólio:** [toliveiralima.dev](https://toliveiralima.pages.dev/)
- **Estudo de caso (PT-BR):** [Procedure Library — toliveiralima.dev](https://toliveiralima.pages.dev/projects/procedure-library/)
- **Case study (EN):** [Procedure Library — toliveiralima.dev](https://toliveiralima.pages.dev/en/projects/procedure-library/)
