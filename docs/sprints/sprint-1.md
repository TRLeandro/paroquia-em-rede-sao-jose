# Sprint 1 — Fundação, Autenticação, Usuários & Membros (LGPD) e Perfis RBAC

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
- **Contexto:** Implementar o modelo de usuário com autenticação por e-mail e papéis bem definidos: `ADMIN`, `PADRE` (Pároco), `COORDENADOR`. O Pároco tem permissão para promover/rebaixar usuários entre Coordenador e Membro comum.
- **Contrato de API:**
  - `POST /api/auth/login/`
    - Request: `{"email": "coord@paroquia.org", "password": "senha"}`
    - Response (200): `{"access": "<jwt_access>", "refresh": "<jwt_refresh>", "user": {"id": 1, "nome": "João Coordenador", "email": "coord@paroquia.org", "perfil": "COORDENADOR", "pastoral_id": 1}}`
  - `POST /api/auth/refresh/`
    - Request: `{"refresh": "<jwt_refresh>"}` $\rightarrow$ Response (200): `{"access": "<new_jwt_access>"}`
  - `POST /api/auth/recuperar-senha/`
    - Request: `{"email": "coord@paroquia.org"}` $\rightarrow$ Response (200): `{"detail": "Instruções enviadas por e-mail se cadastrado."}`
  - `PATCH /api/usuarios/{id}/alterar-perfil/` (Exclusivo Pároco/Admin)
    - Request: `{"perfil": "COORDENADOR", "pastoral_id": 1}`
    - Response (200): `{"id": 5, "nome": "Maria Silva", "perfil": "COORDENADOR", "pastoral_id": 1}`
- **Checklist de Tarefas:**
  - [ ] Implementar modelo `Usuario(AbstractBaseUser, PermissionsMixin)` com campos: `nome`, `email`, `telefone`, `perfil` (ADMIN, PADRE, COORDENADOR), `pastoral` (FK opcional).
  - [ ] Implementar permissões personalizadas DRF: `IsPadreOrAdmin`, `IsCoordenadorOfPastoral`.
  - [ ] Criar endpoint de alteração de perfil com auditoria e bloqueio para que o coordenador não altere o próprio perfil nem de outrem.
  - [ ] Testes unitários de geração e renovação de tokens JWT e verificação de privilégios.
- **Critérios de Aceite:**
  - Login inválido retorna 401 com mensagem descritiva.
  - Tentativa de Coordenador promover outro usuário retorna 403 Forbidden.
  - Apenas o Pároco ou Admin consegue promover/rebaixar coordenadores.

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
      nome: string;
      email: string;
      perfil: 'ADMIN' | 'PADRE' | 'COORDENADOR';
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
  - [ ] Modal/Ação na gestão de usuários para o Pároco alterar o perfil de um usuário (Promover/Rebaixar).
- **Critérios de Aceite:**
  - Usuário não autenticado é redirecionado para `/login`.
  - Coordenador não visualiza botões exclusivos do Pároco (ex: promover perfil).
  - Estado de login persiste no reload da página (localStorage).

---

### Issue #S1-BE-03: [Backend] CRUD de Membros, Responsáveis Legais, Termo LGPD e Fluxo de Homologação Pastoral
- **Responsável:** Equipe Backend
- **Casos de Uso:** U.C 1.1 (Cadastrar), U.C 1.2 (Aprovar), U.C 1.3 (Editar), U.C 1.5 (Desativar)
- **Contexto:** Gestão de voluntários das pastorais (Coroinhas e Acólitos). Regra de negócio essencial: membros menores de 18 anos exigem nome, telefone, CPF/documento do responsável legal e consentimento formal LGPD. Novos membros iniciam com status `PENDENTE` e só podem ser escalados após homologação pelo Pároco.
- **Contrato de API:**
  - `POST /api/membros/` (Coordenador da pastoral ou Admin)
    - Request:
      ```json
      {
        "nome": "Pedro Henrique",
        "data_nascimento": "2012-05-15",
        "telefone": "+5563999990001",
        "pastoral_id": 1,
        "is_menor": true,
        "responsavel": {
          "nome": "Ana Souza",
          "grau_parentesco": "MÃE",
          "telefone": "+5563999990002"
        },
        "consentimento_lgpd": true
      }
      ```
    - Response (201): `{"id": 10, "nome": "Pedro Henrique", "status": "PENDENTE", "pastoral": {"id": 1, "nome": "Coroinhas"}}`
  - `GET /api/membros/{id}/`
  - `PUT /api/membros/{id}/`
  - `PATCH /api/membros/{id}/homologar/` (Exclusivo Pároco)
    - Request: `{"acao": "APROVAR"} | {"acao": "REPROVAR", "motivo": "Falta realizar formação litúrgica"}`
    - Response (200): `{"id": 10, "status": "ATIVO", "homologado_por": "Pe. Geraldo", "homologado_em": "2026-10-01T10:00:00Z"}`
  - `PATCH /api/membros/{id}/desativar/` (Coordenador ou Pároco)
    - Request: `{"motivo": "Mudança de cidade"}`
    - Response (200): `{"id": 10, "status": "INATIVO"}`
- **Checklist de Tarefas:**
  - [ ] Implementar modelos `Pessoa`, `Membro` e `ResponsavelLegal`.
  - [ ] Regra de validação no Serializer: se membro menor de 18 anos, os dados do responsável e `consentimento_lgpd=True` são obrigatórios.
  - [ ] Implementar máquina de status de Membro: `PENDENTE`, `ATIVO`, `INATIVO`, `REJEITADO`.
  - [ ] Endpoint de homologação pastoral protegido por `IsPadreOrAdmin`.
  - [ ] Endpoint de desativação com registro de motivo.
  - [ ] Testes automatizados validando cadastro de menor sem responsável (deve falhar 400) e aprovação por coordenador (deve falhar 403).
- **Critérios de Aceite:**
  - Membro recém-cadastrado entra com status `PENDENTE`.
  - Tentativa de aprovação por coordenador retorna 403.
  - Desativação mantém histórico e não exclui fisicamente o registro.

---

### Issue #S1-FE-03: [Frontend] Telas de Cadastro e Edição de Membro (Menores com Responsável/LGPD) e Fila de Homologação
- **Responsável:** Equipe Frontend
- **Casos de Uso:** U.C 1.1, U.C 1.2, U.C 1.3, U.C 1.5
- **Contexto:** Formulário reativo e dinâmico de cadastro de membro. Ao informar uma data de nascimento que caracterize menor de idade, exibe condicionalmente a seção do Responsável Legal com aceite explícito do termo LGPD. Tela dedicada ao Pároco para visualização e aprovação de membros pendentes.
- **Contrato Consumido (DTO TypeScript):**
  ```typescript
  export interface MembroDTO {
    id?: number;
    nome: string;
    data_nascimento: string;
    telefone: string;
    pastoral_id: number;
    is_menor: boolean;
    responsavel?: {
      nome: string;
      grau_parentesco: string;
      telefone: string;
    };
    consentimento_lgpd: boolean;
    status?: 'PENDENTE' | 'ATIVO' | 'INATIVO' | 'REJEITADO';
  }
  ```
- **Checklist de Tarefas:**
  - [ ] Criar `MembroService` com métodos CRUD e homologação (com mock para desenvolvimento imediato).
  - [ ] Construir formulário reativo com cálculo automático de maioridade pela data de nascimento.
  - [ ] Implementar validação e máscara para telefones (WhatsApp com DDD).
  - [ ] Implementar checkbox de consentimento LGPD com link/modal do termo resumido.
  - [ ] Construir aba/card de "Pendentes de Homologação" para o Pároco com botões rápidos de "Aprovar" e "Recusar com Justificativa".
  - [ ] Modal de confirmação para ação de desativação do membro.
- **Critérios de Aceite:**
  - Se a idade for menor que 18 anos, os campos do responsável tornam-se visíveis e obrigatórios.
  - Botão de envio desabilitado se o termo LGPD não estiver marcado para menores.
  - O Pároco consegue aprovar ou recusar um membro pendente em um clique.

---

### Issue #S1-BE-04: [Backend] Listagem de Membros por Pastoral, Filtros de Status e Disparo de Aviso Individual
- **Responsável:** Equipe Backend
- **Casos de Uso:** U.C 1.4 (Visualizar Usuários), U.C 1.6 (Enviar Aviso a Membro), RNF 1.3
- **Contexto:** Fornecer rota de listagem de voluntários com separação por pastoral (Coroinhas / Acólitos) e visibilidade restrita (o coordenador só enxerga membros da sua pastoral; o pároco enxerga todas). Fornecer endpoint para envio de aviso individual via WhatsApp ao membro/responsável.
- **Contrato de API:**
  - `GET /api/membros/?pastoral_id=1&status=ATIVO&search=Maria`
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
            "status": "ATIVO",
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
  - [ ] Implementar `MembroViewSet` com filtros (`django-filter` ou parâmetros manuais): `pastoral_id`, `status`, `search` (nome).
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
- **Contexto:** Tabela moderna e ergonômica exibindo membros separados por abas (Coroinhas / Acólitos) com badges de status, telefone com link direto para WhatsApp Web e botões de ação rápida (Visualizar, Editar, Desativar, Enviar Aviso).
- **Checklist de Tarefas:**
  - [ ] Criar componente de abas para alternar entre "Coroinhas" e "Acólitos" (Pároco vê ambas; Coordenador vê apenas a sua pastoral pré-selecionada).
  - [ ] Implementar barra de busca rápida (por nome) e filtro por status (Todos, Ativos, Pendentes, Inativos).
  - [ ] Criar tabela com colunas: Nome, Idade, Contato (Membro/Responsável), Status e Ações.
  - [ ] Implementar Modal de Envio de Aviso com textarea, contador de caracteres e botão de envio com feedback de carregamento.
  - [ ] Implementar visualização responsiva em cards para telas móveis (Smartphones).
- **Critérios de Aceite:**
  - Layout adapta-se perfeitamente de tabela desktop para cards empilhados em mobile.
  - Disparo de aviso exibe toast de sucesso e fecha o modal.
  - Ações de edição e desativação abrem seus respectivos formulários/confirmações.
