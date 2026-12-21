# Identidade Visual e Marca — Procedure Library

**Status atual:** **Aguardando aprovação formal do proprietário.**

## Regras Preservadas

- O slot `[data-logo-slot="official"]` em `src/components/AppShell.tsx` permanece **vazio e oculto** até aprovação de marca oficial.
- `public/manifest.webmanifest` mantém `icons: []` intencionalmente; nenhum ativo candidato está conectado ao manifesto.
- Nenhum PNG falso (SVG ou texto renomeado) foi criado.
- O crédito existente na seção **Sobre** de `src/pages/SettingsPage.tsx` (`Thiago Oliveira Lima`, `https://toliveiralima.pages.dev/`, SVG `toliveiralima.dev`) refere-se ao desenvolvedor, não ao logotipo do Procedure Library, e foi preservado enquanto em revisão.

## Propostas Candidatas (`public/branding/`)

Todos os arquivos abaixo são **vetores SVG candidatos**, excluídos do precache do Service Worker (`src/utils/swPolicy.ts`):

- `procedure-library-symbol.svg` — símbolo geométrico (folhas técnicas empilhadas + linhas de verificação em `#004AC6`).
- `favicon-candidate.svg` — versão sobre quadrado arredondado `#004AC6` para uso futuro como ícone/favicon.
- `procedure-library-horizontal-light.svg` — *lockup* horizontal para fundos claros.
- `procedure-library-horizontal-dark.svg` — *lockup* horizontal para fundos escuros.
- `procedure-library-monochrome-dark.svg` — versão monocromática escura.
- `procedure-library-monochrome-light.svg` — versão monocromática clara.

## Limitação de Rasterização no Ambiente Atual

Foi verificada a ausência de `rsvg-convert`, `inkscape`, `cairosvg` e navegadores Chromium no container; o `/usr/bin/convert` (ImageMagick) falhou por falta do delegate `rsvg-convert`. Portanto, **nenhum PNG raster (`192×192`, `512×512`, `180×180`, `32×32`) foi gerado** nesta sessão.

## Passos para Ativação Após Aprovação

1. Aprovar ou substituir os SVGs em `public/branding/`.
2. Rasterizar PNGs reais em ambiente local (ex.: `rsvg-convert -w 512 -h 512 public/branding/favicon-candidate.svg -o public/icons/icon-512.png`, e idem para `192`, `180` e `32`).
3. Declarar os ícones em `public/manifest.webmanifest` (`icons: [...]`, `purpose: "any"` / `"maskable"` se aplicável) e vincular o logotipo oficial no slot `[data-logo-slot="official"]`.
4. Executar `npm run verify:production` e testar instalação PWA em Chrome/Edge/Android/iOS reais.
