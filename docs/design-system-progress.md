# Progresso do design system

## Fase concluída

- **Fase 0 — Auditoria:** concluída em 2026-12-16. Relatório: [design-system-audit.md](./design-system-audit.md).
- **Fase 1 — Fundação:** implementação concluída em 2026-12-16; validações finais registradas abaixo.
- Telas migradas: nenhuma. A Fase 1 não migra telas.

## Decisões e achados

- Branch de trabalho: `feat/design-system`.
- `src/theme/variables.css` agora mapeia o design system para o Ionic; Ionic instalado: `9.0.14`.
- O seletor real é `ion-palette-dark` em `<html>`; `ThemeContext.tsx` foi corrigido para alternar o nome da classe, não um seletor CSS literal.
- Não foi encontrada folha CSS ou importação de Google Fonts para o Login, apesar da premissa do pedido. Login continua fora do escopo.
- `Tab1..3` e `ExploreContainer` não estão nas rotas, mas têm imports internos; não foram removidos.
- Fontes autohospedadas adicionadas: `@fontsource-variable/bricolage-grotesque` e `@fontsource-variable/dm-sans`; famílias verificadas nos CSS distribuídos como `Bricolage Grotesque Variable` e `DM Sans Variable`.
- Criados tokens semânticos, mapeamento de paleta Ionic para claro/escuro, estilos base e verificador WCAG sem dependências.

## Validação da Fase 1

- `node scripts/check-contrast.mjs`: passou; 23 pares avaliados por tema (claro e escuro), todos acima dos mínimos WCAG configurados.
- `npm run lint`: passou (ESLint, typecheck e Prettier).
- `npx tsc --noEmit`: passou.
- `npm run build`: passou; 297 módulos transformados. O aviso preexistente de chunks principais acima de 500 kB continua.
- Build moderno: JS principal 1,780.41 kB; CSS 69.80 kB (baseline: 1,780.44 kB JS e 58.49 kB CSS). Foram emitidas cinco variantes de fontes `.woff2`, aproximadamente 120.7 kB no total sem compressão.
- Smoke check no navegador: ambas as fontes carregaram; classe `ion-palette-dark` aplicada no `<html>` selecionou os tokens escuros. Em Login, 390×844 e 1280×800, claro/escuro e `html { font-size: 20px }`, não houve overflow horizontal; conteúdo desktop ficou centralizado em 960px.
- As rotas protegidas redirecionaram para Login sem sessão disponível; telas autenticadas não foram verificadas visualmente.
- `npm i` reportou 4 avisos de vulnerabilidade no conjunto de dependências (2 moderadas, 2 altas); não foi executado `npm audit fix` por não fazer parte do escopo de design.

## Pendências / próxima fase

- Próxima fase, somente após autorização: **Fase 2 — Componentes base e showcase**.
- A validação visual das telas autenticadas em 390×844 e 1280×800, em claro e escuro, permanece pendente.
- Não houve migração de telas nem criação do showcase nesta fase.
