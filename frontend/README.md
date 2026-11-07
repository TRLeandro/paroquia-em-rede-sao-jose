# Frontend

> **Nova gestão de acesso: especificação aprovada, implementação pendente.** Exemplos de perfis e contas deste guia ainda pertencem ao código anterior. Para o alvo sem perfis fixos, consulte [regras](../docs/REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo) e [contrato](../docs/contracts/frontend-auth.md). Não tratar resultados históricos como validação da mudança.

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

A referência visual está em `../docs/design/DESIGN.md` (o protótipo publicado é o
próprio frontend em modo de demonstração). Checklist de mapeamento para Tailwind v4,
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

Todas as telas do MVP estão implementadas e ligadas à API: painel, membros (com perfis
de acesso em pop-up), homologação, missas (com missa de última hora em pop-up e o
calendário litúrgico importado), escalas, configurações (só Admin) e as páginas públicas
de disponibilidade (`/d/:token`), ciência (`/c/:token`) e termo LGPD (`/l/:token`).
O que o perfil não pode usar não aparece no menu nem na tela. Sidebar fixa de 240px no
desktop, com conta e notificações no rodapé; no celular, menu de três tracinhos.

Para validar a entrega:

```bash
npm test -- --watch=false
npm run build
```

## Autenticação e perfis

`npm start` usa a API real do Django para autenticação e gestão de perfis.
Inicie o backend na porta 8000 com o banco configurado e as migrações aplicadas
(ver [README do projeto](../README.md)); entre com uma conta desse banco.

Para trabalhar sem backend, use `npm start -- --configuration mock`.
Somente essa configuração carrega os adaptadores e dados fictícios de
`src/app/core/auth/mock-data.ts`. Contas do mock:

| Perfil      | E-mail             | Senha de desenvolvimento |
| ----------- | ------------------ | ------------------------ |
| Pároco      | padre@paroquia.org | Senha-Forte-2026         |
| Admin       | admin@paroquia.org | Senha-Forte-2026         |
| Coordenador | coord@paroquia.org | Senha-Forte-2026         |

Acesso administrativo: `/login` (com código de acesso por e-mail quando o backend usa
segundo fator). Recuperação: `/recuperar-senha`. O link enviado
por e-mail abre `/definir-senha?uid=...&token=...` para criar ou redefinir a senha,
com confirmação, validação pela API e retorno ao login. O Pároco e o
Administrador usam o pop-up Perfis de acesso, em Membros (`/perfis` redireciona para
`/membros?perfis=1`), promovem pessoas ativas e retiram o perfil de coordenadores.
O Pároco e o Administrador não aparecem como promovíveis.
Pessoas sem conta precisam de e-mail para receber o link de criação de senha.
Uma pastoral pode ter vários coordenadores; outros perfis são preservados ao
retirar a coordenação. Retirar o último Coordenador ativo da pastoral exige
confirmação adicional; cancelar preserva os dados. Ninguém altera o próprio perfil. O mock mantém alterações
durante a execução; recarregar reinicia os dados fictícios. Nenhum e-mail real é
enviado, e novas contas do mock continuam sem senha utilizável.

`npm start`, `npm run build` e `npm start -- --configuration production` usam HTTP. O build
de produção exclui os providers e dados do mock; falhas HTTP não ativam mock.
A URL base é `environment.apiUrl`, atualmente `/api`. O proxy de desenvolvimento
aponta para Django. A hospedagem de produção deve encaminhar `/api` ao backend
e suportar fallback de rotas Angular para `index.html`.

Sessões mock e HTTP usam chaves diferentes: `paroquia.auth.v1.mock` e
`paroquia.auth.v1.http`. Persistem somente tokens e identidade mínima; senha
não é salva. Ao sair, o refresh é cancelado no servidor (`/auth/logout/`) e a sessão
local é limpa, de forma sincronizada entre abas. Preferências de layout
são preservadas. Se o storage estiver indisponível, a sessão vive em memória.
`localStorage` é acessível por JavaScript e não protege tokens contra XSS.
O build de produção gera uma CSP estrita com `security.autoCsp`, sem liberar
`unsafe-eval`, para reduzir a execução de scripts injetados. Essa mitigação não
torna o localStorage inacessível ao JavaScript autorizado.
Guards e botões ocultos não substituem autorização do servidor.

O [contrato de integração](../docs/contracts/frontend-auth.md) descreve os
campos dos endpoints existentes no Django. `/auth/me/` valida a sessão e fornece
a identidade e os perfis atuais para restauração e refresh, rejeitando contas
removidas e pessoas inativas. `/pastorais/` e `/pessoas/` estão implementados.
O login e `/auth/me/` retornam `pastoral_nome`; a navbar mostra o nome da pastoral
e `Coordenador · Coroinhas`, por exemplo. O campo é preservado na sessão e
atualizado na restauração e no refresh. Versões anteriores sem esse campo
continuam aceitas; com vínculo sem nome, o seletor exibe “Pastoral não informada”.
A tela trata a ausência da listagem com mensagem de indisponibilidade e nova
tentativa, sem exibir listas vazias ou permitir alterações com dados antigos.
`/membros/` não oferece a identidade e os perfis necessários para substituir
`/pessoas/`. Os fluxos são validados com mock e HTTP simulado.
A identidade usa `nome_completo` e `perfis[]`, com valores
`PAROCO`, `ADMINISTRADOR` e `COORDENADOR`. Alterações usam o id da Pessoa e
`acao: PROMOVER|REBAIXAR`; o id de Usuario não substitui o id da Pessoa.
A tela pública de definição de senha consome a API já existente no backend;
erros de link inválido/expirado e de senha são exibidos com opção de nova recuperação.
O mock não emite nem aceita links de definição de senha; esse fluxo é validado
na suíte HTTP e nos testes de backend.

A API real restringe a gestão de perfis a Pároco ou Administrador e recusa
promover o Pároco ou o Administrador. Permanecem pendentes no servidor: motivo de
rebaixamento, notificações WhatsApp e suspensão de
escalas sem Coordenador. O frontend não apresenta esses itens como concluídos;
o [contrato de integração](../docs/contracts/frontend-auth.md) detalha os limites.

## Testes de autenticação e perfis

```bash
npm ci
npx playwright install --with-deps chromium
npm test -- --watch=false
npm run test:e2e
```

`test:e2e` faz o build de produção e executa as duas suítes:

- `npm run test:e2e:mock`: navegador na configuração `mock`, porta 4200, com contas
  fictícias, responsividade, teclado, foco, promoção e rebaixamento.
- `npm run test:e2e:http`: navegador no build de produção na porta 4201, com API
  interceptada pelo Playwright. Requer `npm run build` se executado isoladamente.

Os testes Vitest ficam junto dos serviços/componentes. `src/testing` concentra
utilitários isolados para relógio, storage e respostas pendentes. Os specs usam
os mesmos dados de `core/auth/mock-data.ts`; o código do app não importa `src/testing`.
Os testes HTTP verificam ausência de requisições inesperadas. Relatórios HTML
ficam em `playwright-report/{mock,http}`; capturas e traces de falha ficam em
`test-results/{mock,http}`. A CI executa as mesmas verificações e publica os
artefatos por sete dias. Nenhuma etapa depende de API externa disponível.

Se já houver um Chromium instalado, é possível definir
`PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/caminho/absoluto/do/chromium` para testes
locais. O caminho não é usado na configuração padrão da CI.

### Roteiro de homologação

1. Abrir uma rota administrativa sem sessão: deve ir ao login e retornar ao
   destino permitido após autenticação.
2. Entrar com cada perfil, recarregar e usar Sair. Coordenador não vê homologação
   nem gestão de perfis; links diretos não concedem acesso.
3. Solicitar recuperação para e-mail conhecido e desconhecido: a confirmação
   deve ser a mesma. Abrir o link recebido, confirmar a nova senha e entrar com
   ela. Conferir também link incompleto, expirado e senha recusada pelo servidor.
4. Como Pároco ou Administrador, promover Maria para Coroinhas informando seu e-mail:
   Mateus deve continuar coordenador. Retirar a coordenação de Maria deve manter
   sua Pessoa e remover a conta quando não houver outros perfis.
5. Cancelar o diálogo de promoção deve preservar os dados. Retirar Mateus quando ele for o único Coordenador ativo deve exigir confirmação
   adicional. Como Coordenador, o botão Perfis de acesso não aparece.
6. Conferir login/recuperação/definição de senha em 360, 390, 480, 768 e 1440px;
   conferir perfis em desktop e celular, teclado e restauração de foco dos diálogos.
7. Como Coordenador, conferir o nome da pastoral no topo após login e reload.
8. Rodar a suíte HTTP para renovar token, encerrar refresh inválido e confirmar
   que falha da API aparece como erro, sem login simulado.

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
