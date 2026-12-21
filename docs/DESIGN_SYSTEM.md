# Design System — Procedure Library

Tokens semânticos definidos em `src/index.css` (`@theme`, Tailwind CSS v4) com suporte a tema **Claro**, **Escuro** (preto neutro) e **Sistema** (`prefers-color-scheme`).

## Paleta Base

| Token / Uso | Tema Claro | Tema Escuro (Preto Neutro) |
| --- | --- | --- |
| Fundo da aplicação (`surface`) | `#F7F8FA` | `#000000` |
| Superfície primária (`surface-container-lowest`) | `#FFFFFF` | `#101010` |
| Barra lateral / superfície secundária | `#F1F3F5` | `#080808` / `#181818` |
| Hover / estado elevado | `#E9ECEF` | `#222222` |
| Borda estrutural (`outline-variant`) | `#E2E5E9` | `#2B2B2B` |
| Texto primário (`on-surface`) | `#171717` | `#F5F5F5` |
| Texto secundário (`on-surface-variant`) | `#525252` | `#B3B3B3` |
| Destaque primário (`primary`) | `#004AC6` | `#95B5FF` (hover `#2957D4`) |

## Papel Claro Invariável (`.paper-sheet`)

A visualização de leitura (`DetailPage.tsx`), a prévia do editor (`EditorPage.tsx`), a impressão (`@media print`) e as exportações (`MD`, `PDF`, `DOCX`) mantêm sempre **fundo branco (`#FFFFFF`) e texto escuro**, independentemente do tema da interface.

## Modais e Sobreposições

`ConfirmDialog.tsx` e `ExportModal.tsx` utilizam scrim neutro (`bg-black/70`), `role="dialog"`, `aria-modal="true"`, contenção de foco (`Tab`/`Shift+Tab`), fechamento por `Escape` e restauração de foco ao gatilho original.

## Tipografia

Sem dependência de CDNs externas de fontes (zero requisições de terceiros em runtime): utiliza pilhas nativas do sistema (`system-ui` para interface/títulos e `monospace` para códigos/versões/`tabular-nums`).

## Ícones e Densidade

- Ícones de interface: exclusivamente `lucide-react`.
- Alvos de toque mínimos no mobile: `44px × 44px` (`min-h-[44px]`).
- Espaçamento consistente via tokens `gutter-xs`, `gutter-sm`, `gutter-md`, `gutter-lg`, `gutter-xl`.
