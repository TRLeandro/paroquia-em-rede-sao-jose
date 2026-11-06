# Contrato de autenticação e gestão de perfis

Os contratos existentes seguem `backend/administrativo/serializers.py`, `models.py`
e `urls.py`. Os adaptadores HTTP, mocks e testes do frontend usam esses campos
e valores. A identidade atual em `/auth/me/` é necessária para restauração
e refresh da sessão. A listagem de pessoas e o nome da pastoral foram
entregues na S1-BE-02; os limites restantes estão descritos ao final.

## Identidade e permissões

`AuthUser` é `{id,nome_completo,email,perfis,pastoral_id,pastoral_nome}`. `id` identifica
**Usuario**; `perfis` é um array não vazio de `PAROCO`, `ADMINISTRADOR` e/ou
`COORDENADOR`. A permissão é concedida se qualquer perfil do usuário permitir
a ação. `pastoral_id` identifica a pastoral coordenada ou é `null`.
`pastoral_nome` é o nome dessa pastoral ou `null`. O frontend preserva o nome
do login e atualiza pelo `/auth/me/` na restauração e no refresh. Para compatibilidade
com sessões e versões antigas da API, aceita a ausência do campo; o seletor
mostra “Pastoral não informada” quando há vínculo sem nome.

Pessoa e conta são entidades distintas. Pessoas sem conta têm `usuario: null`;
não existe perfil de login `MEMBRO`. Identificadores de Pessoa e Usuario não
são intercambiáveis.

## Endpoints existentes no backend

| Método e rota                                    | Entrada                                                       | Resposta de sucesso                                                                   |
| ------------------------------------------------ | ------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| POST `/api/auth/login/`                          | `{email,password}`                                            | `{access,refresh,user:AuthUser}` ou, com segundo fator, `{mfa_required:true,desafio,email}` (e-mail mascarado) |
| POST `/api/auth/login/codigo/`                   | `{desafio,codigo}`                                            | `{access,refresh,user:AuthUser}`                                                      |
| POST `/api/auth/logout/`                         | `{refresh}`                                                   | Cancela o refresh no servidor (lista de bloqueio do JWT)                              |
| POST `/api/auth/aceitar-lgpd/`                   | Bearer access e `{aceito: true}`                               | `{aceito_em,termo_url}`: aceite do termo pelo Pároco ou Coordenador no primeiro acesso |
| GET `/api/auth/me/`                              | Bearer access de usuário autenticado                          | `AuthUser`, com os perfis atuais do banco                                             |
| POST `/api/auth/refresh/`                        | `{refresh}`                                                   | `{access}` (o frontend também aceita `refresh` rotacionado)                           |
| POST `/api/auth/recuperar-senha/`                | `{email}`                                                     | `{detail}`, genérico para conta conhecida ou desconhecida                             |
| POST `/api/auth/definir-senha/`                  | `{uid,token,password}`                                        | `{detail}`; link inválido ou senha recusada retorna 400                               |
| GET `/api/pastorais/`                            | Bearer access                                                 | Array de `{id,nome,data_cadastro,data_atualizacao,version,total_membros,total_funcoes}`; a maioria das telas usa `id` e `nome` |
| POST `/api/pastorais/` | `{nome}`; só Administrador | 201 com a pastoral; nome repetido (sem diferenciar maiúsculas) retorna 400 |
| PATCH `/api/pastorais/{id}/` | `{nome,version?}`; só Administrador | Pastoral atualizada; `version` desatualizada retorna 409 `conflito_versao` |
| DELETE `/api/pastorais/{id}/` | Só Administrador | 204; 409 `pastoral_vinculada` (membros, coordenador, vagas) ou `pastoral_com_historico` (funções usadas em escalas) |
| PATCH `/api/pessoas/{pessoa_id}/alterar-perfil/` | `{acao:"PROMOVER",pastoral_id,email?}` ou `{acao:"REBAIXAR"}` | `{id,nome_completo,perfis,pastoral_id}`; `id` é o da Pessoa                           |
| GET `/api/pessoas/` | Bearer access de Pároco ou Administrador | Array de `{id,nome_completo,ativo,usuario}`; `usuario` é `AuthUser` ou `null`; `id` é o da Pessoa |

Pároco e Coordenador recebem 403 ao gravar pastorais; o Coordenador consulta só a própria.
Em `/api/funcoes/`, `PATCH` também aceita `version` (409 em conflito) e não muda a pastoral da
função; `DELETE` de função já usada em escalas a arquiva (some das listas, o histórico fica) e
recadastrar o mesmo nome a reativa.

A listagem de pessoas é um array sem paginação. Uma futura paginação precisa
alterar coordenadamente servidor, adaptador e testes.

A restauração e o refresh dependem de `/auth/me/` antes de autorizar a sessão.
O endpoint exige access válido e consulta a conta atual; conta removida ou Pessoa
inativa retorna 401, mesmo que o token tenha sido emitido anteriormente.
A tela de gestão de perfis consome a listagem de pessoas. A listagem
existente de membros não a substitui: não informa a conta, os perfis ou o vínculo
de coordenação. Respostas 404/501 na carga exibem indisponibilidade, sem mostrar
listas vazias ou permitir ações com dados antigos. É possível tentar novamente.
Falhas HTTP não ativam fallback para mock.

## Segundo fator e sessão

Com `MFA_EMAIL=true` (padrão em produção), o login com e-mail e senha corretos não devolve
os tokens: envia um código de 6 dígitos ao e-mail da conta e devolve o `desafio`. O código
vale 10 minutos, aceita até 5 tentativas e fica só no cache, com hash. A tela de login
pede o código e conclui em `/auth/login/codigo/`.

O access dura 30 minutos e o refresh 12 horas, com rotação. Ao sair, o frontend chama
`/auth/logout/` para cancelar o refresh no servidor e limpa a sessão local (sincronizado
entre abas).

## Definição de senha

O link de recuperação ou de boas-vindas abre a rota pública
`/definir-senha?uid=...&token=...`. O formulário exige senha e confirmação iguais,
envia somente `uid`, `token` e `password` à API, sem Bearer, e exibe as validações
de senha ou de validade do link retornadas pelo servidor. Links incompletos não
permitem envio e oferecem nova recuperação. Após sucesso, a pessoa volta ao login;
o token do link e a senha não são persistidos no navegador.

## Promoção e rebaixamento

- O Pároco e o Administrador gerenciam perfis no pop-up "Perfis de acesso", aberto
  pelo botão ao lado de "Cadastrar membro" em Membros (`/perfis` redireciona para
  `/membros?perfis=1`). Ao clicar em Promover, primeiro escolhe-se a pastoral e depois
  vem a confirmação. A mesma regra vale para o mock e para o envio do modal.
  Coordenador não gerencia perfis. Ninguém altera o próprio perfil.
- Pessoa ativa pode ser promovida, inclusive menor de idade. O Pároco e o
  Administrador não são promovíveis (o servidor recusa com 400); o Administrador
  não participa das pastorais. Uma pessoa coordena no máximo uma pastoral;
  uma pastoral pode ter vários coordenadores. Promover não substitui ninguém.
- Pessoa sem conta precisa de e-mail válido e único. O servidor cria a conta
  sem senha utilizável e envia um link para a pessoa definir sua senha.
- Promoção de conta existente acrescenta `COORDENADOR` e preserva os outros perfis.
- Rebaixar retira apenas `COORDENADOR` e limpa `pastoral_id`. Se não restar perfil,
  o servidor apaga a conta de acesso e mantém o cadastro da Pessoa.
- Ao retirar o último Coordenador ativo de uma pastoral, a tela exige uma
  confirmação explícita adicional. Outros coordenadores inativos ou de outra
  pastoral não dispensam esse alerta. Cancelar não envia alteração. A confirmação
  usa a listagem carregada; o servidor precisa validar mudanças concorrentes.
- Motivo e confirmação não fazem parte do contrato atual do endpoint. A
  confirmação é local; o frontend envia somente `acao: "REBAIXAR"` e não coleta
  motivo que o servidor não possa registrar. Não há substituição automática nem
  exigência de maioridade.

## Erros e limites

400 indica validação (`detail` ou erros por campo, como `{email:["..."]}`),
401 indica sessão inválida, 403 falta de permissão e 404 recurso inexistente.
Falhas HTTP nunca ativam o mock. O interceptor só envia Bearer à API configurada,
compartilha refresh entre requisições concorrentes e repete cada requisição
protegida no máximo uma vez.

Tokens e identidade mínima ficam no localStorage, acessível por JavaScript/XSS.
O build de produção habilita `security.autoCsp` do Angular para gerar uma CSP
estrita baseada em hashes dos scripts, sem liberar `unsafe-eval`. Essa proteção
reduz a possibilidade de execução de scripts injetados e preserva a persistência
exigida pela issue; não torna os tokens inacessíveis ao JavaScript autorizado.
Ver [segurança do Angular](https://angular.dev/best-practices/security).
Guards e menus não substituem autorização no servidor.

## Fora do escopo atual

Desenvolvimento e produção usam HTTP; o mock é ativado somente pela configuração `mock`.
Não estão implementados:

- O motivo opcional do rebaixamento e a notificação assíncrona de promoção e
  rebaixamento via WhatsApp não estão implementados no contrato/fluxo servidor.
  O cliente não simula envio real nem persiste o motivo apenas no navegador.
- Suspender a geração de escala de pastoral sem Coordenador (RN-17), verificar
  responsabilidades pendentes e validar o último Coordenador de forma atômica
  dependem das regras no servidor. O alerta da tela não garante essas regras.

Nenhuma dessas pendências é resolvida substituindo erros reais por mocks ou
inferindo identidades de Pessoa/Usuario a partir da listagem de membros.

O mock mantém dados apenas na execução e não envia e-mails. Contas criadas por
promoção permanecem sem login utilizável no mock, pois a definição de senha não
é simulada. O build de produção exclui providers e fixtures do mock.

## Verificação reproduzível

No frontend: `npm test -- --watch=false`, `npm run build` e
`npm run test:e2e` (Chromium instalado).

Os testes HTTP interceptam as chamadas e verificam o contrato esperado;
não comprovam integração completa com a API real. Os testes de backend em
`tests.api.test_s1_be_02_auth_perfis` cobrem `/auth/me/` com JWT real, renovação,
perfis atualizados e rejeição de contas desativadas/removidas, além dos links de
senha. Os testes preservam a distinção entre identidades Pessoa/Usuario.
As regras de negócio adicionais listadas acima permanecem fora desse contrato.

## Pastorais pela API

A interface consulta o catálogo; não há tela de cadastro de pastorais.

| Método e rota | Quem | Entrada e resultado |
| --- | --- | --- |
| `GET /api/pastorais/` | Todos os perfis de login | Pároco/Admin consultam todas; Coordenador consulta só a própria |
| `POST /api/pastorais/` | Pároco/Admin | `{nome}`; retorna a pastoral criada com HTTP 201 |
| `GET /api/pastorais/{id}/` | Pároco/Admin ou Coordenador da própria | Retorna o detalhe |
| `PUT/PATCH /api/pastorais/{id}/` | Mesmo escopo do detalhe | Atualiza `{nome}` |
| `DELETE /api/pastorais/{id}/` | Mesmo escopo do detalhe | HTTP 204; com membros, coordenadores ou vagas protegidos, 409 `pastoral_vinculada` |

Os IDs de pastoral são independentes dos IDs de Pessoa e Usuario.
