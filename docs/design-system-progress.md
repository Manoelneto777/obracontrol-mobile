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

- **Fase 2 — Componentes base e showcase:** concluída em 2026-12-16.
- Criados `PageHeader`, `AppCard`, `StatusChip`, `SkeletonList`, `EmptyState`, `ErrorState` e `OfflineBanner`, exportados por `src/components/ui/index.ts`.
- Criado `src/pages/DesignSystemShowcase.tsx`; a rota `/design-system` é registrada somente em DEV e carrega a página por import dinâmico.
- A folha sobreposta do `PageHeader` foi mantida sem puxar o conteúdo seguinte para baixo da decoração, evitando corte do título da primeira seção.
- O sheet do showcase usa breakpoints Ionic; o handle interno em inglês foi substituído por indicador decorativo acessível como artefato oculto.
- Telas de negócio migradas: nenhuma. A fase adicionou showcase e componentes reutilizáveis, sem mexer em handlers ou dados existentes.

### Validação da Fase 2

- `npm run lint`, `npx tsc --noEmit` e `npm run build`: passaram.
- `npm run test:unit`: passou; 6 arquivos e 18 testes.
- `node scripts/check-contrast.mjs`: passou nos temas claro e escuro.
- Build de produção: sem arquivos nem referências a `DesignSystemShowcase`, `oc-showcase`, `oc-app-card` ou `oc-status-chip`; showcase e CSS dos componentes não entram no bundle enquanto só forem usados pelo showcase DEV.
- Navegador em `/design-system`: verificados 390×844 e 1280×800, claro e escuro, com `html { font-size: 20px }`; sem overflow horizontal. Desktop centralizado em 960px.
- Alvos medidos no showcase: CTA 56px, campo 56px, botão de link 44px e cartão interativo 88px. Movimento reduzido desativa a animação do skeleton; modal abre e fecha.
- Rotas reais autenticadas continuam sem validação visual porque o ambiente não tinha sessão.

## Fase 3 — Tela piloto

- Migrada somente `ObrasPage`: `PageHeader`, `AppCard`, `StatusChip`, `SkeletonList`, `EmptyState` e `ErrorState` aplicados à apresentação.
- Os 12 `style={{...}}` estáticos foram removidos e extraídos para `ObrasPage.css`; não havia hex hardcoded antes e continuam sem hex na página/folha migrada.
- Resumos e obras agora usam `AppCard`; estados de carregamento, vazio e erro usam os componentes base. Status mantêm os mesmos rótulos, agora com ícones e semântica de estado.
- Os filtros continuam em `IonChip` por serem controles interativos; seus alvos foram elevados a 44px. Busca, filtros, refresher, FAB, modal, toast e handlers de dados foram preservados.
- Formulário do modal usa campos outline com `oc-field`, CTA primário `oc-cta` e botão Fechar `oc-link-btn`. O botão destrutivo mantém `color="danger"`.
- A composição visual usa `PageHeader` no conteúdo rolável; a busca passa a acompanhar o conteúdo da tela. Conferir manualmente sua usabilidade durante a rolagem.
- Criado teste unitário da tela cobrindo estados/status exibidos, filtro por situação e estado vazio.

### Validação da Fase 3

- `npm run test:unit`: passou; 7 arquivos, 20 testes, incluindo 2 testes focados na tela.
- `npm run lint`: passou; ESLint, typecheck E2E e Prettier.
- `npx tsc --noEmit`: passou.
- `npm run build`: passou; bundle moderno 1,786.61 kB JS e 77.47 kB CSS. Em relação à Fase 2 (+6.20 kB JS, +7.67 kB CSS), componentes base passaram a ser usados pela tela de produção. O aviso preexistente de chunks acima de 500 kB continua.
- `node scripts/check-contrast.mjs`: passou; pares definidos atendem aos mínimos nos temas claro e escuro.
- `git diff --check`: passou. Busca por inline styles e cores hex na página/folha migrada não encontrou ocorrências.
- Tentativa de abrir `/tabs/obras` no navegador foi redirecionada a `/login`; sem sessão, a verificação visual autenticada não foi possível.
- Conferência manual pendente: `/tabs/obras` em 390×844 e 1280×800, claro/escuro e `html { font-size: 20px }`; validar safe area/tab bar, hero, busca ao rolar, filtros, cartões/estados, foco/alvos, modal e FAB/refresher/toast.

## Fase 4 — Concluída

### Tarefas

- Migrada `TarefasPage`: `PageHeader`, `AppCard`, `StatusChip`, `SkeletonList`, `EmptyState` e `ErrorState`.
- Os 7 estilos inline estáticos foram extraídos para `TarefasPage.css`; não havia hex hardcoded e a tela continua sem cores hex.
- O segmento e o filtro de obra permanecem acessíveis em uma faixa sticky; busca/filtros, estados, ações de avanço, modal, refresher, FAB e toast mantêm handlers e chamadas existentes.
- Formulário usa `oc-field`, `oc-cta` e `oc-link-btn`. O botão de edição recebeu rótulo acessível e alvo mínimo de 44px; botões de mudança de etapa também têm alvo mínimo de 44px.
- `npm run lint`, `npx tsc --noEmit`, `npm run build` e `npm run test:unit` passaram; suíte com 7 arquivos e 20 testes. Build moderno: 1,786.51 kB JS e 79.03 kB CSS; aviso de chunks acima de 500 kB persiste.
- `/tabs/tarefas` não foi verificada visualmente: a sessão disponível redireciona rotas protegidas para `/login`. Conferir em 390×844 e 1280×800, claro/escuro, fonte 20px, sticky controls e modal.

### EPIs

- Migrada `EpisPage`: `PageHeader`, `AppCard`, `StatusChip`, `SkeletonList`, `EmptyState` e `ErrorState`.
- Os 17 estilos inline estáticos foram extraídos para `EpisPage.css`; não havia hex hardcoded e a tela continua sem cores hex.
- Resumo de segurança e status de ASO/EPI agora têm ícone, texto e semântica; cards de funcionários são interativos e exibem os mesmos dados/ações. Filtros e chips de EPI continuam interativos.
- Os dois modais usam campos `oc-field`, ações `oc-cta` e botões secundários `oc-link-btn`; loading do histórico usa skeleton de linha. Refresher, FAB e toast mantidos.
- Nenhum handler, estado, serviço ou chamada de dados foi alterado.
- `npm run lint`, `npx tsc --noEmit`, `npm run build` e `npm run test:unit` passaram; suíte com 7 arquivos e 20 testes. Build moderno: 1,786.28 kB JS e 81.39 kB CSS; aviso de chunks acima de 500 kB persiste.
- `/tabs/epis` e os modais não foram verificados visualmente por falta de sessão. Conferir em 390×844 e 1280×800, claro/escuro e fonte 20px, incluindo papéis gestor/membro, histórico e formulários.

### RDO

- Migrada `RdoPage`: `PageHeader`, `AppCard`, `StatusChip`, `SkeletonList`, `EmptyState` e `ErrorState`.
- Os 41 estilos inline estáticos foram extraídos para `RdoPage.css`; não havia hex hardcoded e a tela continua sem cores hex.
- Filtros agora ficam em faixa sticky; cartões exibem condição com ícone/texto. Loading inicial, vazio e erro usam componentes base. Formulários adotam `oc-field`/`oc-cta`; fotos têm layout responsivo e controles de remoção com alvo 44px.
- A imagem de preview tornou-se botão acessível por teclado, preservando a seleção da mesma foto. Uploads, estado, handlers, chamadas, `IonFab`, `IonAlert` e `IonToast` foram preservados.
- `npm run lint`, `npx tsc --noEmit`, `npm run build` e `npm run test:unit` passaram; suíte com 7 arquivos e 20 testes, incluindo os testes existentes do RDO. Build moderno: 1,785.64 kB JS e 84.75 kB CSS; aviso de chunks acima de 500 kB persiste.
- `/tabs/rdo`, filtros, detalhes, formulários, câmera/galeria, preview e confirmações não foram verificados visualmente por falta de sessão. Conferir em 390×844 e 1280×800, claro/escuro e fonte 20px.

### Financeiro

- Migrada `FinanceiroPage`: `PageHeader`, `AppCard`, `StatusChip`, `SkeletonList`, `EmptyState` e `ErrorState`.
- Os 17 estilos inline estáticos foram extraídos para `FinanceiroPage.css`; não havia hex hardcoded e a tela continua sem cores hex.
- Resumos e despesas usam números de destaque com `.num`. Saldo positivo/negativo/neutro apresenta sinal, ícone e cor sem mudar o cálculo; `formatMoney` existente permaneceu intacto.
- Cartões de lançamentos cancelados continuam não interativos; lançamentos editáveis mantêm o mesmo handler. Filtros/paginação, `IonBackButton` com o mesmo `defaultHref`, formulário, FAB e toast mantidos.
- Formulário usa `oc-field`, CTA `oc-cta` e botão secundário destrutivo `color="danger"`.
- `npm run lint`, `npx tsc --noEmit`, `npm run build` e `npm run test:unit` passaram; suíte com 7 arquivos e 20 testes. Build moderno: 1,785.47 kB JS e 87.66 kB CSS; aviso de chunks acima de 500 kB persiste.
- `/tabs/mais/financeiro` não foi verificada visualmente por falta de sessão. Conferir em 390×844 e 1280×800, claro/escuro e fonte 20px, inclusive saldo negativo/positivo, filtros, paginação, FAB e modal.

### Equipe

- Migrada `EquipePage`: `PageHeader`, `AppCard`, `StatusChip`, `SkeletonList`, `EmptyState` e `ErrorState`.
- Os 4 estilos inline foram extraídos para `EquipePage.css`; não havia hex hardcoded e a tela/folha continuam sem cores hex nem estilos inline.
- Contas, convites e integrantes agora usam cartões base; estados de carregamento, vazio e erro têm apresentação semântica. O seletor de papel, toggle de acesso, cancelamento de convite e ações continuam ligados aos mesmos handlers.
- Formulário de convite usa `oc-field`, `oc-cta` e `oc-link-btn`; o token gerado é exibido em `AppCard` com quebra de linha para evitar overflow.
- Serviços, estado, handlers, `IonFab`, `IonToast`, refresher e rota de retorno foram preservados.
- `npm run lint`, `npx tsc --noEmit`, `npm run build` e `npm run test:unit` passaram; suíte com 7 arquivos e 20 testes. Build moderno: 1,785.98 kB JS e 89.34 kB CSS; aviso de chunks acima de 500 kB persiste.
- `/tabs/mais/equipe` e o modal não foram verificados visualmente por falta de sessão. Conferir em 390×844 e 1280×800, claro/escuro e fonte 20px, incluindo contas próprias/desativadas, convites nos três estados, formulário/token, foco e alvos.

### Mais

- Migrada `MaisPage`: `PageHeader`, `AppCard` e `StatusChip` aplicados à identidade e ao cartão de perfil.
- Os 2 estilos inline foram eliminados; não havia hex hardcoded e a tela/folha continuam sem cores hex nem estilos inline.
- As opções de Gestão continuam como `IonItem` com os mesmos `routerLink`, preservando a navegação SPA. Tema, permissões e saída da conta mantêm handlers e valores existentes; o ícone de Auditoria usa ação primária, não âmbar sobre superfície clara.
- Listas, texto, segmentação do tema e botão de saída receberam estilos escopados e semânticos em `MaisPage.css`.
- `npm run lint`, `npx tsc --noEmit`, `npm run build` e `npm run test:unit` passaram; suíte com 7 arquivos e 20 testes. Build moderno: 1,785.80 kB JS e 90.37 kB CSS; aviso de chunks acima de 500 kB persiste.
- `/tabs/mais` não foi verificada visualmente por falta de sessão. Conferir em 390×844 e 1280×800, claro/escuro e fonte 20px, incluindo permissões dos links, segmentação de tema, perfil e saída da conta.

### Auditoria

- Migrada `AuditoriaPage`: `PageHeader`, `AppCard`, `StatusChip`, `SkeletonList`, `EmptyState` e `ErrorState`.
- Os 9 estilos inline foram extraídos para `AuditoriaPage.css`; não havia hex hardcoded e a tela/folha continuam sem cores hex nem estilos inline.
- Filtros de entidade/operação/autor mantêm os mesmos valores e handlers, agora como campos semânticos. Eventos exibem operação com ícone, rótulo e estado; detalhes de campos mantêm a formatação e os valores existentes.
- Paginação e refresher foram preservados; alvos dos botões de paginação passam a 44px. Listagem e filtros ficam centralizados em até 960px em telas largas.
- `npm run lint`, `npx tsc --noEmit`, `npm run build` e `npm run test:unit` passaram; suíte com 7 arquivos e 20 testes. Build moderno: 1,785.48 kB JS e 91.61 kB CSS; aviso de chunks acima de 500 kB persiste.
- `/tabs/mais/auditoria` não foi verificada visualmente por falta de sessão. Conferir em 390×844 e 1280×800, claro/escuro e fonte 20px, filtros sticky, registros longos, paginação, estados vazio/erro e refresher.

### Redefinir senha

- Migrada `ResetPasswordPage`: `PageHeader`, `AppCard`, `SkeletonList` e `ErrorState`.
- Os 9 estilos inline foram extraídos para `ResetPasswordPage.css`; não havia hex hardcoded e a tela/folha continuam sem cores hex nem estilos inline.
- Campos usam `oc-field`, mantêm `autocomplete="new-password"` e exibem erros com ícone/texto vinculados via `aria-describedby`; sucesso e erro são anunciados por regiões acessíveis. CTA principal e retorno usam `oc-cta`/`oc-link-btn`.
- Validação de senha, chamadas de auth, handlers, navegação e tempos existentes foram preservados; Login continua intocado.
- `npm run lint`, `npx tsc --noEmit`, `npm run build` e `npm run test:unit` passaram; suíte com 7 arquivos e 20 testes. Build moderno: 1,786.60 kB JS e 92.98 kB CSS; aviso de chunks acima de 500 kB persiste.
- `/reset-password` não foi verificada visualmente por falta de sessão/token de recuperação. Conferir em 390×844 e 1280×800, claro/escuro e fonte 20px, sucesso, erros de senha/conexão e link inválido/expirado.

### Callback de autenticação

- Migrada `AuthCallbackPage` com `PageHeader` e status de carregamento acessível; o spinner e a mensagem permanecem centralizados.
- O estilo inline foi extraído para `AuthCallbackPage.css`; não havia hex hardcoded e a tela/folha continuam sem cores hex nem estilos inline.
- Processamento da URL, efeito, destinos de navegação e chamadas de autenticação foram preservados.
- `npm run lint`, `npx tsc --noEmit`, `npm run build` e `npm run test:unit` passaram; suíte com 7 arquivos e 20 testes. Build moderno: 1,786.61 kB JS e 93.22 kB CSS; aviso de chunks acima de 500 kB persiste.
- `/auth/callback` não foi validada visualmente com URL real de autenticação. Conferir em 390×844 e 1280×800, claro/escuro, mensagem/spinner e redirecionamentos de sucesso, recuperação e falha.

### Fechamento da Fase 4

- Concluídas as telas restantes da auditoria nesta fase: Tarefas, EPIs, RDO, Financeiro, Equipe, Mais, Auditoria, Redefinir senha e Callback de autenticação. Obras já havia sido migrada como piloto na Fase 3.
- Login, serviços, lógica de dados, FABs, alertas/toasts e branding nativo permaneceram fora das alterações.
- Não existe tela/rota Perfil independente no inventário auditado.
- Inspeção visual autenticada permanece pendente nas rotas protegidas; o ambiente redireciona para Login sem sessão. Não foi feita validação real do fluxo de recuperação/callback sem URL válida.
- Conferência manual consolidada: rotas de Obras, Tarefas, EPIs, RDO, Financeiro, Equipe, Mais e Auditoria; `/reset-password` com link válido/inválido; `/auth/callback` com sucesso/recuperação/falha. Em cada tela, conferir 390×844 e 1280×800, tema claro/escuro e `html { font-size: 20px }`; validar safe area, scroll, foco/alvos, estados, modais/FABs/refresher e navegação.

## Fase 5 — Concluída

### Limpeza e relatório final

- Removidos `src/pages/Tab1.tsx`, `Tab1.css`, `Tab2.tsx`, `Tab2.css`, `Tab3.tsx`, `Tab3.css`, `src/components/ExploreContainer.tsx` e `ExploreContainer.css`.
- A exclusão foi confirmada por grep: nenhuma referência externa a `Tab1`, `Tab2`, `Tab3` ou `ExploreContainer` permanece em `src`; os únicos usos eram os imports internos dos próprios arquivos legado.
- O grep final encontrou 14 ocorrências de `style={{` em `src`: 13 em `LoginPage.tsx`, fora do escopo, e 1 em `ProtectedRoute.tsx`, usada para centralizar o estado de carregamento e não vinculada a uma tela migrada.
- O grep final encontrou 106 valores hardcoded de cor em 4 arquivos: `theme/tokens.css` (24), `theme/variables.css` (72), `components/ui/styles.css` (8) e `DesignSystemShowcase.css` (2). Os valores de tokens/paleta Ionic são a fonte do tema; os valores em `components/ui/styles.css` são branco/rgba sobre superfícies de marca do PageHeader; os dois valores do showcase são branco sobre o botão de alternância no hero.
- Nenhum estilo inline ou cor hardcoded permanece nas páginas/folhas migradas da Fase 4.
- `docs/DESIGN_SYSTEM.md` já estava modificado antes desta fase e foi preservado fora do commit da Fase 5.

### Validação da Fase 5

- `node scripts/check-contrast.mjs`: passou; todas as combinações claras/escuras atenderam aos mínimos definidos.
- `npm run lint`: passou; ESLint, typecheck E2E e Prettier.
- `npx tsc --noEmit`: passou.
- `npm run build`: passou; 316 módulos transformados. Build moderno: JS 1,786.61 kB e CSS 93.22 kB.
- Comparação com o baseline da auditoria: JS +6.17 kB e CSS +34.73 kB. O aumento de CSS corresponde aos tokens, componentes base e folhas das telas migradas; o JS é maior porque os componentes base passaram a ser usados em produção.
- O aviso de chunks acima de 500 kB permanece.
- A remoção dos arquivos legado não alterou o bundle final, pois eles não eram importados por rotas ou módulos alcançáveis.

### Fechamento

- Login continua intocado; a variante escura do Login foi somente proposta, não implementada.
- Não foi possível validar visualmente as rotas autenticadas ou os fluxos de recuperação/callback sem sessão/URL válida. Conferir em 390×844 e 1280×800, claro/escuro e `html { font-size: 20px }`, incluindo safe area, scroll, foco/alvos, estados, modais/FABs/refresher e redirecionamentos.
- Próxima fase: nenhuma; o plano termina na Fase 5.
