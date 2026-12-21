# Checklist de Release e Hospedagem Estática — Procedure Library

**Versão atual:** `0.1.0-beta.1` (V3.0 consolidada — **sem publicação externa realizada**)

## Gate Técnico Verificado

- [x] `npm run lint` (`tsc --noEmit`): 0 erros.
- [x] `npm run build` (`vite build`): `dist/` e `dist/sw.js` gerados.
- [x] `npm run verify:pcm`: 20/20 arquivos íntegros (`6.214.489 bytes`).
- [x] `npm run verify:production`: 35/35 testes aprovados, 0 falhas.
- [x] `dist/sw.js` exclui `assets/aistudio/`, `branding/`, `sw.js` e `*.map` (47 URLs no precache, 20 arquivos PCM, cache `procedure-library-precache-v1-1bb68255d368`).
- [x] Zero requests externos, zero Google Fonts externas, zero backend/IA em runtime.

## Pendências Antes de Release Público

- [ ] **Ícones oficiais PWA**: aprovar ativos em `public/branding/` (ou substituir), gerar PNGs reais (`192×192`, `512×512`, `180×180`, `32×32`) e preencher `public/manifest.webmanifest` (`icons: []` atual).
- [ ] **Logotipo oficial**: aprovar e conectar ativo ao slot `[data-logo-slot="official"]` em `src/components/AppShell.tsx`.
- [ ] **Crédito "Sobre"**: confirmar manutenção/texto de `Thiago Oliveira Lima` / `toliveiralima.dev` em `src/pages/SettingsPage.tsx`.
- [ ] **Licença de software**: definir e adicionar arquivo `LICENSE` após decisão do proprietário.
- [ ] **Limpeza de artefato interno no deploy estático**: excluir `dist/assets/aistudio/` (especificação interna da plataforma, já fora do precache SW) antes de publicar em CDN/hospedagem pública.
- [ ] **Auditoria E2E em navegadores reais**: rodar `scripts/audit/verify-a11y.mjs` (Chromium/Firefox/WebKit) e validar manualmente Safari físico, instalação PWA, offline real, multi-aba (`BroadcastChannel`) e arquivos `.md`/`.pdf`/`.docx` exportados.
- [ ] **Revisão de conteúdo técnico**: validar avisos de segurança e decidir se os dados demo (`isDemoData: true`) permanecem no seed inicial do ambiente alvo.
- [ ] **Otimização opcional de bundle**: `index-*.js` está em `680 KB` e `exporters-*.js` (lazy) em `634 KB` (`html2canvas` `195 KB` lazy, `index.es` `157 KB` lazy). Avaliar *manualChunks* apenas se o tempo de carregamento em rede móvel justificar.

## Nota sobre Hospedagem em Subdiretório

Atualmente `vite.config.ts`, `public/manifest.webmanifest` (`start_url: "/"`, `scope: "/"`), `src/utils/offlineSw.ts` (`/sw.js`) e `src/utils/swPolicy.ts` usam **caminhos absolutos na raiz (`/`)**, ideais para domínios raiz (Cloudflare Pages, Netlify, Vercel, domínio próprio). Para hospedar em subdiretório (ex.: GitHub Pages `/repositorio/`), é necessário alinhar `base`, `start_url`, `scope`, caminho de registro do SW e URLs do precache conjuntamente.
