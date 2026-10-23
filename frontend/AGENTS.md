# Frontend

Angular 22 standalone e zoneless, TypeScript, Angular Material e Tailwind CSS.
Use a versão de Node indicada em `.nvmrc` e instale com `npm ci`.
Os comandos abaixo partem de `frontend/`.

## Validação

```bash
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
real. Consulte `../docs/contracts/frontend-auth.md` e
`../.github/workflows/frontend-ci.yml`. Alterações visuais seguem
`../docs/design/DESIGN.md` e o protótipo; confira celular (360–480px) e desktop.

## Code Review Rules

### Sessão e permissões

- Envie o Bearer apenas à origem e ao caminho da API configurada, preservando as
  exceções dos endpoints públicos de autenticação. Após logout ou troca de conta,
  respostas e refreshes pendentes não podem restaurar a sessão anterior. Caminho
  seguro: manter a verificação de versão da sessão e testar respostas concorrentes.
- A restauração/renovação da sessão deve consultar a identidade atual em `/auth/me/`
  antes de autorizar acesso. Não confie apenas nos perfis de um JWT antigo. Preserve
  a combinação de perfis e a distinção entre IDs de Pessoa e Usuario do contrato.
  Guards e menus controlam a interface; a autorização definitiva pertence à API.

### API e comportamento das telas

- Preserve mocks de autenticação na configuração explícita de mock, fora do build
  de produção. Falhas da API não podem ativar fallback para mock, simular sucesso de
  gravação ou apresentar dados antigos como resposta atual. Caminho seguro: mostrar
  o erro/indisponibilidade e permitir nova tentativa sem contornar permissões.
- Ao alterar formulários de membros, mantenha os campos obrigatórios de responsável
  para menores e o telefone próprio para adultos. Não registre aceite de LGPD pelo
  operador administrativo; o contrato prevê aceite posterior pelo membro/responsável.
  Preserve a distinção entre aprovação do cadastro e o campo `ativo`.
