# Progresso do design system

## Fase concluída

- **Fase 0 — Auditoria:** concluída em 2026-12-16.
- Relatório: [design-system-audit.md](./design-system-audit.md).
- Telas migradas: nenhuma. A fase não autorizava alterações de interface.
- Baseline: lint, `npx tsc --noEmit` e build passaram; o build reporta chunks acima de 500 kB.

## Decisões e achados

- Branch de trabalho: `feat/design-system`.
- `src/theme/variables.css` contém apenas comentário; Ionic instalado: `9.0.14`.
- O mecanismo pretendido usa `ion-palette-dark` em `<html>`, mas a versão local já modificada de `ThemeContext.tsx` passa o texto `:root.ion-palette-dark` para `classList.toggle`. Preservada sem alterações; corrigir/verificar antes da validação visual de tema na Fase 1.
- Não foi encontrada folha CSS ou importação de Google Fonts para o Login, apesar da premissa do pedido. Login continua fora do escopo.
- `Tab1..3` e `ExploreContainer` não estão nas rotas, mas têm imports internos; não foram removidos.

## Pendências / próxima fase

- Próxima fase, somente após autorização: **Fase 1 — Fundação**.
- Antes da avaliação visual escura, tratar com cuidado a divergência do seletor no `ThemeContext.tsx`, mantendo o mecanismo Ionic pretendido.
- Nenhuma tela/componente foi visualmente validado nesta fase.
