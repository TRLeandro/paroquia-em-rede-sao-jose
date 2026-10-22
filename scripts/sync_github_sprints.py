#!/usr/bin/env python3
"""
Script de automação para criação de Sprints (Milestones), Labels e Issues
no GitHub para o projeto Paróquia em Rede (TRLeandro/Paroquia-Em-Rede).

Uso:
    python3 scripts/sync_github_sprints.py --token <SEU_GITHUB_TOKEN>
    OU
    export GITHUB_TOKEN="seu_token_aqui"
    python3 scripts/sync_github_sprints.py
"""

import os
import sys
import argparse
import json
import urllib.request
import urllib.error
from datetime import datetime

DEFAULT_REPO = "TRLeandro/Paroquia-Em-Rede"

LABELS = [
    {"name": "backend", "color": "1d76db", "description": "Tarefas da equipe de Backend (Django REST)"},
    {"name": "frontend", "color": "0e8a16", "description": "Tarefas da equipe de Frontend (Angular 17+)"},
    {"name": "sprint-1", "color": "5319e7", "description": "Sprint 1: Fundação, Auth, Membros LGPD e RBAC"},
    {"name": "sprint-2", "color": "5319e7", "description": "Sprint 2: Calendário Litúrgico e Gestão de Missas"},
    {"name": "sprint-3", "color": "5319e7", "description": "Sprint 3: Disponibilidades Magic Link e Escalas"},
    {"name": "sprint-4", "color": "5319e7", "description": "Sprint 4: WhatsApp, Relatórios e Piloto"},
    {"name": "infra", "color": "fbca04", "description": "Setup de arquitetura e infraestrutura"},
    {"name": "api", "color": "d4c5f9", "description": "Contratos e endpoints REST"},
    {"name": "lgpd", "color": "c2e0c6", "description": "Conformidade LGPD e menores de idade"},
]

MILESTONES = [
    {
        "title": "Sprint 1 — Fundação, Autenticação, Membros (LGPD) e Perfis RBAC",
        "state": "open",
        "description": "Setup monorepo (Django + Angular), autenticação JWT, controle de acesso RBAC e gestão de membros com conformidade LGPD.",
        "due_on": "2026-10-04T23:59:59Z"
    },
    {
        "title": "Sprint 2 — Calendário Litúrgico e Gestão de Missas",
        "state": "open",
        "description": "Módulo de Calendário Litúrgico mensal, homologação pelo Pároco, geração automática da grade e missas de última hora.",
        "due_on": "2026-10-11T23:59:59Z"
    },
    {
        "title": "Sprint 3 — Coleta de Disponibilidade (Magic Link) e Motor de Escalas",
        "state": "open",
        "description": "Coleta pública via Magic Link no WhatsApp (5 dias de vigência), motor de alocação por rodízio/FIFO e escalação à força.",
        "due_on": "2026-10-18T23:59:59Z"
    },
    {
        "title": "Sprint 4 — Notificações WhatsApp, Relatórios/Dashboard e Homologação Piloto",
        "state": "open",
        "description": "Disparos WhatsApp, lembretes 24h, confirmação de ciência, dashboard executivo de equilíbrio e homologação final do piloto.",
        "due_on": "2026-10-25T23:59:59Z"
    }
]

ISSUES = [
    # ------------------ SPRINT 1 ------------------
    {
        "sprint_index": 0,
        "title": "Issue #S1-BE-01: [Backend] Setup da Arquitetura Django REST, PostgreSQL, Docker e drf-spectacular",
        "labels": ["backend", "sprint-1", "infra"],
        "body": """### Contexto
Inicializar a base do projeto backend em `/backend` garantindo ambiente padronizado, conexões com banco relacional e documentação OpenAPI viva.

### Checklist de Tarefas
- [ ] Criar estrutura em `/backend` com `manage.py`, pacote `config` e app `administrativo`.
- [ ] Configurar `requirements.txt` (Django, djangorestframework, djangorestframework-simplejwt, django-cors-headers, drf-spectacular, psycopg2-binary, python-dotenv).
- [ ] Configurar `settings.py` com leitura de variáveis de ambiente (`.env.example`).
- [ ] Configurar `CORS_ALLOWED_ORIGINS` para permitir requisições do frontend Angular (`http://localhost:4200`).
- [ ] Configurar `drf-spectacular` com rotas Swagger UI (`/api/docs/`) e OpenAPI Schema (`/api/schema/`).
- [ ] Configurar `docker-compose.yml` para banco de dados PostgreSQL 16 local.

### Critérios de Aceite
- Servidor Django inicia sem erros em `http://localhost:8000`.
- Acesso à rota `/api/docs/` exibe a interface gráfica do Swagger.
- Conexão com o banco PostgreSQL testada via `python manage.py migrate`."""
    },
    {
        "sprint_index": 0,
        "title": "Issue #S1-FE-01: [Frontend] Setup da Arquitetura Angular 17+, TailwindCSS, Estrutura de Pastas e Layout Base",
        "labels": ["frontend", "sprint-1", "infra"],
        "body": """### Contexto
Inicializar o projeto frontend em `/frontend` utilizando Angular 17+ com standalone components, TailwindCSS configurado para Mobile-First e layout administrativo base.

### Checklist de Tarefas
- [ ] Inicializar projeto Angular em `/frontend` (`ng new frontend --routing --style=css`).
- [ ] Instalar e configurar TailwindCSS, PostCSS e `@tailwindcss/forms`.
- [ ] Configurar padrão de estrutura de pastas: `core/`, `shared/`, `features/`.
- [ ] Criar layout administrativo responsivo: Navbar superior, Sidebar retrátil para desktop, Menu inferior para telas mobile e Breadcrumb.
- [ ] Configurar proxy ou `environment.ts` apontando para a API backend (`http://localhost:8000/api`).

### Critérios de Aceite
- Aplicação roda em `http://localhost:4200` com Tailwind ativo e responsivo.
- Layout apresenta comportamento limpo em telas de celular (360px a 480px) e monitores desktop."""
    },
    {
        "sprint_index": 0,
        "title": "Issue #S1-BE-02: [Backend] Autenticação JWT, Custom User Model e Gestão de Perfis RBAC",
        "labels": ["backend", "sprint-1", "api"],
        "body": """### Casos de Uso
RF 2: U.C 2.1 (Promover Perfil), U.C 2.2 (Rebaixar Perfil)

### Contexto
Implementar o modelo de usuário com autenticação por e-mail e papéis bem definidos: `ADMIN`, `PADRE` (Pároco), `COORDENADOR`. O Pároco tem permissão para promover/rebaixar usuários entre Coordenador e Membro comum.

### Contrato de API
- `POST /api/auth/login/` (retorna access, refresh e dados do usuário logado)
- `POST /api/auth/refresh/` (renovação do access token)
- `POST /api/auth/recuperar-senha/`
- `PATCH /api/usuarios/{id}/alterar-perfil/` (Exclusivo Pároco/Admin)

### Checklist de Tarefas
- [ ] Implementar modelo `Usuario(AbstractBaseUser, PermissionsMixin)` com campos: `nome`, `email`, `telefone`, `perfil`, `pastoral`.
- [ ] Implementar permissões personalizadas DRF: `IsPadreOrAdmin`, `IsCoordenadorOfPastoral`.
- [ ] Criar endpoint de alteração de perfil com auditoria.
- [ ] Testes unitários de geração e renovação de tokens JWT e verificação de privilégios.

### Critérios de Aceite
- Login inválido retorna 401 com mensagem descritiva.
- Tentativa de Coordenador promover outro usuário retorna 403 Forbidden.
- Apenas o Pároco ou Admin consegue promover/rebaixar coordenadores."""
    },
    {
        "sprint_index": 0,
        "title": "Issue #S1-FE-02: [Frontend] Módulo de Autenticação: Login, Recuperação de Senha, Auth Guard e Interceptor JWT",
        "labels": ["frontend", "sprint-1"],
        "body": """### Casos de Uso
RF 2: U.C 2.1, U.C 2.2

### Contexto
Telas de autenticação, armazenamento seguro de token JWT no navegador, interceptor HTTP para anexar cabeçalho `Authorization: Bearer <token>` e proteção de rotas por perfil.

### Checklist de Tarefas
- [ ] Criar `AuthService` com métodos `login()`, `refreshToken()`, `logout()`, `currentUser$`.
- [ ] Criar mock inicial no `AuthService` para login imediato antes da API estar pronta.
- [ ] Criar `jwtInterceptor` para anexar o token `Bearer` e tratar erros 401.
- [ ] Criar `authGuard` e `roleGuard` para restringir rotas do Pároco/Admin versus Coordenador.
- [ ] Desenvolver tela de Login responsiva e tela de recuperação de senha.
- [ ] Modal/Ação na gestão de usuários para o Pároco ou o Admin alterar o perfil de um usuário.

### Critérios de Aceite
- Usuário não autenticado é redirecionado para `/login`.
- Coordenador não visualiza ações exclusivas do Pároco e do Admin (o menu Perfis de acesso não aparece para ele).
- Estado de login persiste no reload da página (localStorage)."""
    },
    {
        "sprint_index": 0,
        "title": "Issue #S1-BE-03: [Backend] CRUD de Membros, Responsáveis Legais, Termo LGPD e Fluxo de Homologação Pastoral",
        "labels": ["backend", "sprint-1", "lgpd", "api"],
        "body": """### Casos de Uso
RF 1: U.C 1.1 (Cadastrar), U.C 1.2 (Aprovar), U.C 1.3 (Editar), U.C 1.5 (Desativar)

### Contexto
Gestão de voluntários das pastorais (Coroinhas e Acólitos). Membros maiores de 18 anos exigem o próprio telefone; menores exigem um responsável legal (nome, telefone e data de nascimento), e o telefone do membro passa a ser opcional. O cadastro não trata de LGPD: `data_consentimento_lgpd` nasce vazia e é preenchida quando o próprio membro (ou o responsável) aceita o termo no Magic Link (#S4-BE-04). Novos membros iniciam com `status_aprovacao` `PENDENTE` e só podem ser escalados após homologação pelo Pároco. Ativo/desativado é o campo `ativo` de `Pessoa`.

### Contrato de API
- `POST /api/membros/` (Cadastro pelo coordenador)
- `GET /api/membros/{id}/` e `PUT /api/membros/{id}/`
- `PATCH /api/membros/{id}/homologar/` (Pároco ou Admin: `{"acao": "APROVAR" | "RECUSAR"}`)
- `PATCH /api/membros/{id}/desativar/` (Pároco ou Admin, sem corpo: `ativo = false`)

### Checklist de Tarefas
- [ ] Implementar modelos `Pessoa`, `Membro` e `Responsavel` (os dois herdam de `Pessoa`), conforme o diagrama de classes.
- [ ] Validação no Serializer: maior de 18 anos exige o telefone do membro; menor exige os dados do responsável (com telefone), e o telefone do membro é opcional.
- [ ] `status_aprovacao`: `PENDENTE`, `APROVADO`, `RECUSADO`.
- [ ] Endpoint de homologação pastoral protegido por `IsPadreOrAdmin`.
- [ ] Testes automatizados validando bloqueios de segurança e permissões.

### Critérios de Aceite
- Membro recém-cadastrado entra com `status_aprovacao` `PENDENTE`.
- Tentativa de aprovação por coordenador retorna 403.
- Menor cadastrado sem dados do responsável retorna 400 Bad Request."""
    },
    {
        "sprint_index": 0,
        "title": "Issue #S1-FE-03: [Frontend] Telas de Cadastro e Edição de Membro (Menores com Responsável/LGPD) e Fila de Homologação",
        "labels": ["frontend", "sprint-1", "lgpd"],
        "body": """### Casos de Uso
RF 1: U.C 1.1, U.C 1.2, U.C 1.3, U.C 1.5

### Contexto
Formulário dinâmico de cadastro de voluntário. Ao informar data de nascimento que caracterize menor de idade, exibe condicionalmente a seção do Responsável Legal e torna o telefone do membro opcional (para adulto, é obrigatório). O formulário não tem nada de LGPD: o próprio membro aceita o termo no Magic Link (#S4-FE-04). Aba do Pároco para aprovação com 1 clique.

### Checklist de Tarefas
- [ ] Criar `MembroService` com métodos CRUD e homologação (com mock).
- [ ] Formulário reativo com cálculo de maioridade pela data de nascimento.
- [ ] Máscara para telefones (WhatsApp).
- [ ] Fila de "Pendentes de Homologação" para o Pároco e o Admin com botões "Aprovar" e "Recusar".

### Critérios de Aceite
- Menor de idade obriga o preenchimento do responsável; adulto obriga o telefone do membro.
- Botão de envio desabilitado se dados do menor estiverem incompletos.
- Pároco aprova membro com atualização visual imediata."""
    },
    {
        "sprint_index": 0,
        "title": "Issue #S1-BE-04: [Backend] Listagem de Membros por Pastoral, Filtros de Status e Disparo de Aviso Individual",
        "labels": ["backend", "sprint-1", "api"],
        "body": """### Casos de Uso
RF 1: U.C 1.4 (Visualizar Usuários por Pastoral), U.C 1.6 (Enviar Aviso a Membro)

### Contexto
Listagem de membros com separação por pastoral (Coroinhas / Acólitos) e visibilidade restrita (o coordenador só enxerga membros da sua pastoral; o pároco enxerga todas). Disparo de aviso individual via WhatsApp ao membro ou responsável (se menor).

### Contrato de API
- `GET /api/membros/?pastoral_id=1&status_aprovacao=APROVADO&ativo=true&search=Maria`
- `POST /api/membros/{id}/enviar-aviso/` (Body: `{"mensagem": "..."}`)

### Checklist de Tarefas
- [ ] Implementar `MembroViewSet` com filtros por pastoral, `status_aprovacao`, `ativo` e busca por nome.
- [ ] Cálculo dinâmico da idade na serialização.
- [ ] Isolamento no queryset: coordenador só acessa membros da sua pastoral.
- [ ] Action `enviar-aviso`: se for menor, direciona ao telefone do responsável.

### Critérios de Aceite
- Coordenador dos Coroinhas não visualiza membros dos Acólitos.
- Disparo de aviso direcionado corretamente ao responsável em caso de menor."""
    },
    {
        "sprint_index": 0,
        "title": "Issue #S1-FE-04: [Frontend] Painel Administrativo de Membros por Pastoral com Filtros, Ações Rápidas e Modal de Aviso",
        "labels": ["frontend", "sprint-1"],
        "body": """### Casos de Uso
RF 1: U.C 1.4, U.C 1.6, RNF 3.2

### Contexto
Tabela moderna com abas por pastoral (Coroinhas / Acólitos), badges de status, botões de ação rápida (Visualizar, Editar, Desativar, Enviar Aviso) e visual adaptado para mobile em cards.

### Checklist de Tarefas
- [ ] Abas para alternar entre "Coroinhas" e "Acólitos".
- [ ] Barra de busca rápida por nome e filtros de aprovação (Pendentes, Aprovados, Recusados) e situação (Ativos, Inativos).
- [ ] Colunas: Nome, Idade, Contato, Status e Ações Rápidas.
- [ ] Modal de Envio de Aviso individual com contagem de caracteres.
- [ ] Visualização em cards responsivos para smartphones.

### Critérios de Aceite
- Alternância limpa entre pastorais e filtros reativos instantâneos.
- Envio de aviso com feedback visual (toast) de sucesso."""
    },

    # ------------------ SPRINT 2 ------------------
    {
        "sprint_index": 1,
        "title": "Issue #S2-BE-01: [Backend] Módulo de Calendário Litúrgico Mensal e Fluxo de Homologação pelo Pároco",
        "labels": ["backend", "sprint-2", "api"],
        "body": """### Casos de Uso
RF 3: U.C 3.1 (Criar), U.C 3.2 (Editar), U.C 3.3 (Visualizar), U.C 3.4 (Excluir)

### Contexto
Ciclo do Calendário de Celebrações do mês. O Coordenador propõe a grade do mês e submete ao Pároco. O Pároco revisa, adiciona notas/celebrações e aprova oficialmente.

### Contrato de API
- `POST /api/calendarios/` (Body: `{"ano": 2026, "mes": 11, "descricao": "..."}`)
- `GET /api/calendarios/?ano=2026`
- `PUT /api/calendarios/{id}/` e `DELETE /api/calendarios/{id}/` (Pároco ou Admin)
- `PATCH /api/calendarios/{id}/homologar/` (Pároco ou Admin)

### Checklist de Tarefas
- [ ] Implementar modelo `CalendarioLiturgico` com unicidade em `(ano, mes)`.
- [ ] Máquina de status: `RASCUNHO`, `PENDENTE_APROVACAO`, `PUBLICADO`, `CANCELADO`.
- [ ] Restrições RBAC: homologação e exclusão exclusivas do Pároco e do Admin.
- [ ] Testes de validação de datas e integridade.

### Critérios de Aceite
- Não permite duplicar calendário para o mesmo mês/ano.
- Apenas o Pároco ou o Admin homologa e publica o calendário oficial."""
    },
    {
        "sprint_index": 1,
        "title": "Issue #S2-FE-01: [Frontend] Interface de Criação, Edição e Visualização do Calendário Litúrgico com Aprovação do Pároco",
        "labels": ["frontend", "sprint-2"],
        "body": """### Casos de Uso
RF 3: U.C 3.1 a U.C 3.4

### Contexto
Visualização dos calendários litúrgicos mensais com badges de status, fluxo de submissão pelo coordenador e botão de homologação oficial para o Pároco.

### Checklist de Tarefas
- [ ] Criar `CalendarioService` com mock e chamadas HTTP.
- [ ] Listagem de calendários com cards anuais/mensais.
- [ ] Formulário de abertura de novo mês.
- [ ] Ação para Coordenador: "Submeter para o Pároco".
- [ ] Ação para o Pároco e o Admin: "Homologar Calendário Oficial".

### Critérios de Aceite
- Coordenador não visualiza botão de homologação.
- Pároco ou Admin consegue aprovar com modal de confirmação."""
    },
    {
        "sprint_index": 1,
        "title": "Issue #S2-BE-02: [Backend] Geração Automática de Missas a partir da Grade Fixa Litúrgica e Parametrização por Pastoral",
        "labels": ["backend", "sprint-2", "api"],
        "body": """### Casos de Uso
RF 4: U.C 4.1 (Cadastrar Missas Automaticamente), U.C 4.4 (Visualizar)

### Contexto
Expansão automática das missas do mês conforme a grade semanal de horários da paróquia (ex: sábados 19h, domingos 07h, 09h e 19h), atribuindo o número necessário de vagas por pastoral.

### Contrato de API
- `GET /api/configuracoes-tipo-missa/`
- `POST /api/calendarios/{id}/gerar-missas/`
- `GET /api/missas/?calendario_id=3`

### Checklist de Tarefas
- [ ] Implementar modelo `ConfiguracaoTipoMissa` (dia da semana, horário, vagas).
- [ ] Implementar modelo `Missa` (data_hora, titulo, vagas_coroinhas, vagas_acolitos, is_solene).
- [ ] Serviço de expansão automática da grade para todos os dias do mês.
- [ ] Garantir idempotência da geração de missas.

### Critérios de Aceite
- Geração cria as celebrações com as vagas corretas sem duplicidade.
- Missas herdam flags de solenidade e vagas por pastoral."""
    },
    {
        "sprint_index": 1,
        "title": "Issue #S2-FE-02: [Frontend] Painel de Visualização e Gestão da Grade de Missas do Mês com Filtros e Calendário Visual",
        "labels": ["frontend", "sprint-2"],
        "body": """### Casos de Uso
RF 4: U.C 4.1, U.C 4.4

### Contexto
Visualização interativa das missas do mês em modo lista cronológica e modo calendário mensal, com indicação de vagas e missas solenes.

### Checklist de Tarefas
- [ ] Criar `MissaService` com mock e integração REST.
- [ ] Alternância entre visualização em Lista e Grade/Calendário.
- [ ] Destaque para missas solenes e horários de pico.
- [ ] Indicador de vagas requeridas por pastoral.

### Critérios de Aceite
- Navegação fluida entre os meses.
- Responsivo para dispositivos móveis."""
    },
    {
        "sprint_index": 1,
        "title": "Issue #S2-BE-03: [Backend] CRUD de Missas Manuais e Missas Esporádicas de Última Hora com Convocação Direta",
        "labels": ["backend", "sprint-2", "api"],
        "body": """### Casos de Uso
RF 4: U.C 4.2 (Cadastrar Manualmente), U.C 4.3 (Editar), U.C 4.5 (Excluir), U.C 4.6 (Missa de Última Hora)

### Contexto
Criação de missas avulsas/esporádicas (casamentos, sétimo dia, solenidades fora da grade). Permite ao Pároco convocar membros diretamente em missas de última hora após a publicação da escala oficial.

### Contrato de API
- `POST /api/missas/` (Com flag `esporadica: true`)
- `PUT /api/missas/{id}/` e `DELETE /api/missas/{id}/`
- `POST /api/missas/{id}/convocar-ultima-hora/` (Pároco ou Admin)

### Checklist de Tarefas
- [ ] Suporte a missas esporádicas no modelo `Missa`.
- [ ] Action `convocar-ultima-hora` com criação de escalação direta.
- [ ] Disparo de convocação com tag de urgência via serviço WhatsApp.
- [ ] Testes de convocação direta e exclusão.

### Critérios de Aceite
- Missa esporádica identificada visualmente no sistema.
- Convocação direta vincula os membros e dispara avisos de WhatsApp."""
    },
    {
        "sprint_index": 1,
        "title": "Issue #S2-FE-03: [Frontend] Formulário de Missa Manual/Esporádica e Modal de Convocação Rápida de Última Hora",
        "labels": ["frontend", "sprint-2"],
        "body": """### Casos de Uso
RF 4: U.C 4.2, U.C 4.3, U.C 4.5, U.C 4.6

### Contexto
Modal/Formulário para adicionar missa fora da grade e interface para o Pároco ou o Admin selecionar e convocar rapidamente membros em celebrações urgentes.

### Checklist de Tarefas
- [ ] Modal de criação de missa manual.
- [ ] Seletor rápido de membros para convocação direta.
- [ ] Campo para mensagem personalizada de urgência.
- [ ] Alertas visuais para missas esporádicas.

### Critérios de Aceite
- Validação de campos obrigatórios e datas futuras.
- Pároco ou Admin envia convocações de última hora com feedback imediato."""
    },

    # ------------------ SPRINT 3 ------------------
    {
        "sprint_index": 2,
        "title": "Issue #S3-BE-01: [Backend] Serviço de Token Criptográfico (Magic Link), Janela de 5 Dias e Endpoints Públicos",
        "labels": ["backend", "sprint-3", "api"],
        "body": """### Casos de Uso
RF 6: U.C 6.1 (Enviar Disponibilidades), U.C 6.4 (Editar Disponibilidades), RNF 1.1, RNF 1.2, RNF 1.4

### Contexto
Acesso sem senha (*Magic Link*) com token seguro assinado para preenchimento de disponibilidade pelo celular. Período de vigência rigoroso de 5 dias corridos ou até a publicação da escala.

### Contrato de API (Público)
- `GET /api/public/disponibilidade/{token}/` (Retorna dados do membro e grid de missas)
- `POST /api/public/disponibilidade/{token}/` (Salva seleção de missas)

### Checklist de Tarefas
- [ ] Implementar gerador e validador de token assinado.
- [ ] Modelo `Disponibilidade` com histórico de envio.
- [ ] Regra de expiração automática: retorna 410 Gone se passar de 5 dias ou escala publicada.
- [ ] Isolamento de sessão pública (sem acesso a dados de outros membros).

### Critérios de Aceite
- Acesso sem senha seguro e funcional.
- Membro edita e reenvia livremente durante os 5 dias de coleta.
- Link expira rigorosamente após 5 dias."""
    },
    {
        "sprint_index": 2,
        "title": "Issue #S3-FE-01: [Frontend] Tela Pública Mobile-First de Disponibilidade via Magic Link em Grid de Calendário",
        "labels": ["frontend", "sprint-3"],
        "body": """### Casos de Uso
RF 6: U.C 6.1, U.C 6.4, RNF 3.1, RNF 4.1

### Contexto
Interface mobile-first aberta pelo voluntário/pais ao clicar no link do WhatsApp. Apresenta o nome do membro, contagem regressiva de dias restantes, grade de horários para toque e botão fixo de envio.

### Checklist de Tarefas
- [ ] Criar rota pública `/disponibilidade/:token`.
- [ ] Renderizar grid leve por dia com botões de horário tácteis.
- [ ] Contador regressivo do prazo de preenchimento.
- [ ] Botão fixo no rodapé: "Salvar Minha Disponibilidade".
- [ ] Tela de estado expirado para links fora do prazo (410).

### Critérios de Aceite
- Carregamento instantâneo em 3G/4G (< 3s).
- Experiência fluida e intuitiva em qualquer smartphone."""
    },
    {
        "sprint_index": 2,
        "title": "Issue #S3-BE-02: [Backend] Consolidação de Disponibilidades e Escalação à Força com Bloqueio de Duplicidade",
        "labels": ["backend", "sprint-3", "api"],
        "body": """### Casos de Uso
RF 6: U.C 6.2 (Receber Disponibilidades), U.C 6.3 (Escalar à Força / Remover Membro), RNF 4.2

### Contexto
Visualização consolidada de disponibilidades por missa e permissão para o coordenador escalar qualquer membro à força (mesmo sem disponibilidade) ou remover membros. Regra rígida no banco para impedir duplicidade do membro na mesma celebração.

### Contrato de API
- `GET /api/missas/{id}/candidatos/`
- `POST /api/missas/{id}/escalar-forca/`
- `DELETE /api/missas/{id}/remover-escalacao/{membro_id}/`

### Checklist de Tarefas
- [ ] Modelo `Escalacao` com `UniqueConstraint(fields=['missa', 'membro'])`.
- [ ] Endpoint de escalação forçada com transação atômica (`transaction.atomic`).
- [ ] Retorno HTTP 409 Conflict em caso de tentativa de alocação duplicada.
- [ ] Testes de concorrência e integridade.

### Critérios de Aceite
- Impossível alocar o mesmo membro duas vezes na mesma celebração.
- Coordenador tem controle total para ajustar vagas em aberto."""
    },
    {
        "sprint_index": 2,
        "title": "Issue #S3-FE-02: [Frontend] Painel de Montagem de Escala: Visualização de Disponíveis por Missa e Alocação à Força",
        "labels": ["frontend", "sprint-3"],
        "body": """### Casos de Uso
RF 6: U.C 6.2, U.C 6.3

### Contexto
Painel para o coordenador visualizar cada missa do mês, membros alocados, voluntários que marcaram disponibilidade e ferramenta para adicionar membros extras ou remover escalados.

### Checklist de Tarefas
- [ ] Componente de montagem de escala por missa.
- [ ] Badge de status da equipe (ex: "🔴 2 de 4 vagas" ou "🟢 Completa").
- [ ] Modal de alocação com abas: Disponíveis vs Todos os Membros (à força).
- [ ] Remoção de membro com clique rápido.

### Critérios de Aceite
- Ajustes refletidos imediatamente na interface.
- Bloqueio visual para membros já adicionados à celebração."""
    },
    {
        "sprint_index": 2,
        "title": "Issue #S3-BE-03: [Backend] Algoritmo de Escala Prévia (Rodízio de Menor Histórico + FIFO) e Homologação",
        "labels": ["backend", "sprint-3", "api"],
        "body": """### Casos de Uso
RF 5: U.C 5.1 a U.C 5.6

### Contexto
Motor de alocação automática ao fim da coleta de disponibilidades. Ordena disponíveis por: 1) menor número de escalações acumuladas (rodízio); 2) ordem cronológica de envio no WhatsApp (FIFO). Escala entra em revisão e vai para homologação do Pároco.

### Contrato de API
- `POST /api/escalas/` (Criação do rascunho)
- `POST /api/escalas/{id}/gerar-previa/` (Execução do algoritmo)
- `PATCH /api/escalas/{id}/submeter/` (Envio ao Pároco)
- `PATCH /api/escalas/{id}/homologar/` (Pároco ou Admin: PUBLICAR)

### Checklist de Tarefas
- [ ] Implementar modelo `EscalaMes` com ciclo de status.
- [ ] Algoritmo de alocação balanceada (rodízio por histórico + desempate FIFO).
- [ ] Bloqueio de novas respostas de disponibilidade ao mudar status para `PUBLICADA`.
- [ ] Testes automatizados com cenários de desempate por milissegundo de resposta.

### Critérios de Aceite
- Membros com menos escalas têm prioridade na alocação.
- Desempate FIFO prioriza quem respondeu antes no WhatsApp.
- Escala só é publicada após homologação do Pároco ou do Admin."""
    },
    {
        "sprint_index": 2,
        "title": "Issue #S3-FE-03: [Frontend] Visualização da Escala Prévia, Revisão do Coordenador e Tela de Homologação do Pároco",
        "labels": ["frontend", "sprint-3"],
        "body": """### Casos de Uso
RF 5: U.C 5.1 a U.C 5.6

### Contexto
Visualizador completo da escala mensal. Coordenador revisa o resultado do algoritmo e clica em "Submeter ao Pároco". O Pároco analisa a escala consolidada e realiza a homologação oficial.

### Checklist de Tarefas
- [ ] Criar `EscalaService` com integração REST.
- [ ] Visualizador de escala mensal em formato de tabela e cartões.
- [ ] Destaque para celebrações com vagas não preenchidas.
- [ ] Botão do Coordenador: "Submeter para Homologação".
- [ ] Botão do Pároco e do Admin: "Homologar e Publicar Escala Oficial".

### Critérios de Aceite
- Coordenador não publica diretamente.
- Após publicação, a escala fica travada em modo oficial para visualização."""
    },

    # ------------------ SPRINT 4 ------------------
    {
        "sprint_index": 3,
        "title": "Issue #S4-BE-01: [Backend] Gateway WhatsApp, Disparos de Convocação, Lembretes 24h e Confirmação de Ciência",
        "labels": ["backend", "sprint-4", "api"],
        "body": """### Casos de Uso
RF 7: U.C 7.1 (Enviar Notificações), U.C 7.2 (Receber Notificações), RNF 2.1

### Contexto
Disparos automáticos via gateway WhatsApp (Evolution API / Baileys com fallback em console): 1) Magic Link no início do mês; 2) Convocação oficial após publicação; 3) Lembrete 24h antes da missa. Para menores, mensagens vão para o WhatsApp dos pais.

### Contrato de API
- `POST /api/escalas/{id}/disparar-convocacoes/`
- `POST /api/public/confirmar-ciencia/{token_escalacao}/`
- `GET /api/missas/{id}/status-convocacoes/`

### Checklist de Tarefas
- [ ] Interface e implementações de `WhatsAppService` (Console e HTTP Evolution API).
- [ ] Roteamento para telefone do responsável em caso de menor de idade.
- [ ] Endpoint público de confirmação de ciência atualizando `data_ciencia`.
- [ ] Testes unitários com mocks de mensageria.

### Critérios de Aceite
- Mensagens de menores enviadas ao telefone do responsável.
- Registro de confirmação de ciência atualizado no banco em tempo real."""
    },
    {
        "sprint_index": 3,
        "title": "Issue #S4-FE-01: [Frontend] Tela Pública de Confirmação de Ciência e Consulta da Agenda Pessoal do Membro",
        "labels": ["frontend", "sprint-4"],
        "body": """### Casos de Uso
RF 7: U.C 7.2, RF 5: U.C 5.5

### Contexto
Página aberta pelo voluntário ao clicar no link do WhatsApp. Mostra a data, hora e igreja da celebração, colegas escalados na mesma missa e botão de toque rápido para confirmar ciência da convocação.

### Checklist de Tarefas
- [ ] Rota pública `/confirmar/:token` mobile-first.
- [ ] Card de celebração com detalhes da missa e companheiros de serviço.
- [ ] Botão de toque de destaque: "Confirmar Presença (Dar Ciência)".
- [ ] Feedback visual de confirmação efetuada com selo verde.

### Critérios de Aceite
- Confirmação realizada em 1 clique sem login.
- Funciona perfeitamente em telas de smartphones."""
    },
    {
        "sprint_index": 3,
        "title": "Issue #S4-BE-02: [Backend] Endpoints do Dashboard Executivo, Relatórios de Equilíbrio e Geração de PDF",
        "labels": ["backend", "sprint-4", "api"],
        "body": """### Casos de Uso
RF 8: U.C 8.1 (Criar Relatórios), U.C 8.2 (Visualizar Relatórios)

### Contexto
Métricas de gestão para o Pároco e Coordenadores: total de voluntários por pastoral, ranking dos que mais e menos serviram, e missas com vagas não preenchidas. Exportação da escala mensal em PDF pronto para impressão.

### Contrato de API
- `GET /api/relatorios/dashboard/?mes=11&ano=2026&pastoral_id=1`
- `GET /api/escalas/{id}/exportar-pdf/`

### Checklist de Tarefas
- [ ] Queries de agregação no Django para cálculo de rankings e lacunas.
- [ ] Endpoint de exportação de PDF formatado para folha A4.
- [ ] Permissões de relatório (coordenador vê pastoral própria, pároco e admin veem global).
- [ ] Testes de cálculo e performance.

### Critérios de Aceite
- Métricas calculadas com exatidão conforme os registros.
- PDF gerado com diagramação limpa e legível."""
    },
    {
        "sprint_index": 3,
        "title": "Issue #S4-FE-02: [Frontend] Painel de Dashboard com Gráficos/Métricas e Emissão/Impressão de Escala em PDF",
        "labels": ["frontend", "sprint-4"],
        "body": """### Casos de Uso
RF 8: U.C 8.1, U.C 8.2

### Contexto
Tela analítica com indicadores de saúde das escalas e botão de impressão/download da escala em PDF.

### Checklist de Tarefas
- [ ] Cards de métricas: Total Membros, Missas do Mês, % Preenchimento.
- [ ] Tabela dos voluntários que mais e menos serviram.
- [ ] Tabela de alerta para missas com vagas abertas.
- [ ] Botão de download e impressão de escala em PDF.

### Critérios de Aceite
- Pároco e coordenador identificam instantaneamente déficits de servidores.
- Visualização analítica responsiva e intuitiva."""
    },
    {
        "sprint_index": 3,
        "title": "Issue #S4-BE-03: [Backend] Rotinas Assíncronas Celery Beat (Lembretes 24h), Testes de Integração E2E e LGPD",
        "labels": ["backend", "sprint-4", "infra"],
        "body": """### Contexto
Garantir confiabilidade e automação temporal. Configuração do Celery Beat para disparar lembretes 24h e encerrar formulários após 5 dias. Auditoria de dados sensíveis LGPD.

### Checklist de Tarefas
- [ ] Configuração de Celery Worker e Celery Beat com Redis.
- [ ] Tarefas periódicas para lembretes de 24h e bloqueio de prazos de 5 dias.
- [ ] Comandos de terminal `manage.py` equivalentes para ambientes de teste.
- [ ] Auditoria de isolamento de dados conforme RNF 1.3 (LGPD).
- [ ] Bateria de testes automatizados de ponta a ponta.

### Critérios de Aceite
- Rotinas assíncronas executam pontualmente sem falhas.
- Testes cobrem o ciclo mensal completo de ponta a ponta."""
    },
    {
        "sprint_index": 3,
        "title": "Issue #S4-FE-03: [Frontend] Testes de Usabilidade Mobile, Feedback Offline/Carregamento e Homologação Final",
        "labels": ["frontend", "sprint-4"],
        "body": """### Contexto
Polimento geral de interface, validação com voluntários reais em dispositivos móveis e testes de carga/responsividade para entrega do MVP.

### Checklist de Tarefas
- [ ] Testes práticos em smartphones Android e iOS reais.
- [ ] Validação de estados de carregamento (skeletons e spinners).
- [ ] Tratamento amigável de perdas de conexão.
- [ ] Auditoria de acessibilidade e contraste (WCAG).
- [ ] Roteiro de homologação assistida do piloto.

### Critérios de Aceite
- Aplicação fluida, sem erros de console e responsiva em telas móveis.
- MVP pronto para uso em produção no Santuário."""
    },
    {
        "sprint_index": 3,
        "title": "Issue #S4-BE-04: [Backend] Termo LGPD Vigente, Aceite pelo Titular, Reaceite e Revogação com Anonimização",
        "labels": ["backend", "sprint-4", "lgpd", "api"],
        "body": """### Casos de Uso
U.C 1.1 (Cadastrar), U.C 1.5 (Desativar), U.C 6.1 (Responder Disponibilidade), RNF 1.3

### Contexto
Participar de uma pastoral revela convicção religiosa, que é dado pessoal sensível (LGPD, art. 5º, II e art. 11); a base legal é o consentimento específico e destacado do titular (ou do responsável, no caso de menor). O consentimento precisa ser dado pelo próprio titular e o controlador precisa conseguir provar qual texto foi aceito. Para isso, os termos ficam guardados no banco com a data de publicação e a pessoa guarda só a data do seu aceite: o termo que ela aceitou é o que estava vigente nessa data. Quando um termo novo é publicado, todos precisam aceitar de novo e ficam bloqueados até aceitar.

### Modelo (diagrama de classes)
- Nova entidade `TermoLgpd` (`dataPublicacao`, `arquivo` PDF). Publicada pelo Admin; nunca é editada nem apagada depois de publicada (um termo novo substitui o anterior). O vigente é o de maior `dataPublicacao` já alcançada.
- `Pessoa.dataConsentimentoLgpd` (já existe). A pessoa tem aceite vigente quando essa data é igual ou posterior à publicação do termo vigente.

### Cadastro (já feito na S1-BE-03)
o cadastro de membro não tem campo de LGPD; `data_consentimento_lgpd` nasce vazia. O Coordenador não aceita nada pelo membro, só o termo dele mesmo, no login.

### Contrato de API
- `GET /api/termo-lgpd/vigente/` (público) → `{"id": 2, "data_publicacao": "2026-11-01T00:00:00Z", "url": "/api/termo-lgpd/vigente/arquivo/"}`
- `GET /api/termo-lgpd/vigente/arquivo/` (público) → PDF do termo vigente
- Publicação de termo novo: pelo Django Admin (só perfil Administrador), com upload do PDF.
- Login (`POST /api/auth/login/`): o objeto `user` passa a trazer `precisa_aceitar_termo: true|false`.
- `POST /api/auth/aceitar-termo/` (usuário logado) → grava a data na `Pessoa` do usuário. Enquanto houver termo pendente, as demais rotas autenticadas respondem 403 com `{"code": "termo_pendente"}`.
- `GET /api/public/disponibilidade/{token}/` passa a trazer `precisa_aceitar_termo` e o link do termo vigente.
- `POST /api/public/termo/{token}/aceitar/` → grava a data no membro e, se ele for menor, também no responsável (que aceita pelo menor). Enquanto não aceitar, `POST /api/public/disponibilidade/{token}/` responde 403.
- `POST /api/membros/{id}/revogar-consentimento/` (Admin, a pedido do titular pelo canal de contato do termo) → desativa e anonimiza o membro.

### Anonimização na revogação
nome passa a "Membro removido #id", telefone vazio, data de nascimento e data do consentimento apagadas (ou substituídas por valor neutro), `ativo = false`. O responsável é anonimizado também, se não estiver ligado a outro membro. Escalas e disponibilidades passadas continuam no banco, apontando para o registro anonimizado, para não quebrar relatórios.

### Bloqueio
quem não tem aceite vigente não recebe convocação, não pode ser escalado (nem à força) e não envia disponibilidade.

### Checklist de Tarefas
- [ ] Criar a entidade `TermoLgpd` com upload do PDF no Django Admin (arquivo no disco da VM, servido só pela rota do termo vigente).
- [ ] Regra "aceite vigente" reutilizável (ex.: `pessoa_tem_aceite_vigente(pessoa)`).
- [ ] Aceite e reaceite no login e no Magic Link, com bloqueio enquanto pendente.
- [ ] Revogação com anonimização, exclusiva do Admin.
- [ ] Excluir pessoas sem aceite vigente da coleta, da escalação e dos disparos de WhatsApp.
- [ ] Testes automatizados de cada regra acima.

### Critérios de Aceite
- Publicar um termo novo faz todas as pessoas voltarem a precisar aceitar, sem mexer em nenhum outro registro.
- Membro recém-cadastrado só fica com `data_consentimento_lgpd` preenchida depois de aceitar no Magic Link.
- Para um menor, o aceite no Magic Link grava a data no membro e no responsável.
- Com termo pendente, o usuário logado recebe 403 `termo_pendente` e o Magic Link não aceita disponibilidade.
- Após a revogação, nenhum dado pessoal do membro aparece na API, e as escalas passadas continuam íntegras.
- Dado o aceite de uma pessoa, é possível saber qual PDF ela aceitou."""
    },
    {
        "sprint_index": 3,
        "title": "Issue #S4-FE-04: [Frontend] Termo de Consentimento LGPD: PDF, Aceite no Magic Link e no Login",
        "labels": ["frontend", "sprint-4", "lgpd"],
        "body": """### Casos de Uso
U.C 1.1 (Cadastrar), U.C 6.1 (Responder Disponibilidade), RNF 1.3

### Contexto
O termo LGPD é um único PDF, publicado pelo Admin (#S4-BE-04). Ninguém assina nem envia arquivo: o próprio titular aceita, e o sistema guarda a data. Membro e responsável aceitam na página do Magic Link; Coordenador, Pároco e Admin aceitam, cada um por si, num modal logo após o login. O cadastro de membro não tem nada de LGPD. Quando um termo novo é publicado, o aceite é pedido de novo e a pessoa fica bloqueada até aceitar.

### Checklist de Tarefas
- [ ] Redigir o texto do termo com a paróquia e gerar o PDF. O texto precisa ter: aviso em destaque de que a participação na pastoral revela convicção religiosa (dado sensível); finalidades (escalas e avisos); quem acessa os dados; compartilhamento com o WhatsApp (Meta) e com a hospedagem (Oracle); por quanto tempo os dados ficam guardados; direitos do titular (acesso, correção, eliminação, revogação); canal de contato da paróquia para exercer esses direitos.
- [ ] Publicar o PDF pelo Django Admin (#S4-BE-04).
- [ ] Página do Magic Link: antes do formulário de disponibilidade, tela de aceite com o botão "Ler o termo" e checkbox próprio e destacado; para menor, o texto deixa claro que é o responsável quem aceita.
- [ ] Modal de aceite logo após o login, sem como fechar até aceitar (ou sair).
- [ ] Botões "Ver termo" do perfil e da homologação abrindo o PDF vigente.

### Critérios de Aceite
- O titular (ou o responsável) consegue ler o PDF e aceitar pelo celular, no Magic Link.
- Com termo pendente, o formulário de disponibilidade e o sistema administrativo ficam bloqueados até o aceite.
- O texto do termo foi aprovado pela paróquia."""
    }
]


def github_api_request(url, token, data=None, method="GET"):
    headers = {
        "Authorization": f"Bearer {token}",
        "Accept": "application/vnd.github+json",
        "User-Agent": "Paroquia-Em-Rede-Setup-Script",
        "X-GitHub-Api-Version": "2022-11-28"
    }
    
    payload = None
    if data is not None:
        payload = json.dumps(data).encode("utf-8")
        headers["Content-Type"] = "application/json"
        
    req = urllib.request.Request(url, data=payload, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req) as resp:
            content = resp.read().decode("utf-8")
            if content:
                return json.loads(content), resp.status
            return None, resp.status
    except urllib.error.HTTPError as e:
        err_body = e.read().decode("utf-8")
        try:
            err_json = json.loads(err_body)
        except Exception:
            err_json = {"raw": err_body}
        return err_json, e.code


def main():
    parser = argparse.ArgumentParser(description="Criar Sprints e Issues no GitHub")
    parser.add_argument("--token", default=os.environ.get("GITHUB_TOKEN"), help="GitHub Personal Access Token")
    parser.add_argument("--repo", default=DEFAULT_REPO, help="Repositório no formato dono/repo")
    args = parser.parse_args()

    token = args.token
    if not token:
        print("\n❌ ERRO: GitHub Token não informado!")
        print("Você deve fornecer o token via argumento ou variável de ambiente:")
        print("    python3 scripts/sync_github_sprints.py --token <SEU_TOKEN>")
        print("    OU")
        print("    export GITHUB_TOKEN='ghp_...' && python3 scripts/sync_github_sprints.py\n")
        print("Como gerar o token:")
        print("1. Acesse: https://github.com/settings/tokens")
        print("2. Clique em 'Generate new token (classic)'")
        print("3. Marque os escopos: 'repo' (acesso total) e 'project'")
        print("4. Copie o token e execute o comando acima.\n")
        sys.exit(1)

    repo = args.repo
    print(f"\n🚀 Iniciando sincronização no repositório: {repo}")

    # 1. Validar usuário autenticado
    user_data, status = github_api_request("https://api.github.com/user", token)
    if status != 200:
        print(f"❌ Falha de autenticação ({status}): {user_data.get('message', 'Token inválido')}")
        sys.exit(1)
    print(f"✅ Autenticado com sucesso como: @{user_data.get('login')}")

    # 2. Criar ou sincronizar Labels
    print("\n🏷️  Sincronizando Labels...")
    for label in LABELS:
        url = f"https://api.github.com/repos/{repo}/labels"
        data, status = github_api_request(url, token, data=label, method="POST")
        if status in (200, 201):
            print(f"  + Label criada: {label['name']}")
        elif status == 422:  # Já existe
            # Opcional: atualizar cor/descrição
            update_url = f"https://api.github.com/repos/{repo}/labels/{label['name']}"
            github_api_request(update_url, token, data=label, method="PATCH")
            print(f"  = Label existente (atualizada): {label['name']}")
        else:
            print(f"  ⚠️  Erro na label {label['name']}: {data}")

    # 3. Criar ou obter Milestones (Sprints)
    print("\n🏃 Sincronizando Milestones (Sprints)...")
    existing_milestones, status = github_api_request(f"https://api.github.com/repos/{repo}/milestones?state=all", token)
    milestone_map = {}
    if isinstance(existing_milestones, list):
        for m in existing_milestones:
            milestone_map[m["title"]] = m["number"]

    sprint_milestone_numbers = []
    for milestone in MILESTONES:
        m_title = milestone["title"]
        if m_title in milestone_map:
            m_number = milestone_map[m_title]
            print(f"  = Milestone existente: #{m_number} - {m_title}")
            sprint_milestone_numbers.append(m_number)
        else:
            url = f"https://api.github.com/repos/{repo}/milestones"
            data, status = github_api_request(url, token, data=milestone, method="POST")
            if status in (200, 201):
                m_number = data["number"]
                print(f"  + Milestone criada: #{m_number} - {m_title}")
                sprint_milestone_numbers.append(m_number)
            else:
                print(f"  ❌ Erro ao criar milestone {m_title}: {data}")
                sprint_milestone_numbers.append(None)

    # 4. Obter issues já existentes para não duplicar
    print("\n📋 Verificando issues existentes no repositório...")
    existing_issues_titles = set()
    page = 1
    while True:
        url = f"https://api.github.com/repos/{repo}/issues?state=all&per_page=100&page={page}"
        issues_batch, status = github_api_request(url, token)
        if not issues_batch or not isinstance(issues_batch, list):
            break
        for iss in issues_batch:
            existing_issues_titles.add(iss["title"].strip())
        if len(issues_batch) < 100:
            break
        page += 1
    print(f"  ℹ️  {len(existing_issues_titles)} issues já encontradas no repositório.")

    # 5. Criar Issues
    print("\n📝 Criando Issues de Backend e Frontend...")
    created_count = 0
    skipped_count = 0

    for issue in ISSUES:
        title = issue["title"]
        if title in existing_issues_titles:
            print(f"  ⏭️  Ignorando (já existe): {title}")
            skipped_count += 1
            continue

        sprint_idx = issue["sprint_index"]
        milestone_number = sprint_milestone_numbers[sprint_idx] if sprint_idx < len(sprint_milestone_numbers) else None

        payload = {
            "title": title,
            "body": issue["body"],
            "labels": issue["labels"]
        }
        if milestone_number:
            payload["milestone"] = milestone_number

        url = f"https://api.github.com/repos/{repo}/issues"
        data, status = github_api_request(url, token, data=payload, method="POST")
        if status in (200, 201):
            print(f"  ✅ Issue criada (#{data['number']}): {title}")
            created_count += 1
        else:
            print(f"  ❌ Falha ao criar '{title}': {data}")

    print("\n" + "=" * 60)
    print(f"🎉 Sincronização concluída com sucesso!")
    print(f"• Issues criadas: {created_count}")
    print(f"• Issues já existentes: {skipped_count}")
    print(f"• Total mapeado: {len(ISSUES)}")
    print(f"• Repositório: https://github.com/{repo}/issues")
    print(f"• Milestones (Sprints): https://github.com/{repo}/milestones")
    print("=" * 60 + "\n")


if __name__ == "__main__":
    main()
