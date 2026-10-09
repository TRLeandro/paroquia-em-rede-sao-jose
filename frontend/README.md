# Frontend

This project was generated using [Angular CLI](https://github.com/angular/angular-cli) version 22.2.0.

## Ambiente e design system

Use Node.js 24, conforme `.nvmrc` e o workflow do frontend. Com nvm:

```bash
cd frontend
nvm install
nvm use
npm ci
npm start
```

A referência visual está em `../docs/design/DESIGN.md` e
`../docs/design/prototipo/index.html`. Checklist de mapeamento para Tailwind v4,
em `src/styles.css`:

- [x] Cores com as mesmas chaves do design (`bg`, `surface`, `surface-2`, `line`,
      `line-2`, `ink`, `ink-2`, `muted`, `placeholder`, `navy*`, `gold*`, `green*`, `red*`)
      em `--color-*`.
- [x] Inter 400/500/600/700 servida no bundle local via `@fontsource/inter`, com
      fallback do sistema; família mono reservada a identificadores.
- [x] Papéis tipográficos em `--text-*`, com tamanho, entrelinha, peso e tracking.
- [x] Raios `sm`, `nav`, `md`, `seg`, `lg`, `xl`, `full` em `--radius-*`.
- [x] Espaçamento baseado em 4px, incluindo passos de 6 e 28px, e breakpoint
      `form` de 1100px.
- [x] Sombras `sh-1`, `sh-2`, `sh-3` em `--shadow-*`.
- [x] Tema Material com Inter e cores equivalentes em `src/material-theme.scss`.
- [x] Ícones de linha em máscaras SVG locais, foco visível e respeito a
      `prefers-reduced-motion`.

As telas continuam provisórias. O seletor de pastoral, o usuário e o tempo
litúrgico são dados estáticos nesta etapa. A sidebar segue os sete itens do
protótipo; telas sem rota implementada aparecem indisponíveis. No celular,
o menu inferior preserva os cinco destinos já existentes.

O botão de recolher usa `BreakpointObserver` e só é renderizado a partir de
768px, dentro do cabeçalho azul da sidebar, inclusive quando recolhida. O teste
da sidebar verifica sua remoção no celular sem alterar o estado
salvo no desktop; a suíte também cobre a restauração desse estado.

Para validar a entrega:

```bash
npm test -- --watch=false
npm run build
```

## Development server

To start a local development server, run:

```bash
ng serve
```

Once the server is running, open your browser and navigate to `http://localhost:4200/`. The application will automatically reload whenever you modify any of the source files.

## Code scaffolding

Todos os componentes mantêm lógica em `.ts`, template em `.html` e estilos em
`.css`, inclusive quando o CSS está vazio. O `angular.json` configura o gerador
para manter essa organização nos próximos componentes.

Angular CLI includes powerful code scaffolding tools. To generate a new component, run:

```bash
ng generate component component-name
```

For a complete list of available schematics (such as `components`, `directives`, or `pipes`), run:

```bash
ng generate --help
```

## Building

To build the project run:

```bash
ng build
```

This will compile your project and store the build artifacts in the `dist/` directory. By default, the production build optimizes your application for performance and speed.

## Running unit tests

To execute unit tests with the [Vitest](https://vitest.dev/) test runner, use the following command:

```bash
ng test
```

## Running end-to-end tests

For end-to-end (e2e) testing, run:

```bash
ng e2e
```

Angular CLI does not come with an end-to-end testing framework by default. You can choose one that suits your needs.

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.
