# Procedure Library — Continuação do Protocolo Mestre (`V3.0`)

**Última atualização:** 2026-12-20  
**Versão do pacote:** `0.1.0-beta.1`  
**Banco local:** `procedure_library_db` (v1, chave reservada `__meta__` em `preferences` para `datasetGeneration`)  
**Runtime verificado:** Node `v22.24.0`, npm `10.9.9`

## Estado das Frentes (V3.0)

| Frente | Prioridade | Status | Resumo |
| --- | --- | --- | --- |
| P00 — Auditoria Incremental | Crítica | **Concluída** | Auditados todos os módulos, descoberta e corrigida inclusão indevida de `assets/aistudio/` no precache SW, alinhados scrims neutros e `background_color` do manifest. |
| P09/P12/P13/P19 — PCM, Persistência, Backup e Segurança | Crítica | **Concluída (unit/build)** | 20/20 SHA-256 PCM (`6.214.489 bytes`), `savedFilters` sanitizados estritamente em backups sem bump de DB, exclusões de `assets/aistudio/` e `branding/` no `swPolicy.ts`. |
| P16 — Auditoria E2E | Crítica | **Parcial** | Script espelhado em `scripts/audit/verify-a11y.mjs` com resolução dinâmica. Execução real em navegador pendente (Playwright/Chromium/Firefox/WebKit ausentes no container). |
| P01/P02 — Refinamento Visual e Marca Candidata | Alta | **Concluída (SVGs candidatos)** | Scrims neutros (`bg-black/70`), `background_color: "#F7F8FA"`, 6 SVGs candidatos em `public/branding/` (não aprovados). `[data-logo-slot="official"]` e `icons: []` preservados. Rasterização PNG bloqueada pela ausência de `rsvg-convert`/`inkscape`/`cairosvg`/Chromium. |
| P03/P05 — Navegação e Biblioteca | Alta | **Concluída** | Filtros extras/ordenação/scroll persistidos no `LibraryContext`; filtros salvos (CRUD + `ConfirmDialog`); menu contextual com flip nas últimas linhas; ações rápidas no mobile; estados vazios diferenciados. |
| P06 — Editor | Alta | **Concluída** | Botão **Duplicar** etapa (`handleDuplicateStep`) com anúncio `aria-live`. |
| P07/P10 — Leitura e Revisões | Alta | **Concluída** | Botão **Imprimir**, badge dinâmico demo/local, numeração de etapas, auto-seleção da primeira pendência, exibição de etapas movidas (`movida de #X para #Y`), ordenação PCM e métrica dinâmica de URLs em Importações. |
| P04/P08/P18 — Dashboard, Modelos e Configurações | Complementar | **Concluída** | Status offline e lembrete discreto de backup (ausente ou ≥ 30d); busca, categorias, contagem de campos e modal de prévia em Modelos; guia expandido de persistência/PWA/troca de dispositivo. |
| P11/P14/P15/P17 — Exportações, PWA, A11y e Bundle | Alta/Compl. | **Concluída (código/unit)** | Limitação Unicode Latin-1/WinAnsi do `jspdf` documentada; `dist/sw.js` verificado (47 URLs, hash `v1-1bb68255d368`); tamanhos de chunk documentados (`index` 680K, `exporters` 634K lazy). |
| P20/P21 — Documentação Consolidada | Complementar | **Concluída** | Atualizados `README.md`, `CHANGELOG.md`, `HANDOFF.md`, `CONTINUATION.md`, `RELEASE_VALIDATION.md`; criados `DESIGN_SYSTEM.md`, `BRANDING.md`, `TESTING.md`, `PRIVACY.md`, `RELEASE_CHECKLIST.md`. |

## Resultados Verificados

- `compile_applet`: **Build succeeded - the applet is compiled**.
- `lint_applet` (`tsc --noEmit`): **0 erros**.
- `npm run verify:pcm`: **20/20** em `dist/assets`, **20/20** no precache SW, **6.214.489 bytes** totais.
- `npm run verify:production`: **exit 0** (**35/35 testes aprovados**, 0 falhas, 0 ignorados).
- `dist/sw.js`: `procedure-library-precache-v1-1bb68255d368`, **47 URLs** (`HAS_AISTUDIO: false`, `HAS_BRANDING: false`, `PCM_IN_PRECACHE: 20`).

## Pendências Reais para Release Público

1. Aprovar ou substituir os SVGs candidatos em `public/branding/`, rasterizar PNGs reais (`192`, `512`, `180`, `32`), preencher `manifest.webmanifest` e conectar o logotipo oficial em `[data-logo-slot="official"]`.
2. Executar `scripts/audit/verify-a11y.mjs` em ambiente com navegadores reais + validação manual em Safari físico e leitores externos de `.md`/`.pdf`/`.docx`.
3. Confirmar crédito de autoria na seção **Sobre** (`SettingsPage.tsx`) e definir licença de software (`LICENSE`).
4. Excluir `dist/assets/aistudio/` antes de publicação estática pública.
