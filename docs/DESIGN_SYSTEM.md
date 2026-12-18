# Design system ObraControl Mobile

## Camadas e tokens

`src/theme/tokens.css` define os tokens de marca, tipografia, forma, espaço, sombra e movimento, além dos tokens semânticos. Componentes e telas devem consumir a camada semântica (`--surface`, `--text`, `--text-soft`, `--border-subtle`, `--action`, etc.); use cores de marca diretamente apenas em elementos de identidade visual.

`src/theme/variables.css` mapeia as cores e superfícies para as variáveis Ionic. O seletor de tema escuro é `:root.ion-palette-dark`, aplicado no `<html>` por `ThemeContext`. A ordem dos imports no `App.tsx` deve permanecer: CSS Ionic e paleta escura → `tokens.css` → `variables.css` → `components.css`.

Não crie `--border`, `--background` ou `--color` em `:root`, pois esses nomes podem colidir com propriedades customizadas dos componentes Ionic. Nomes de borda da aplicação devem ser semânticos, como `--border-subtle`.

## Tipografia, forma e movimento

- Títulos, números de destaque e CTA: `--font-display` (Bricolage Grotesque Variable), geralmente peso 700/800, espaçamento entre letras negativo e line-height compacto.
- Texto e controles: `--font-body` (DM Sans Variable); inputs devem permanecer em pelo menos 16px para evitar zoom automático no iOS.
- Use `.num` para valores tabulares, como valores monetários.
- Use raios e espaçamentos existentes (`--radius-*`, `--space-*`) em vez de valores repetidos.
- Reduza ou remova animações decorativas em `prefers-reduced-motion`.

As fontes são autohospedadas via `@fontsource-variable/bricolage-grotesque` e `@fontsource-variable/dm-sans`. O CSS dos pacotes registra as famílias `Bricolage Grotesque Variable` e `DM Sans Variable`.

## Uso de cor e acessibilidade

- Prefira propriedades Ionic como `color="primary"`, `color="danger"` e `color="medium"` quando apropriado.
- Âmbar serve como preenchimento com texto escuro ou como ícone sobre fundo escuro; não use âmbar como texto sobre superfície clara.
- Estados devem combinar cor, ícone e rótulo, não apenas cor.
- Mantenha contraste de texto ≥ 4,5:1 e de bordas/foco ≥ 3:1. Verifique as combinações em ambos os temas com `node scripts/check-contrast.mjs`.
- Foco usa `--focus-ring`: ultramarine no tema claro e âmbar no escuro.
- Alvos interativos devem ter pelo menos 44px; controles de formulário e CTA, pelo menos 56px.

## Contraste verificado

Razões calculadas pelo script `scripts/check-contrast.mjs` com os tokens atuais:

| Combinação | Claro | Escuro | Mínimo |
|---|---:|---:|---:|
| Texto/superfície | 17,22:1 | 17,00:1 | 4,5:1 |
| Texto/superfície elevada | 18,46:1 | 15,26:1 | 4,5:1 |
| Texto suave/superfície | 6,23:1 | 9,43:1 | 4,5:1 |
| Texto suave/superfície elevada | 6,68:1 | 8,46:1 | 4,5:1 |
| Ação/superfície | 7,99:1 | 5,64:1 | 4,5:1 |
| Ação/superfície elevada | 8,57:1 | 5,06:1 | 4,5:1 |
| Borda de campo/superfície | 3,34:1 | 3,95:1 | 3:1 |
| Foco/superfície | 7,99:1 | 12,46:1 | 3:1 |
| Erro/superfície e superfície elevada | 5,32–5,71:1 | 6,93–7,72:1 | 4,5:1 |
| Sucesso/superfície e superfície elevada | 4,98–5,34:1 | 9,73–10,83:1 | 4,5:1 |

O script também valida a cor de contraste de cada uma das nove cores Ionic, para os dois temas; todas atendem a 4,5:1.

| Cor Ionic (texto de contraste/fundo) | Claro | Escuro |
|---|---:|---:|
| `primary` | 8,57:1 | 5,44:1 |
| `secondary` | 18,46:1 | 9,09:1 |
| `tertiary` | 12,09:1 | 7,23:1 |
| `success` | 5,34:1 | 10,45:1 |
| `warning` | 12,02:1 | 12,02:1 |
| `danger` | 5,71:1 | 7,45:1 |
| `medium` | 6,68:1 | 9,09:1 |
| `light` | 17,22:1 | 16,40:1 |
| `dark` | 18,46:1 | 16,40:1 |

## Componentes e estilos

- Classes próprias usam o prefixo `oc-`.
- Use `.oc-field` para controles de formulário, `.oc-cta` para ação primária, `.oc-link-btn` para ação textual e `.oc-divider` para separadores com rótulo.
- As regras globais de Ionic estão em `src/theme/components.css`; evite seletores amplos que alterem estados ou conteúdo de telas fora do objetivo.
- Centralize conteúdo amplo em telas com breakpoint de 900px ou mais, com limite próximo de 960px; não introduza novos layouts de navegação.

## Como adicionar um token

1. Verifique se já existe um token que representa o mesmo papel visual.
2. Se necessário, adicione um token de marca/primitivo e um nome semântico que descreva o papel, sem usar `--border`, `--background` ou `--color` em `:root`.
3. Defina o valor semântico para claro e escuro usando o seletor `:root.ion-palette-dark`.
4. Se o token afeta contraste, inclua os pares relevantes em `scripts/check-contrast.mjs`, ajuste os valores até passar e atualize a tabela neste documento.
5. Reutilize o token em CSS; não duplique o valor literal em componentes.
