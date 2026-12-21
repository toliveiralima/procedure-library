# Privacidade e Segurança Local — Procedure Library

## Arquitetura Local-First

- Todos os procedimentos, rascunhos, revisões, modelos e preferências (`favorites`, `recents`, `savedFilters`, tema, responsável padrão) permanecem exclusivamente no navegador do usuário via `IndexedDB` (`procedure_library_db` v1) e `localStorage` (`procedure_library_theme`, `procedure_library_last_backup`).
- **Zero backend, zero autenticação, zero telemetria, zero anúncios, zero serviços pagos e zero IA em runtime.**
- **Zero fontes/CDNs externas** em `index.html`.

## Controles de Segurança Implementados

- Validação estrita de backups JSON e snapshots PCM (limite de `5 MB`, versão de schema, bloqueio de IDs duplicados, referências órfãs `MOD-*` e remoção de BOM UTF-8).
- Bloqueio de esquemas de URL perigosos (`javascript:`, `data:`, `vbscript:`, `file:`) em `originUrl`.
- Remoção de caracteres de controle ASCII/XML inseguros (`stripUnsafeControlChars`), escape YAML/tabela Markdown e sanitização de nomes de arquivo (`safeFilename`).
- Validação de `savedFilters` em backups descartando entradas sem nome ou com enums inválidos.
- Ausência de `dangerouslySetInnerHTML`, `innerHTML` e `eval` no código-fonte.
- Service Worker (`src/utils/swPolicy.ts`) restrito a *same-origin* (`GET`), excluindo `/api`, `/auth`, `/oauth`, `/graphql`, `sw.js`, `*.map`, `assets/aistudio/` e `branding/`.

## Avisos Operacionais e de Conteúdo

- `public/assets/aistudio/` contém um arquivo de especificação interna da plataforma (83 KB). Ele está **excluído do precache do Service Worker**, mas **deve ser removido/excluído antes de hospedagem estática pública**.
- `metadata.json` mantém `MAJOR_CAPABILITY_SERVER_SIDE_GEMINI_API` por requisito da plataforma AI Studio; não há código Gemini ou chave de API em `src/`.
- O campo `author` é **declaratório** (sem assinatura digital autenticada).
- Procedimentos envolvendo risco operacional (energia, ar comprimido, máquinas, LOTO) **exigem validação formal por profissional qualificado** antes do uso em campo.
- **Limpeza de dados:** limpar apenas cache estático preserva o `IndexedDB`; apagar **dados do site** remove procedimentos não exportados em backup JSON.
