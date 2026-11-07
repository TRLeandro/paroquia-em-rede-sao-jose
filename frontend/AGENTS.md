# Frontend

> **Transição aprovada (05/11/2026):** implementar usuários/permissões/modelos conforme [regras](../docs/REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo) e [contrato](../docs/contracts/frontend-auth.md). O código ainda tem perfis antigos; a autorização explícita do mantenedor permite substituí-los. Não exigir nova confirmação das decisões já registradas. Não confundir especificação-alvo com entrega.

Complementa o `AGENTS.md` da raiz, que aponta as regras de domínio e define os limites e o
fluxo geral. Os comandos abaixo partem de `frontend/`.

## 1. Objetivo

Interface administrativa de contas com ações e alcances explícitos, mais as páginas
públicas abertas por link no WhatsApp: disponibilidade, ciência e aceite LGPD. O uso
pelo celular é prioritário. O mesmo código, em modo mock, é o protótipo publicado.

## 2. Stack e arquitetura

Angular 22 standalone e zoneless, TypeScript 6, RxJS, Angular Material, Tailwind CSS 4,
Vitest e Playwright. Use o Node de `.nvmrc` e instale com `npm ci`.

| Local | Conteúdo |
| --- | --- |
| `src/app/core/auth/` | Sessão, interceptor JWT, guards, `permissions.ts`, API e mock de auth |
| `src/app/core/services/` | Clientes da API (`mvp-api.ts`, `membro.service.ts`) e mocks |
| `src/app/core/models/` | Modelos dos contratos |
| `src/app/core/layout/`, `navigation/` | Layout administrativo, menu e breadcrumb |
| `src/app/features/` | Uma pasta por área, com rotas carregadas sob demanda |
| `src/app/shared/` | Componentes, diretivas, validadores e toasts reutilizáveis |
| `src/environments/` | Ambientes de desenvolvimento, mock, produção e Cloudflare |
| `e2e/` | Playwright: mock, HTTP interceptado, `real/` e `visual/` |

As rotas públicas `/d/:token`, `/c/:token` e `/l/:token` não usam sessão.
`angular.json` troca ambiente e backend de autenticação por `fileReplacements`.

## 3. Regras de negócio

As regras de domínio estão em `../docs/REGRAS_NEGOCIO.md`. Na interface:

- Menus e guards apenas refletem as permissões, definidas em `core/auth/permissions.ts`.
  O que a conta não pode usar some da tela; cada ação tem seu alcance.
- Formulários de membro exigem o responsável para menores e o telefone próprio para
  adultos, e não registram aceite LGPD.
- A aprovação do cadastro e o campo `ativo` aparecem como informações distintas.
- Falhas da API mostram o erro e permitem nova tentativa, sem listas vazias enganosas.

Decisões detalhadas de tela estão em `NOTAS-DESENVOLVIMENTO.md`.

## 4. Convenções de código

- Prettier com 100 colunas e aspas simples; `.editorconfig` define 2 espaços.
- Arquivos sem sufixo `.component`: `membros.ts`, `membros.html`, `membros.css`,
  `membros.spec.ts`. Classes usam o sufixo `Component`, e seletores, o prefixo `app-`.
- Componentes standalone com `inject()`, `signal()` e `computed()`. Assinaturas usam
  `takeUntilDestroyed`.
- Nomes de domínio e textos da tela em português; campos da API como no contrato.
- Testes unitários ficam ao lado do código, em `*.spec.ts`.
- Ao alterar a API consumida, atualize o cliente, o mock e os testes juntos.
- Cores, tipografia e espaçamentos vêm de `../docs/design/DESIGN.md`.

## 5. Testes e validação

```bash
npm run lint
npm test -- --watch=false
npm run build
```

Para mudanças em sessão, navegação, permissões ou fluxos cobertos por E2E, execute
também os cenários relevantes do Playwright. Para reproduzir a sequência do CI,
após o build e com Chromium instalado:

```bash
npm run test:e2e:mock
npm run test:e2e:http
```

O E2E HTTP intercepta respostas no navegador; não comprova integração com um backend
real. Essa comprovação vem de `npm run test:e2e:real`, que usa Podman, recria somente
o banco descartável `paroquia_e2e` e sobe Django e Angular. Rode-o quando a mudança
exigir integração real, e use `E2E_API_PORT=8002` se a porta 8000 estiver ocupada.

As imagens de `e2e/visual/baselines/` só mudam após revisão humana; não use
`--update-snapshots` para fazer um teste passar.

Alterações visuais devem ser conferidas em celular (360–480px) e desktop. A suíte
real cobre 360, 390, 768, 1024 e 1440px, com auditoria de acessibilidade por axe.

## 6. Fontes de verdade

- `../docs/contracts/frontend-auth.md`: sessão, perfis e erros.
- `../docs/contracts/`: demais contratos consumidos.
- `../docs/design/DESIGN.md` e `../docs/design/PRODUCT.md`: design system e produto.
- `../docs/design/README.md`: protótipo publicado. A pasta `prototipo/` é histórica.
- `NOTAS-DESENVOLVIMENTO.md`: decisões da integração e diferenças deliberadas.
- `e2e/visual/README.md`: alcance e pendências da comparação visual.
- `../.github/workflows/frontend-ci.yml`: sequência do CI.

## 7. Segurança e limites

- O bundle é público: nunca inclua credenciais, chaves ou dados reais.
- O protótipo publicado é público; `mock-data.ts` e afins contêm só dados fictícios.
- Tokens ficam no `localStorage`. Não amplie o que é persistido nem registre tokens,
  senhas ou dados pessoais em logs, URLs de terceiros ou artefatos de teste.
- O token do link de definição de senha e a senha não são persistidos no navegador.
- Preserve o `security.autoCsp` do build de produção.
- A autorização definitiva pertence à API.

## 8. Fluxo de trabalho

1. Leia a issue, o contrato, o caso de uso e a tela correspondente no design;
   apresente a avaliação de impacto exigida pelo `AGENTS.md` da raiz.
2. Confira se a API já oferece os dados. Não invente campos nem simule o que não existe
   no contrato; registre a dependência do backend.
3. Implemente a tela, o cliente, o mock e os testes, nesta mudança.
4. Confira os estados de carregamento, vazio, erro e sem permissão.
5. Teste em `npm run start:mock` ou com a API local, conforme a mudança.
6. Se mudar cor, fonte, espaçamento ou componente, atualize `../docs/design/DESIGN.md`.
7. Atualize os demais documentos afetados na mesma tarefa, conforme o `AGENTS.md` da raiz.
8. Valide conforme a seção 5 e informe o que não foi executado.

## 9. Skills e ferramentas aplicáveis

| Situação | Ferramenta |
| --- | --- |
| Ver telas sem backend | `npm run start:mock` |
| Ver telas com a API local | `npm start`, com `seed_dev` no backend |
| Tela nova ou mudança visual | Skills de design e UI, subordinadas ao `DESIGN.md` |
| Auditar acessibilidade e UX | Skill de diretrizes web e axe nos E2E |
| Conferir no navegador | Playwright ou navegador do agente, em 360px e desktop |
| Mudança em sessão, tokens ou guards | Revisão de segurança, com `../SECURITY.md` |
| Revisar diff ou PR | Revisão de código, seguindo as regras abaixo e as da raiz |

## Code Review Rules

### Sessão e permissões

- Envie o Bearer apenas à origem e ao caminho da API configurada, preservando as
  exceções dos endpoints públicos de autenticação. Após logout ou troca de conta,
  respostas e refreshes pendentes não podem restaurar a sessão anterior. Caminho
  seguro: manter a verificação de versão da sessão e testar respostas concorrentes.
- A restauração/renovação da sessão deve consultar a identidade atual em `/auth/me/`
  antes de autorizar acesso. Não confie apenas nos perfis de um JWT antigo. Na evolução aprovada, substitua perfis por capacidades e alcances atuais e preserve
  a distinção entre IDs de Pessoa e Usuario do contrato.
  Guards e menus controlam a interface; a autorização definitiva pertence à API.

### API e comportamento das telas

- Preserve mocks de autenticação na configuração explícita de mock, fora do build
  de produção. Falhas da API não podem ativar fallback para mock, simular sucesso de
  gravação ou apresentar dados antigos como resposta atual. Caminho seguro: mostrar
  o erro/indisponibilidade e permitir nova tentativa sem contornar permissões.
- Ao alterar formulários de membros, mantenha os campos obrigatórios de responsável
  para menores e o telefone próprio para adultos. Não registre aceite de LGPD pelo
  operador administrativo; o aceite é feito pelo membro/responsável no link de LGPD.
  Preserve a distinção entre aprovação do cadastro e o campo `ativo`.
Na nova navegação, Usuários e grupos fica entre Missas e Configurações, que permanece por último. Editor, prévia de aplicação e dependências seguem o design e o contrato; não simular herança de modelos.
