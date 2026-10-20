# S1-FE-02 — contrato de autenticação e gestão de perfis

Os contratos existentes seguem `backend/administrativo/serializers.py`, `models.py`
e `urls.py`. Os adaptadores HTTP, mocks e testes do frontend usam esses campos
e valores. As extensões de sessão e listagem abaixo ficam para implementação
futura do backend; esta entrega altera apenas o frontend e sua documentação.

## Identidade e permissões

`AuthUser` é `{id,nome_completo,email,perfis,pastoral_id}`. `id` identifica
**Usuario**; `perfis` é um array não vazio de `PAROCO`, `ADMINISTRADOR` e/ou
`COORDENADOR`. A permissão é concedida se qualquer perfil do usuário permitir
a ação. `pastoral_id` identifica a pastoral coordenada ou é `null`.

Pessoa e conta são entidades distintas. Pessoas sem conta têm `usuario: null`;
não existe perfil de login `MEMBRO`. Identificadores de Pessoa e Usuario não
são intercambiáveis.

## Endpoints existentes no backend

| Método e rota                                    | Entrada                                                       | Resposta de sucesso                                         |
| ------------------------------------------------ | ------------------------------------------------------------- | ----------------------------------------------------------- |
| POST `/api/auth/login/`                          | `{email,password}`                                            | `{access,refresh,user:AuthUser}`                            |
| POST `/api/auth/refresh/`                        | `{refresh}`                                                   | `{access}` (o frontend também aceita `refresh` rotacionado) |
| POST `/api/auth/recuperar-senha/`                | `{email}`                                                     | `{detail}`, genérico para conta conhecida ou desconhecida   |
| PATCH `/api/pessoas/{pessoa_id}/alterar-perfil/` | `{acao:"PROMOVER",pastoral_id,email?}` ou `{acao:"REBAIXAR"}` | `{id,nome_completo,perfis,pastoral_id}`; `id` é o da Pessoa |

## Endpoints pendentes no backend

O frontend está preparado para consumir as extensões abaixo. Elas ainda não
existem no backend desta branch e são simuladas pelos mocks e testes HTTP.

| Método e rota         | Autorização esperada                 | Resposta esperada                                                                                 |
| --------------------- | ------------------------------------ | ------------------------------------------------------------------------------------------------- |
| GET `/api/auth/me/`   | Bearer access de usuário autenticado | `AuthUser`, com os perfis atuais do banco                                                         |
| GET `/api/pessoas/`   | Bearer access de Pároco/Admin        | Array de `{id,nome_completo,ativo,usuario}`; `usuario` é `AuthUser` ou `null`; `id` é o da Pessoa |
| GET `/api/pastorais/` | Bearer access de Pároco/Admin        | Array de `{id,nome}`                                                                              |

As listagens são arrays sem paginação neste contrato proposto. Uma futura
paginação precisa alterar coordenadamente servidor, adaptador e testes.

A restauração e o refresh dependem de `/auth/me/` antes de autorizar a sessão.
Até esse endpoint ser implementado, esses fluxos não funcionarão contra a API
real. A tela de gestão de perfis também depende das duas listagens pendentes.
Falhas HTTP continuam sendo exibidas como erros, sem fallback para mock.

## Promoção e rebaixamento

- Pároco e Admin gerenciam outras pessoas; ninguém altera o próprio perfil.
- Pessoa ativa pode ser promovida, inclusive menor de idade e quem já possui
  outro perfil administrativo. Uma pessoa coordena no máximo uma pastoral;
  uma pastoral pode ter vários coordenadores. Promover não substitui ninguém.
- Pessoa sem conta precisa de e-mail válido e único. O servidor cria a conta
  sem senha utilizável e envia um link para a pessoa definir sua senha.
- Promoção de conta existente acrescenta `COORDENADOR` e preserva os outros perfis.
- Rebaixar retira apenas `COORDENADOR` e limpa `pastoral_id`. Se não restar perfil,
  o servidor apaga a conta de acesso e mantém o cadastro da Pessoa.
- Motivo, substituição automática, maioridade e confirmação de pendências não
  fazem parte desse endpoint e não são enviados pelo frontend.

## Erros e limites

400 indica validação (`detail` ou erros por campo, como `{email:["..."]}`),
401 indica sessão inválida, 403 falta de permissão e 404 recurso inexistente.
Falhas HTTP nunca ativam o mock. O interceptor só envia Bearer à API configurada,
compartilha refresh entre requisições concorrentes e repete cada requisição
protegida no máximo uma vez.

Tokens e identidade mínima ficam no localStorage, acessível por JavaScript/XSS.
Guards e menus não substituem autorização no servidor. Logout é local e
sincronizado entre abas; não implementa revogação remota do refresh. A tela de
redefinição de senha e notificações WhatsApp não fazem parte desta entrega.

O mock mantém dados apenas na execução e não envia e-mails. Contas criadas por
promoção permanecem sem login utilizável no mock, pois a definição de senha não
é simulada. O build de produção exclui providers e fixtures do mock.

## Verificação reproduzível

No frontend: `npm test -- --watch=false`, `npm run build` e
`npm run test:e2e` (Chromium instalado).

Os testes HTTP interceptam as chamadas e verificam o contrato esperado;
não comprovam integração completa com a API real. A homologação de restauração,
refresh e gestão de perfis deve ocorrer após a implementação dos endpoints
pendentes no backend, incluindo testes de autenticação, permissões e identidades
Pessoa/Usuario distintas.
