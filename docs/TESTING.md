# Estratégia e Evidências de Testes — Procedure Library

## Comandos Verificados

| Comando | Resultado Atual | Escopo |
| --- | --- | --- |
| `npm run lint` (`tsc --noEmit`) | **0 erros** (exit 0) | Checagem estrita de tipos TypeScript. |
| `npm run build` (`vite build`) | **Aprovado** | Build de produção em `dist/` + geração de `dist/sw.js`. |
| `npm run verify:pcm` | **20/20** (`6.214.489 bytes`) | Integridade SHA-256 entre `biblioteca-v2/`, `PCM_CATALOG`, `dist/assets` e `dist/sw.js`. |
| `npm run verify:production` | **35/35 aprovados**, 0 falhas, 0 ignorados | Suíte completa `tests/procedureLibrary.test.ts` + verificação de artefatos. |

## Cobertura da Suíte Automatizada (`tests/procedureLibrary.test.ts`)

- Criação por modelo (13 modelos estruturados), duplicação, reordenação de etapas e fluxo completo de versionamento/imutabilidade.
- Diff entre revisões (`params`, `safetyItems`, `step.note` e reordenação de etapas).
- Importação PCM Direto isolada (duplicidade interna, conflito, URL segura, preservação de `originUrl`).
- Backup JSON versionado: round-trip, limite de 5 MB, BOM UTF-8, bloqueio de chaves inseguras, totais, `favorites`, `recents`, sanitização/rejeição estrita de `savedFilters` e compatibilidade com backups legados sem `savedFilters`.
- Exportação real `MD`, `PDF` (`jspdf`) e `DOCX` (`docx`) + rejeição limpa de documentos vazios ou sem título.
- Política e execução isolada (`node:vm`) do Service Worker (`dist/sw.js`): precache versionado por hash, exclusão de `assets/aistudio/`, `branding/`, `sw.js` e `*.map`, fallback *same-origin* com *query string*, falha parcial e bloqueio de URLs externas/APIs.

## Script de Auditoria E2E / Acessibilidade

Espelhado em `scripts/audit/verify-a11y.mjs` (mesma base de `tmp/verify-a11y-complete.mjs`), com resolução dinâmica de `PLAYWRIGHT_MODULE` e `CHROMIUM_EXECUTABLE`.

```bash
PLAYWRIGHT_MODULE=playwright CHROMIUM_EXECUTABLE=/caminho/para/chrome node scripts/audit/verify-a11y.mjs
```

## O Que NÃO Foi Executado Nesta Sessão

- **E2E real em navegadores** (Chromium, Firefox, WebKit) e **Safari físico** — Playwright e binários de navegador não estão instalados neste ambiente.
- **Dispositivos físicos** (Android / iOS) e instalação PWA real (bloqueada também por `icons: []`).
- **Abertura manual** de `.md`, `.pdf` e `.docx` em leitores externos (Word / LibreOffice / leitor PDF).
- **Multi-aba real** com `BroadcastChannel` e recarga offline em navegador desktop/mobile real.
- **Limitação conhecida de `jspdf`**: fontes padrão Type 1 (`helvetica`) atendem acentos PT-BR (Latin-1/WinAnsi), mas glifos Unicode raros/emojis fora dessa faixa podem não renderizar corretamente sem fonte TTF embutida.
