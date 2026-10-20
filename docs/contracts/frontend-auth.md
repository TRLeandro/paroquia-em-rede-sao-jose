# S1-FE-02 — contratos de autenticação e perfis

## Existentes nas especificações/testes do backend

- POST `/api/auth/login/`: `{email,password}` → `{access,refresh,user:{id,nome,email,perfil,pastoral_id}}`.
- POST `/api/auth/refresh/`: `{refresh}` → `{access}`.
- POST `/api/auth/recuperar-senha/`: `{email}` → `{detail}`; resposta genérica independente da existência da conta.
- PATCH `/api/usuarios/{usuario_id}/alterar-perfil/`: `{perfil,pastoral_id}` → `{id,nome,perfil,pastoral_id}`.

## Extensões propostas, ainda dependentes do backend

- GET `/api/auth/me/`: usuário atual com o mesmo formato de `user` do login. Chamado na restauração e após refresh; Bearer obrigatório.
- GET `/api/usuarios/`: array de `{id,membro_id,nome,email,perfil,pastoral_id,status,data_nascimento,possui_pendencias}`. `id` identifica a conta, nunca o membro; provisionar/vincular contas é responsabilidade do servidor.
- GET `/api/pastorais/`: array de `{id,nome}`.
- PATCH de perfil aceita `COORDENADOR` ou `MEMBRO`, `pastoral_id`, e opcionais `motivo`, `substituir_coordenador`, `confirmar_sem_coordenador`. A resposta continua com os campos originais; o frontend recarrega a lista após sucesso.
- `MEMBRO` é perfil de domínio, sem acesso administrativo. Pároco e Admin podem gerenciar perfis; Coordenador não pode.
- Substituição deve ser transacional. Servidor valida maioridade (18 anos completos), status ativo e pastoral; aplica auditoria, revogação efetiva e notificação WhatsApp.
- Falha de validação: 400 `{detail}`; não autenticado: 401; proibido: 403; inexistente: 404. Sem fallback para mock em caso de erro HTTP.

## Limites

Frontend validável com mock e HTTP simulado. A API ainda não está implementada neste repositório. Não há homologação com servidor real, reset de senha, revogação remota no logout ou envio real de notificações nesta entrega.

Tokens no localStorage atendem ao aceite, mas ficam expostos a JavaScript/XSS. Guards e menus não substituem autorização no servidor. O mock usa apenas identidades e tokens fictícios e deve ser excluído do build de produção.

## Execução por fases

| Fase | Evidência obtida antes de avançar |
|---|---|
| Base anterior | 30 testes Vitest e build aprovados |
| 1 — Preparação | 31 testes, build e smoke Chromium aprovados |
| 2 — Sessão e adaptadores | 55 testes e build aprovados |
| 3 — Interceptor | 75 testes e build aprovados |
| 4 — Telas públicas | 81 testes, build e 10 cenários Chromium aprovados; revisão visual desktop/mobile |
| 5 — Rotas e navegação | 101 testes, build e 13 cenários Chromium aprovados |
| 6 — Perfis | 131 testes, build e 16 cenários Chromium aprovados; revisão visual mobile |
| 7 — Regressão e CI | 132 testes, build e 24 cenários Chromium aprovados: 17 mock + 7 HTTP em produção; bundle sem dados mock |

Na fase 7, a regressão também utiliza o build de produção com transporte HTTP
interceptado. Os comandos reproduzíveis estão no README do frontend. O download
padrão do Chromium pelo CDN não respondeu neste ambiente; a execução local usou
um Chromium temporário distribuído via npm, sem adicioná-lo ao projeto. Na CI,
o instalador oficial do Playwright permanece como padrão.
