# Frontend

Interface Angular do Paróquia em Rede. A autorização usa contas comuns com permissões e alcances por ação e uma raiz única. Regras em [REGRAS_NEGOCIO.md](../docs/REGRAS_NEGOCIO.md), formatos HTTP no [contrato de autenticação](../docs/contracts/frontend-auth.md) e referência visual em [DESIGN.md](../docs/design/DESIGN.md).

## Ambiente e execução

Use Node.js 24, conforme `.nvmrc`, e instale as dependências com `npm ci`.

```bash
cd frontend
npm ci
npm start
```

O servidor abre em `http://localhost:4200/`. O proxy encaminha `/api` ao Django na porta 8000. A API precisa das migrations aplicadas e de uma conta criada no banco local. `seed_dev` cria apenas dados fictícios de domínio; a raiz é criada pelo comando `python manage.py criar_administrador`, em `backend/`.

Para trabalhar sem backend:

```bash
npm run start:mock
```

Essa configuração carrega explicitamente os adaptadores de demonstração. Contas fictícias de `src/app/core/auth/mock-data.ts`, todas com a senha de teste `Senha-Forte-2026`:

| E-mail | Configuração de exemplo |
| --- | --- |
| `admin@paroquia.org` | Raiz com todas as ações |
| `padre@paroquia.org` | Conta comum com concessões amplas |
| `coord@paroquia.org` | Conta comum com ações por pastoral em Coroinhas, sem homologar cadastros |

Os nomes e e-mails não concedem permissões. Alterações do mock vivem em memória e reiniciam ao recarregar; a identidade fictícia pode ser restaurada pelo ID salvo. O mock não envia mensagens reais e não reproduz a segurança dos cookies, o código real por e-mail ou os links de definição de senha.

`npm start` e o build de produção usam HTTP, sem fallback para mock quando a API falha. `environment.apiUrl` define a base, atualmente `/api`. A hospedagem precisa encaminhar essa base à API e servir `index.html` para rotas da SPA.

## Telas e navegação

A interface inclui painel, membros, homologação, missas, escalas, Usuários e grupos, Configurações e Segurança da conta. A missa de última hora abre em um diálogo de Missas. Membros > Usuários oferece concessões simplificadas por modelos autorizados, sem criar filiação de Membro para funcionários. A gestão completa fica em `/usuarios`; `/perfis` redireciona para essa rota.

Menus e ações refletem as permissões atuais. Configurações reúne pastorais, calendário litúrgico, funções e mensagens, conforme as capacidades da conta. A raiz fica fora da gestão e só é mantida pelo terminal. Contas comuns podem existir sem ser Membro e sem permissões. Modelos são cópias independentes, com prévia ao aplicar em conta existente. No cadastro administrativo o modelo é opcional; na gestão simplificada ele é obrigatório.

Páginas públicas: disponibilidade em `/d/:token`, ciência em `/c/:token` e termo LGPD em `/l/:token`. Os links não concedem sessão administrativa. Recuperação em `/recuperar-senha`; definição em `/definir-senha?uid=...&token=...`.

## Sessão e segurança

No modo HTTP, access, refresh e reconhecimento do navegador ficam em cookies HttpOnly definidos pela API. Não há tokens persistidos no localStorage nem retornados ao Angular em JSON. A aplicação remove chaves legadas ao iniciar. CSRF é obtido em `/api/auth/csrf/` e enviado nas mutações não públicas da API.

`/api/auth/me/` fornece identidade e permissões atuais. Logout revoga a sessão no servidor, invalidando access e refresh. Prazo absoluto padrão de 12 horas, inatividade de 30 minutos com aviso aos 28 e confirmação recente de cinco minutos para gravações sensíveis. Segurança da conta lista as sessões do próprio titular e permite encerrá-las individualmente. Sair e remover acesso também revoga o reconhecimento apresentado.

A dispensa do código por sete dias é opcional e não estende a sessão. Lembrar meu e-mail é independente e salva somente o endereço validado em `paroquia.email-lembrado.v1.<modo>`. O marcador entre abas não contém credenciais; Web Locks serializa operações de autenticação quando disponível. Falha de rede no logout é informada e permite nova tentativa.

O build mantém `security.autoCsp`. CSP e cookies HttpOnly não substituem validação e autorização na API nem eliminam o risco de XSS executar ações. Consulte [SECURITY.md](../SECURITY.md).

## Design e organização

Angular 22 standalone e zoneless, TypeScript 6, RxJS, Material e Tailwind CSS 4. Inter é servida localmente. Cores, tipografia, raios e espaçamentos estão em `src/styles.css`, alinhados ao [design system](../docs/design/DESIGN.md). A organização principal separa `.ts`, `.html` e `.css`; os componentes de segurança da conta e confirmação de identidade existentes usam template e estilos inline. Testes unitários ficam ao lado do código. Convenções em [AGENTS.md](AGENTS.md).

## Validação

```bash
npm run lint
npm test -- --watch=false
npm run build
npm run test:e2e:mock
npm run test:e2e:http
```

Mock usa navegador e dados fictícios na porta 4200. HTTP usa o build de produção na porta 4201 e intercepta respostas, sem comprovar integração com Django. `PLAYWRIGHT_MOCK_PORT` e `PLAYWRIGHT_HTTP_PORT` permitem portas alternativas; `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` seleciona Chromium já instalado. Para instalar o navegador de testes, use `npx playwright install chromium`.

`npm run test:e2e:real` integra Django, Angular e PostgreSQL com o banco descartável `paroquia_e2e`. O executor recria exclusivamente esse banco. Leia o procedimento de isolamento nas [notas de desenvolvimento](NOTAS-DESENVOLVIMENTO.md#testes-reais-isolados) antes de executar. Use `E2E_API_PORT=8002` quando 8000 estiver ocupada. Não use banco de produção.

Relatórios ficam em `playwright-report/` e traces em `test-results/`. Cenários marcados como `fixme`/`skip` não comprovam funcionamento. As imagens de referência e seus limites estão em [evidências visuais](e2e/visual/README.md); não atualizar baselines automaticamente para esconder regressão.

No Windows, se o Vitest falhar com ENOENT antes de coletar testes por causa dos temporários da sandbox, crie `frontend/.angular/tmp` e defina TEMP e TMP para o caminho absoluto desse diretório na sessão antes de repetir o comando. Não é necessário alterar dependências.
