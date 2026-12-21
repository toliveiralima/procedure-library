# Release Validation — Procedure Library (`0.1.0-beta.1` / V3.0)

## Verificação Automatizada (Ambiente AI Studio)

| Verificação | Status | Evidência Real |
| --- | --- | --- |
| Build Vite (`compile_applet` / `npm run build`) | **Aprovado** | `dist/` e `dist/sw.js` gerados sem erros. |
| Tipos TypeScript (`lint_applet` / `npm run lint`) | **Aprovado** | `tsc --noEmit` com 0 erros. |
| Integridade PCM (`npm run verify:pcm`) | **Aprovado** | 20/20 arquivos em `dist/assets` e no precache SW (`6.214.489 bytes`). |
| Suíte completa (`npm run verify:production`) | **Aprovado** | Exit 0 — **35/35 testes aprovados**, 0 falhas, 0 ignorados. |
| Precache `dist/sw.js` | **Aprovado** | `procedure-library-precache-v1-1bb68255d368`, **47 URLs**, `HAS_AISTUDIO: false`, `HAS_BRANDING: false`, `PCM_IN_PRECACHE: 20`. |
| Manifesto PWA (`public/manifest.webmanifest`) | **Válido / Parcial** | `background_color: "#F7F8FA"`, `theme_color: "#004AC6"`, `start_url: "/"`, `display: "standalone"`, `icons: []` (aguardando ícones oficiais). |
| Tema escuro preto neutro e claro neutro | **Aprovado (código/CSS)** | Scrims neutros (`bg-black/70`), `.paper-sheet` mantido claro em leitura, prévia, impressão e exportações. |
| Zero chamadas externas / IA / backend | **Aprovado** | Zero links Google Fonts e zero código Gemini/backend em `src/`. |
| `metadata.json` (`majorCapabilities`) | **Atenção** | Mantém `MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API` por requisito da plataforma AI Studio. |
| Seção "Sobre" em `SettingsPage.tsx` | **Atenção** | Mantém crédito existente (`Thiago Oliveira Lima`, `toliveiralima.dev`); confirmar antes de release público. |

## O Que NÃO Foi Testado Nesta Sessão

- Execução E2E em navegadores reais (Chromium, Firefox, WebKit) e Safari físico (`playwright` ausente no ambiente; script em `scripts/audit/verify-a11y.mjs`).
- Rasterização PNG dos candidatos SVG em `public/branding/` (`rsvg-convert`, `inkscape`, `cairosvg` e Chromium ausentes; `/usr/bin/convert` falhou sem delegate `rsvg-convert`).
- Instalação PWA em dispositivo físico (Android/iOS) e Chrome/Edge desktop.
- Concorrência real entre múltiplas abas abertas contra IndexedDB nativo e abertura de `.md`/`.pdf`/`.docx` em leitores externos.
- Conformidade normativa (ISO, NR-10, NR-12) ou revisão jurídica de licença/termos.

## Veredito Atual

- **Status:** Beta local-first V3.0 consolidado (`0.1.0-beta.1`), pronto para validação E2E em navegadores alvo e revisão de marca/licença pelo proprietário.
- **Bloqueios para publicação pública:** ícones PNG oficiais + logotipo oficial, exclusão de `dist/assets/aistudio/` no deploy estático, confirmação do crédito "Sobre", licença de software e rodada E2E real.
