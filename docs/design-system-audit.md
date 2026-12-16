# Auditoria do design system — Fase 0

Data da auditoria: 2026-12-16  
Escopo: leitura do repositório, inventário estático e baseline de lint, TypeScript e build. Nenhum código da aplicação foi alterado nesta fase.

## 1. Ionic, tema e imports

- `@ionic/react`: instalado `9.0.14`; o manifesto declara `^9.0.0`.
- `src/theme/` contém somente `variables.css` (112 bytes), que tem apenas um comentário sobre theming; não há tokens ou personalizações para preservar.
- `App.tsx` importa, nesta ordem, `core.css`, `normalize.css`, `structure.css`, `typography.css`, os utilitários Ionic (`padding`, `float-elements`, `text-alignment`, `text-transformation`, `flex-utils`, `display`), `palettes/dark.class.css` e, por fim, `./theme/variables.css`.
- `main.tsx` importa React, `createRoot` e `App`; não importa CSS.
- O mecanismo pretendido está indicado no comentário de `App.tsx`: classe `ion-palette-dark` no elemento `<html>` (`document.documentElement`).
- **Divergência crítica observada:** a cópia local atualmente modificada de `ThemeContext.tsx` chama `classList.toggle(':root.ion-palette-dark', dark)`. Esse argumento é um nome literal de classe, não um seletor CSS nem a classe `ion-palette-dark`. Portanto, o mecanismo atual não aplica a classe escura esperada. O arquivo já estava modificado antes desta auditoria e foi preservado; não corrigi código na Fase 0.
- Não usar `prefers-color-scheme` como seletor semântico: o estado atual do tema é controlado pelo `ThemeContext`/preferência armazenada. O provider também consulta a preferência do sistema como valor inicial/fallback, mas alterna a classe pelo efeito acima.

## 2. Inventário de estilos inline e cores

Contagem literal de `style={{` e de expressões hex/`rgb()`/`rgba()` nos arquivos `src/**/*.{tsx,css}`:

| Arquivo | `style={{` | Cores hardcoded |
|---|---:|---:|
| `src/components/ProtectedRoute.tsx` | 1 | 0 |
| `src/pages/AuditoriaPage.tsx` | 9 | 0 |
| `src/pages/AuthCallbackPage.tsx` | 1 | 0 |
| `src/pages/EpisPage.tsx` | 17 | 0 |
| `src/pages/EquipePage.tsx` | 4 | 0 |
| `src/pages/FinanceiroPage.tsx` | 17 | 0 |
| `src/pages/LoginPage.tsx` | 13 | 0 |
| `src/pages/MaisPage.tsx` | 2 | 0 |
| `src/pages/ObrasPage.tsx` | 12 | 0 |
| `src/pages/RdoPage.tsx` | 41 | 0 |
| `src/pages/ResetPasswordPage.tsx` | 9 | 0 |
| `src/pages/TarefasPage.tsx` | 7 | 0 |
| `src/components/ExploreContainer.css` | 0 | 1 |
| **Total** | **133** | **1** |

A única cor hardcoded encontrada foi `#8c8c8c` em `ExploreContainer.css`. Não foram encontradas expressões hex/`rgb()`/`rgba()` em TSX. A contagem inclui o Login, que está fora do escopo de migração e não deve ser editado.

## 3. Rotas, abas e componentes Ionic

### Rotas

- `/login` → Login.
- `/auth/callback` → callback de autenticação.
- `/reset-password` → redefinição de senha.
- `/tabs/*` → layout protegido por autenticação.
- `/` e rotas desconhecidas redirecionam para `/tabs/obras`.
- Rotas dentro das abas: Obras (`/tabs/obras`), RDO (`/tabs/rdo`), EPIs (`/tabs/epis`), Tarefas (`/tabs/tarefas`), Mais (`/tabs/mais`), Financeiro (`/tabs/mais/financeiro`), Equipe (`/tabs/mais/equipe`) e Auditoria (`/tabs/mais/auditoria`). Financeiro e Auditoria têm proteção adicional por papel.
- Cinco abas visíveis: Obras, RDO, EPIs, Tarefas e Mais.

### Componentes de interface observados

- `IonFab`/`IonFabButton`: Obras, RDO, EPIs, Tarefas, Financeiro e Equipe (6 telas); não alterar os FABs.
- `IonToast`: Obras, RDO, EPIs, Tarefas, Financeiro e Equipe (6 telas).
- `IonAlert`: RDO (2 instâncias).
- `IonModal`: Obras, RDO, EPIs, Tarefas, Financeiro e Equipe.
- `IonRefresher`: Obras, RDO, EPIs, Tarefas, Financeiro, Equipe e Auditoria (7 telas).
- `IonSpinner`: presente em telas de carregamento e ações, incluindo ProtectedRoute e páginas de autenticação e conteúdo.
- `IonLoading`, `useIonToast` e `useIonAlert`: não encontrados.

### Padrão atual de CSS

- Não há CSS Modules nem folhas CSS próprias nas páginas reais.
- O tema global é `src/theme/variables.css`; a estrutura e os componentes usam principalmente CSS padrão do Ionic e estilos inline.
- As únicas importações de CSS ao lado de componentes/páginas pertencem ao template legado: `Tab1.css`, `Tab2.css`, `Tab3.css` e `ExploreContainer.css`.
- A premissa de um CSS próprio do Login/importação de Google Fonts não se confirmou: `LoginPage.tsx` não importa uma folha CSS, não há arquivo de estilo do Login no inventário e a busca por `fonts.googleapis.com`/`@import` não encontrou correspondência. O Login tem 13 estilos inline. Mantê-lo fora das mudanças segue obrigatório.

## 4. Telas de template/legado

O grep encontrou `Tab1`, `Tab2` e `Tab3` importando `ExploreContainer` e suas próprias folhas CSS; `ExploreContainer.tsx`, por sua vez, importa `ExploreContainer.css`. Nenhum desses componentes aparece nas rotas de `App.tsx` ou `TabsLayout.tsx`, portanto não são telas alcançáveis pela navegação atual, mas **não estão sem referências no código**. Não remover nesta fase; qualquer remoção futura deve considerar esses imports internos e obedecer à restrição de Fase 5.

## 5. Baseline

Comandos executados no estado atual:

- `npm run lint` — **passou**: ESLint sem warnings, `tsc -p tsconfig.e2e.json` e Prettier.
- `npx tsc --noEmit` — **passou**.
- `npm run build` — **passou**: `tsc` e Vite; 293 módulos transformados.
- Scripts confirmados em `package.json`: `lint`, `build`; não há script dedicado `typecheck`, por isso o comando TypeScript pedido foi executado diretamente.

Resumo do build Vite:

- CSS: `58.49 kB` (`7.61 kB` gzip).
- Bundle JS principal moderno: `1,780.44 kB` (`410.01 kB` gzip).
- Bundle JS principal legacy: `1,849.23 kB` (`421.70 kB` gzip).
- O build também gera chunks menores e variantes legacy. A soma bruta dos arquivos de `dist/assets` foi `3,783,382` bytes; não representa o download de um único cliente, pois inclui variantes modernas e legacy.
- Vite emitiu aviso de chunks acima de `500 kB` após minificação nas variantes moderna e legacy. Build terminou com sucesso.

## 6. Plano de migração e riscos

Ordem proposta para as telas dentro do escopo. A auditoria não migrou telas.

| Ordem | Tela | Inline atual | Risco estimado | Observação |
|---:|---|---:|---|---|
| 1 | Obras (piloto) | 12 | Médio | Tela inicial e visível; combina cards/resumo, filtro, FAB, refresher, modal e toast. |
| 2 | Tarefas | 7 | Médio | Menos estilos inline, mas inclui FAB, modal, refresher e toast. |
| 3 | EPIs | 17 | Alto | Formulários, chips de estado, FAB, dois modais, refresher e toast. |
| 4 | RDO | 41 | Alto | Maior concentração de estilos; vários modais, preview de foto, alertas, refresher e FAB. |
| 5 | Financeiro | 17 | Alto | Resumos e valores, modal, refresher, FAB e toast; requer atenção a números e estados. |
| 6 | Equipe | 4 | Médio | Convites e formulários em modal, FAB, refresher e toast. |
| 7 | Mais | 2 | Baixo | Tela de acesso às opções e navegação de conteúdo. |
| 8 | Auditoria | 9 | Médio | Dados densos, detalhes e refresher; conferir legibilidade em telas menores. |
| 9 | Redefinir senha | 9 | Médio | Formulário de autenticação fora do Login; estilos Ionic globais podem afetar seus campos. |
| 10 | Callback de autenticação | 1 | Baixo | Tela curta de estado/carregamento. |

Riscos transversais dos estilos globais:

- Mapeamento de cores/fontes Ionic alcança todas as telas, inclusive Login, callback e redefinição; regras devem ser restritas e não reestruturar o Login.
- Estilos de `IonHeader`/`IonToolbar`, segmentos, chips, refresher e modais podem alterar layouts existentes. As seis telas com FAB e seus modais precisam de verificação específica para sobreposição e safe area.
- A camada global não substitui os 133 estilos inline; eles prevalecem sobre regras CSS de autor comuns e exigem migração por tela, preservando valores e lógica dinâmica.
- `ThemeContext.tsx` tem a divergência de seletor descrita na seção 1. O modo escuro precisa estar funcional antes de avaliar o resultado visual das telas.
- O Login não pode ser migrado; deverá ser incluído somente em regressões visuais causadas por CSS/tokens globais.
- Foco, contraste, alvos de toque, `prefers-reduced-motion` e integridade do layout com `html { font-size: 20px }` não podem ser comprovados apenas por inspeção estática.

## Limites da verificação visual

Não foi feita validação em navegador ou captura de tela nesta fase. Após a fundação e cada migração, verificar em **390×844** e **1280×800**, nos modos claro e escuro:

1. Login e redefinição de senha: campos, erros, botões, cabeçalho, foco e ausência de regressão visual no Login.
2. Obras, RDO, EPIs, Tarefas, Financeiro e Equipe: scroll, cabeçalho, barra inferior/safe area, FAB sem sobreposição, refresher, chips, estados de carregamento/vazio/erro e modais/toasts/alerts.
3. Mais e Auditoria: legibilidade, navegação, conteúdo denso, scroll e estados vazios/carregamento.
4. Callback: conteúdo e spinner centralizados sem overflow.
5. Teclado: foco visível em controles interativos; conferir targets de toque e layout após aplicar `html { font-size: 20px }`.

## Estado do repositório durante a auditoria

A branch solicitada `feat/design-system` foi criada a partir de `main`. Antes da auditoria, `src/contexts/ThemeContext.tsx` já estava modificado no worktree; a mudança foi preservada e não foi incluída no escopo desta fase.
