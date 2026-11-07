# Sprint 1 — Fundação, Autenticação, Usuários & Membros (LGPD) e Perfis RBAC

> **Transição de acesso aprovada em 05/11/2026.** Menções abaixo a perfis fixos, promoção/rebaixamento, pastoral única ou aprovação pelo Pároco registram o sistema/planejamento anterior; não são requisitos do novo modelo. A referência atual é [usuários, permissões e modelos de grupo](../REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo). Implementação local concluída em 06/11/2026; comandos/resultados históricos abaixo não substituem as validações desta entrega.

> **Documento histórico.** Registra o planejamento original e não acompanha todas as decisões atuais (ex.: coleta com prazo livre em vez de 5 dias, sem relatórios de assiduidade, missa de última hora e perfis de acesso em pop-up, funções na escala, calendário litúrgico importado, hospedagem no Azure e Cloudflare). O comportamento vigente está no código, no [diagrama de classes](../diagramas/administrativo.plantuml), nos [contratos](../contracts/) e nas notas `backend/NOTAS-DESENVOLVIMENTO.md` e `frontend/NOTAS-DESENVOLVIMENTO.md`.

**Período:** 28/09/2026 a 04/10/2026
**Objetivo da Sprint:** Estabelecer a infraestrutura monorepo (Django + Angular), segurança e controle de acesso baseado em papéis (Pároco, Coordenador, Admin), além do fluxo completo de cadastro, consentimento LGPD e aprovação pastoral de membros voluntários.
**Requisitos Cobertos:** RF 1 (UC 1.1 a UC 1.6), RF 2 (UC 2.1 a UC 2.2), RNF 1.3, RNF 3.2.

---

## Índice de Issues da Sprint 1

| ID da Issue | Frente | Título | Estimativa | Casos de Uso |
| :--- | :---: | :--- | :---: | :--- |
| **#S1-BE-01** | Backend | Setup da Arquitetura Django REST, PostgreSQL, Docker e drf-spectacular | 8h | Infraestrutura |
| **#S1-FE-01** | Frontend | Setup da Arquitetura Angular 17+, TailwindCSS, Estrutura de Pastas e Layout Base | 8h | Infraestrutura |
| **#S1-BE-02** | Backend | Autenticação JWT, Custom User Model e Gestão de Perfis RBAC | 12h | RF 2 (UC 2.1, 2.2) |
| **#S1-FE-02** | Frontend | Módulo de Autenticação: Login, Recuperação de Senha, Auth Guard e Interceptor JWT | 10h | RF 2 (UC 2.1, 2.2) |
| **#S1-BE-03** | Backend | CRUD de Membros, Responsáveis Legais, Termo LGPD e Fluxo de Homologação Pastoral | 16h | RF 1 (UC 1.1, 1.2, 1.3, 1.5) |
| **#S1-FE-03** | Frontend | Telas de Cadastro e Edição de Membro (Menores com Responsável/LGPD) e Fila de Homologação | 14h | RF 1 (UC 1.1, 1.2, 1.3, 1.5) |
| **#S1-BE-04** | Backend | Listagem de Membros por Pastoral, Filtros de Status e Disparo de Aviso Individual | 10h | RF 1 (UC 1.4, 1.6) |
| **#S1-FE-04** | Frontend | Painel Administrativo de Membros por Pastoral com Filtros, Ações Rápidas e Modal de Aviso | 12h | RF 1 (UC 1.4, 1.6), RNF 3.2 |

---

## Detalhamento das Issues

### Issue #S1-BE-01: [Backend] Setup da Arquitetura Django REST, PostgreSQL, Docker e drf-spectacular
- **Responsável:** Equipe Backend
- **Contexto:** Inicializar a base do projeto backend em `/backend` garantindo ambiente padronizado, conexões com banco relacional e documentação OpenAPI viva.
- **Checklist de Tarefas:**
  - [ ] Criar estrutura em `/backend` com `manage.py`, pacote `config` e app `administrativo`.
  - [ ] Configurar `requirements.txt` (Django, djangorestframework, djangorestframework-simplejwt, django-cors-headers, drf-spectacular, psycopg2-binary, python-dotenv).
  - [ ] Configurar `settings.py` com leitura de variáveis de ambiente (`.env.example`).
  - [ ] Configurar `CORS_ALLOWED_ORIGINS` para permitir requisições do frontend Angular (`http://localhost:4200`).
  - [ ] Configurar `drf-spectacular` com rotas Swagger UI (`/api/docs/`) e OpenAPI Schema (`/api/schema/`).
  - [ ] Configurar `docker-compose.yml` para banco de dados PostgreSQL 16 local.
- **Critérios de Aceite:**
  - Servidor Django inicia sem erros em `http://localhost:8000`.
  - Acesso à rota `/api/docs/` exibe a interface gráfica do Swagger.
  - Conexão com o banco PostgreSQL testada via `python manage.py migrate`.

---

### Issue #S1-FE-01: [Frontend] Setup da Arquitetura Angular 17+, TailwindCSS, Estrutura de Pastas e Layout Base
- **Responsável:** Equipe Frontend
- **Contexto:** Inicializar o projeto frontend em `/frontend` utilizando Angular 17+ com standalone components, TailwindCSS configurado para Mobile-First e layout administrativo base.
- **Checklist de Tarefas:**
  - [ ] Inicializar projeto Angular em `/frontend` (`ng new frontend --routing --style=css`).
  - [ ] Instalar e configurar TailwindCSS, PostCSS e `@tailwindcss/forms`.
  - [ ] Configurar padrão de estrutura de pastas: `core/` (guards, interceptors, services base), `shared/` (componentes UI, pipes), `features/` (módulos funcionais).
  - [ ] Criar layout administrativo responsivo: Navbar superior, Sidebar retrátil para desktop, Menu inferior para telas mobile e Breadcrumb.
  - [ ] Configurar proxy ou `environment.ts` apontando para a API backend (`http://localhost:8000/api`).
- **Critérios de Aceite:**
  - Aplicação roda em `http://localhost:4200` com Tailwind ativo e responsivo.
  - Layout apresenta comportamento limpo em telas de celular (360px a 480px) e monitores desktop.

---

### Issue #S1-BE-02: [Backend] Autenticação JWT, Custom User Model e Gestão de Perfis RBAC
- **Responsável:** Equipe Backend
- **Casos de Uso:** U.C 2.1 (Promover Perfil), U.C 2.2 (Rebaixar Perfil), RF 2
- **Modelo de dados:** `docs/diagramas/administrativo.plantuml` (fonte de verdade).
- **Contexto:** Implementar o login por e-mail e os perfis do diagrama de classes: `ADMINISTRADOR`, `PAROCO`, `COORDENADOR` (`perfis: Set<Perfil>`, um usuário pode ter mais de um). O login (`Usuario`) pertence a uma `Pessoa` (`Pessoa 1 -- 0..1 Usuario`). Membro não tem login: o Pároco promove uma pessoa a Coordenador (o sistema cria o login dela) e rebaixa um Coordenador (o sistema retira o perfil e apaga o login se ele ficar sem nenhum perfil).
- **Contrato de API:**
  - `POST /api/auth/login/`
    - Request: `{"email": "coord@paroquia.org", "password": "senha"}`
    - Response (200): `{"access": "<jwt_access>", "refresh": "<jwt_refresh>", "user": {"id": 1, "nome_completo": "João Coordenador", "email": "coord@paroquia.org", "perfis": ["COORDENADOR"], "pastoral_id": 1, "pastoral_nome": "Coroinhas"}}`
  - `GET /api/auth/me/` (qualquer usuário autenticado)
    - Response (200): `{"id": 1, "nome_completo": "João Coordenador", "email": "coord@paroquia.org", "perfis": ["COORDENADOR"], "pastoral_id": 1, "pastoral_nome": "Coroinhas"}` (perfis atuais do banco, não as claims do token)
  - `POST /api/auth/refresh/`
    - Request: `{"refresh": "<jwt_refresh>"}` $\rightarrow$ Response (200): `{"access": "<new_jwt_access>"}`
  - `POST /api/auth/recuperar-senha/`
    - Request: `{"email": "coord@paroquia.org"}` $\rightarrow$ Response (200): `{"detail": "Instruções enviadas por e-mail se cadastrado."}`
    - O e-mail traz o link `<FRONTEND_URL>/definir-senha?uid=<uid>&token=<token>`.
  - `POST /api/auth/definir-senha/`
    - Request: `{"uid": "<uid>", "token": "<token>", "password": "nova-senha"}` $\rightarrow$ Response (200): `{"detail": "Senha definida com sucesso."}`
    - Link inválido, expirado ou já usado: 400. Serve para a recuperação de senha e para o novo Coordenador criar a primeira senha.
  - `GET /api/pessoas/` (Exclusivo Pároco/Admin; tela de Perfis de acesso)
    - Response (200): `[{"id": 5, "nome_completo": "Maria Silva", "ativo": true, "usuario": null}, ...]` (`usuario` no formato do `/auth/me/` ou `null`)
    - Lista os Membros e quem tem login. O Responsável legal sem login não aparece: ele vem no detalhe do membro (`GET /api/membros/{id}/`).
  - `PATCH /api/pessoas/{id}/alterar-perfil/` (Exclusivo Pároco/Admin; `{id}` é o id da Pessoa)
    - Promover: `{"acao": "PROMOVER", "pastoral_id": 1, "email": "maria@paroquia.org"}` (`email` só é exigido quando a pessoa ainda não tem login; nesse caso o sistema cria o login sem senha e envia o link para a pessoa criar a senha).
    - Rebaixar: `{"acao": "REBAIXAR"}` (retira `COORDENADOR` e a pastoral; se não sobrar perfil, o login é apagado).
    - Response (200): `{"id": 5, "nome_completo": "Maria Silva", "perfis": ["COORDENADOR"], "pastoral_id": 1}`
- **Checklist de Tarefas:**
  - [ ] Implementar `DefaultEntity` (abstrata) com `data_cadastro`, `data_atualizacao` e `version` (bloqueio de edição simultânea: gravação com versão desatualizada é recusada com 409).
  - [ ] Implementar `Pessoa` (`nome_completo`, `telefone`, `data_nascimento` obrigatória, `ativo`) e `Pastoral` (`nome`).
  - [ ] Implementar modelo `Usuario(AbstractBaseUser, PermissionsMixin)` com `pessoa`, `email`, senha, `perfis` (lista com ADMINISTRADOR, PAROCO, COORDENADOR) e `pastoral` que coordena (opcional). O login só fica ativo enquanto `Pessoa.ativo`.
  - [ ] Implementar permissões personalizadas DRF: `IsPadreOrAdmin`, `IsCoordenadorOfPastoral`.
  - [ ] Criar endpoint de alteração de perfil com bloqueio para que ninguém altere o próprio perfil e para que o coordenador não altere o perfil de outrem.
  - [ ] Criar endpoint de definição de senha pelo link enviado por e-mail.
  - [ ] Incluir `pastoral_nome` em `/api/auth/me/` e no `user` do login.
  - [ ] Criar `GET /api/pessoas/` para a tela de Perfis de acesso.
  - [ ] Recusar a promoção de quem tem perfil `ADMINISTRADOR` (o Admin não participa das pastorais).
  - [ ] Testes unitários de geração e renovação de tokens JWT e verificação de privilégios.
- **Regras:**
  - Uma pessoa coordena no máximo uma pastoral; uma pastoral pode ter mais de um coordenador (ex.: um casal).
  - Menor de idade pode ser promovido a Coordenador.
  - Não é guardado histórico das alterações de perfil.
  - O Admin não participa das pastorais: não pode ser promovido a Coordenador.
- **Critérios de Aceite:**
  - Login inválido retorna 401 com mensagem descritiva.
  - Tentativa de Coordenador promover outro usuário retorna 403 Forbidden.
  - Apenas o Pároco ou Admin consegue promover/rebaixar coordenadores.
  - Coordenador rebaixado (sem outro perfil) não consegue mais fazer login.
  - Promover um Administrador a Coordenador retorna 400.
  - `GET /api/pessoas/` responde para Pároco e Admin; Coordenador recebe 403.

---

### Issue #S1-FE-02: [Frontend] Módulo de Autenticação: Login, Recuperação de Senha, Auth Guard e Interceptor JWT
- **Responsável:** Equipe Frontend
- **Casos de Uso:** RF 2 (U.C 2.1, 2.2)
- **Contexto:** Telas de autenticação, armazenamento seguro de token JWT no navegador, interceptor HTTP para anexar cabeçalho `Authorization: Bearer <token>` e proteção de rotas por perfil.
- **Contrato Consumido (DTO TypeScript):**
  ```typescript
  export interface AuthResponse {
    access: string;
    refresh: string;
    user: {
      id: number;
      nome_completo: string;
      email: string;
      perfis: Array<'ADMINISTRADOR' | 'PAROCO' | 'COORDENADOR'>;
      pastoral_id?: number | null;
    };
  }
  ```
- **Checklist de Tarefas:**
  - [ ] Criar `AuthService` com métodos `login()`, `refreshToken()`, `logout()`, `currentUser$`.
  - [ ] Criar mock inicial no `AuthService` para login imediato antes da API estar disponível.
  - [ ] Criar `jwtInterceptor` para anexar o token `Bearer` e tratar erros 401 com auto-refresh ou logout.
  - [ ] Criar `authGuard` e `roleGuard` para restringir rotas do Pároco versus Coordenador.
  - [ ] Desenvolver tela de Login responsiva e tela simples de "Esqueci minha senha".
  - [ ] Criar tela `/definir-senha` (lê `uid` e `token` da URL e chama `POST /api/auth/definir-senha/`), usada pelo link de recuperação e pelo novo Coordenador.
  - [ ] Modal/Ação na gestão de usuários para o Pároco ou o Admin alterar o perfil de um usuário (Promover/Rebaixar).
- **Critérios de Aceite:**
  - Usuário não autenticado é redirecionado para `/login`.
  - Coordenador não visualiza ações exclusivas do Pároco e do Admin (ex: promover perfil).
  - Estado de login persiste no reload da página (localStorage).

---

### API de Pastorais

Todos os endpoints abaixo exigem JWT e estão disponíveis para Administrador, Pároco e Coordenador:

- `GET /api/pastorais/` — lista `{id, nome}` de cada pastoral.
- `POST /api/pastorais/` — cria com `{"nome": "Leitores"}`; o nome deve ser único.
- `GET /api/pastorais/{id}/` — consulta uma pastoral.
- `PUT /api/pastorais/{id}/` e `PATCH /api/pastorais/{id}/` — atualiza o nome.
- `DELETE /api/pastorais/{id}/` — exclui se não houver membros ou coordenadores vinculados; caso contrário retorna `409`.

### Issue #S1-BE-03: [Backend] CRUD de Membros, Responsáveis Legais, Termo LGPD e Fluxo de Homologação Pastoral
- **Responsável:** Equipe Backend
- **Casos de Uso:** U.C 1.1 (Cadastrar), U.C 1.2 (Aprovar), U.C 1.3 (Editar), U.C 1.5 (Desativar)
- **Contexto:** Gestão de voluntários das pastorais (Coroinhas e Acólitos). Regra de negócio essencial: membros maiores de 18 anos exigem o próprio telefone; menores exigem um responsável legal (nome, telefone e data de nascimento), e o telefone do membro passa a ser opcional. O cadastro não trata de LGPD: `data_consentimento_lgpd` nasce vazia e é preenchida quando o próprio membro (ou o responsável) aceita o termo no Magic Link (#S4-BE-04). Novos membros iniciam com `status_aprovacao` `PENDENTE` e só podem ser escalados após homologação pelo Pároco. Estar ativo ou desativado é o campo `ativo` de `Pessoa`, separado da aprovação.
- **Contrato de API:**
  - `POST /api/membros/` (Coordenador da pastoral ou Admin)
    - Request:
      ```json
      {
        "nome": "Pedro Henrique",
        "data_nascimento": "2012-05-15",
        "telefone": "+5563999990001",
        "pastoral_id": 1,
        "responsavel": {
          "nome": "Ana Souza",
          "telefone": "+5563999990002",
          "data_nascimento": "1985-03-10"
        }
      }
      ```
    - Response (201): `{"id": 10, "nome": "Pedro Henrique", "status_aprovacao": "PENDENTE", "ativo": true, "data_consentimento_lgpd": null, "pastoral": {"id": 1, "nome": "Coroinhas"}}`
  - `GET /api/membros/{id}/`
  - `PUT /api/membros/{id}/`
  - `PATCH /api/membros/{id}/homologar/` (Pároco ou Admin)
    - Request: `{"acao": "APROVAR"} | {"acao": "RECUSAR"}`
    - Response (200): `{"id": 10, "status_aprovacao": "APROVADO"}`
  - `PATCH /api/membros/{id}/desativar/` (Pároco ou Admin; só membro aprovado e ativo)
    - Request: sem corpo
    - Response (200): `{"id": 10, "ativo": false}`
- **Checklist de Tarefas:**
  - [ ] Implementar modelos `Pessoa`, `Membro` e `Responsavel` (os dois herdam de `Pessoa`), conforme o diagrama de classes.
  - [ ] Regra de validação no Serializer: maior de 18 anos exige o telefone do membro; menor exige os dados do responsável (com telefone), e o telefone do membro é opcional.
  - [ ] Implementar `status_aprovacao` de Membro: `PENDENTE`, `APROVADO`, `RECUSADO`.
  - [ ] Endpoint de homologação pastoral protegido por `IsPadreOrAdmin`.
  - [ ] Endpoint de desativação lógica (`ativo = false`).
  - [ ] Testes automatizados validando cadastro de menor sem responsável (deve falhar 400) e aprovação por coordenador (deve falhar 403).
- **Critérios de Aceite:**
  - Membro recém-cadastrado entra com `status_aprovacao` `PENDENTE`.
  - Tentativa de aprovação por coordenador retorna 403.
  - Desativação mantém histórico e não exclui fisicamente o registro.

---

### Issue #S1-FE-03: [Frontend] Telas de Cadastro e Edição de Membro (Menores com Responsável/LGPD) e Fila de Homologação
- **Responsável:** Equipe Frontend
- **Casos de Uso:** U.C 1.1, U.C 1.2, U.C 1.3, U.C 1.5
- **Contexto:** Formulário reativo e dinâmico de cadastro de membro. Ao informar uma data de nascimento que caracterize menor de idade, exibe condicionalmente a seção do Responsável Legal e torna o telefone do membro opcional (para adulto, o telefone do membro é obrigatório). O formulário não tem nada de LGPD: o próprio membro (ou o responsável) aceita o termo no Magic Link (#S4-FE-04). Tela dedicada ao Pároco para visualização e aprovação de membros pendentes.
- **Contrato Consumido (DTO TypeScript):**
  ```typescript
  export interface MembroDTO {
    id?: number;
    nome: string;
    data_nascimento: string;
    telefone?: string;                       // obrigatório para adulto; opcional para menor
    pastoral_id: number;
    responsavel?: {
      nome: string;
      telefone: string;
      data_nascimento: string;
    };
    data_consentimento_lgpd?: string | null;  // só na resposta; vazio até o aceite no Magic Link
    status_aprovacao?: 'PENDENTE' | 'APROVADO' | 'RECUSADO';
    ativo?: boolean;
  }
  ```
- **Checklist de Tarefas:**
  - [ ] Criar `MembroService` com métodos CRUD e homologação (com mock para desenvolvimento imediato).
  - [ ] Construir formulário reativo com cálculo automático de maioridade pela data de nascimento.
  - [ ] Implementar validação e máscara para telefones (WhatsApp com DDD).
  - [ ] Construir aba/card de "Pendentes de Homologação" para o Pároco com botões rápidos de "Aprovar" e "Recusar".
  - [ ] Modal de confirmação para ação de desativação do membro.
- **Critérios de Aceite:**
  - Se a idade for menor que 18 anos, os campos do responsável tornam-se visíveis e obrigatórios.
  - Telefone do membro obrigatório para adulto e opcional para menor (aí o do responsável é obrigatório).
  - O Pároco consegue aprovar ou recusar um membro pendente em um clique.

---

### Issue #S1-BE-04: [Backend] Listagem de Membros por Pastoral, Filtros de Status e Disparo de Aviso Individual
- **Responsável:** Equipe Backend
- **Casos de Uso:** U.C 1.4 (Visualizar Usuários), U.C 1.6 (Enviar Aviso a Membro), RNF 1.3
- **Contexto:** Fornecer rota de listagem de voluntários com separação por pastoral (Coroinhas / Acólitos) e visibilidade restrita (o coordenador só enxerga membros da sua pastoral; o pároco enxerga todas). Fornecer endpoint para envio de aviso individual via WhatsApp ao membro/responsável.
- **Contrato de API:**
  - `GET /api/membros/?pastoral_id=1&status_aprovacao=APROVADO&ativo=true&search=Maria`
    - Response (200):
      ```json
      {
        "count": 1,
        "results": [
          {
            "id": 1,
            "nome": "Maria Eduarda",
            "idade": 14,
            "telefone": "+5563999990001",
            "pastoral": "Coroinhas",
            "status_aprovacao": "APROVADO",
            "ativo": true,
            "responsavel": {
              "nome": "Carla Eduarda",
              "telefone": "+5563999990002"
            }
          }
        ]
      }
      ```
  - `POST /api/membros/{id}/enviar-aviso/`
    - Request: `{"mensagem": "Lembrete: reunião de formação amanhã às 19h no salão paroquial."}`
    - Response (200): `{"status": "ENVIADO", "destinatario": "+5563999990002", "enviado_para_responsavel": true}`
- **Checklist de Tarefas:**
  - [ ] Implementar `MembroViewSet` com filtros (`django-filter` ou parâmetros manuais): `pastoral_id`, `status_aprovacao`, `ativo`, `search` (nome).
  - [ ] Adicionar cálculo dinâmico da idade na serialização.
  - [ ] Implementar isolamento no queryset: se usuário for `COORDENADOR`, filtrar obrigatoriamente por `request.user.pastoral_id`.
  - [ ] Implementar action `enviar-aviso`: se o membro for menor, direcionar mensagem ao telefone do responsável legal. Registrar em log/console (ou enfileirar para serviço WhatsApp).
- **Critérios de Aceite:**
  - Coordenador dos Coroinhas não consegue listar nem visualizar detalhes de membros dos Acólitos.
  - Envio de aviso para menor direciona o texto para o telefone do responsável.

---

### Issue #S1-FE-04: [Frontend] Painel Administrativo de Membros por Pastoral com Filtros, Ações Rápidas e Modal de Aviso
- **Responsável:** Equipe Frontend
- **Casos de Uso:** U.C 1.4, U.C 1.6, RNF 3.2
- **Contexto:** Tabela moderna e ergonômica exibindo membros separados por abas (Coroinhas / Acólitos) com badges de status, telefone com link direto para WhatsApp Web e botões de ação rápida (Visualizar, Editar, Desativar, Enviar Aviso). O botão Desativar aparece só para Pároco e Admin.
- **Checklist de Tarefas:**
  - [ ] Criar componente de abas para alternar entre "Coroinhas" e "Acólitos" (Pároco vê ambas; Coordenador vê apenas a sua pastoral pré-selecionada).
  - [ ] Implementar barra de busca rápida (por nome) e filtros por aprovação (Pendentes, Aprovados, Recusados) e por situação (Ativos, Inativos).
  - [ ] Criar tabela com colunas: Nome, Idade, Contato (Membro/Responsável), Status e Ações.
  - [ ] Implementar Modal de Envio de Aviso com textarea, contador de caracteres e botão de envio com feedback de carregamento.
  - [ ] Implementar visualização responsiva em cards para telas móveis (Smartphones).
- **Critérios de Aceite:**
  - Layout adapta-se perfeitamente de tabela desktop para cards empilhados em mobile.
  - Disparo de aviso exibe toast de sucesso e fecha o modal.
  - Ações de edição e desativação abrem seus respectivos formulários/confirmações.
