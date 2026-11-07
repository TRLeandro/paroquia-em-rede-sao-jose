# Planejamento Geral de Sprints — Paróquia em Rede

> **Transição de acesso aprovada em 05/11/2026.** Menções abaixo a perfis fixos, promoção/rebaixamento, pastoral única ou aprovação pelo Pároco registram o sistema/planejamento anterior; não são requisitos do novo modelo. A referência atual é [usuários, permissões e modelos de grupo](../REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo). Implementação local concluída em 06/11/2026; comandos/resultados históricos abaixo não substituem as validações desta entrega.

> **Documento histórico.** Registra o planejamento original e não acompanha todas as decisões atuais (ex.: coleta com prazo livre em vez de 5 dias, sem relatórios de assiduidade, missa de última hora e perfis de acesso em pop-up, funções na escala, calendário litúrgico importado, hospedagem no Azure e Cloudflare). O comportamento vigente está no código, no [diagrama de classes](../diagramas/administrativo.plantuml), nos [contratos](../contracts/) e nas notas `backend/NOTAS-DESENVOLVIMENTO.md` e `frontend/NOTAS-DESENVOLVIMENTO.md`.

**Projeto:** Paróquia em Rede — Sistema de Gestão de Pastorais
**Instituição:** UNITINS — Universidade Estadual do Tocantins
**Fase:** Fase 3 — Desenvolvimento do Protótipo Funcional MVP (28/09/2026 a 25/10/2026)
**Metodologia:** Scrum Adaptado / Kanban com Sprints Semanais (Timeboxing de 1 semana)
**Equipe:** 5 Integrantes divididos em dois squads operacionais:
- 🛠️ **Equipe Backend:** Davi R. Suassuna ([@DaviRSuassuna](https://github.com/DaviRSuassuna)) e Rhuan Honorato ([@rhuan1234](https://github.com/rhuan1234))
- 🎨 **Equipe Frontend:** Leandro T. Rosendo ([@TRLeandro](https://github.com/TRLeandro)), José Guilherme S. Lira ([@oJoseguilherme](https://github.com/oJoseguilherme)) e Guilherme B. de S. Maia ([@Guilhermebarbosamaia](https://github.com/Guilhermebarbosamaia))
**Organização:** Estrutura Monorepo (`/backend` e `/frontend`).

---

## 1. Visão Geral das Sprints e Cronograma

O desenvolvimento foi estruturado em **4 Sprints de 1 semana**, cobrindo de forma progressiva e modular todos os Requisitos Funcionais (**RF 1 a RF 8**) e Não Funcionais estabelecidos no PRD.

| Sprint | Período | Foco Temático / Domínio | Requisitos Cobertos | Marco de Entrega (Milestone) |
| :---: | :---: | :--- | :--- | :--- |
| **Sprint 1** | 28/09 a 04/10/2026 | **Fundação, Autenticação, Usuários & Membros (LGPD) e Perfis RBAC** | RF 1 (UC 1.1–1.6), RF 2 (UC 2.1–2.2), RNF 1.3 | Autenticação funcional, controle de acesso Pároco/Coordenador/Admin e gestão completa de membros com consentimento LGPD. |
| **Sprint 2** | 05/10 a 11/10/2026 | **Calendário Litúrgico e Gestão de Missas** | RF 3 (UC 3.1–3.4), RF 4 (UC 4.1–4.6) | Calendário litúrgico mensal homologado pelo Pároco, geração automática da grade de missas e suporte a missas de última hora. |
| **Sprint 3** | 12/10 a 18/10/2026 | **Disponibilidades (Magic Link) e Motor de Escalas** | RF 5 (UC 5.1–5.6), RF 6 (UC 6.1–6.4), RNF 1.1, 1.2, 3.1 | Coleta pública por Magic Link no WhatsApp (5 dias de vigência), motor de alocação por rodízio/FIFO, escalação à força e ciclo de homologação. |
| **Sprint 4** | 19/10 a 25/10/2026 | **Notificações WhatsApp, Relatórios/Dashboard e Homologação Piloto** | RF 7 (UC 7.1–7.2), RF 8 (UC 8.1–8.2), RNF 2.1 | Disparos automáticos via gateway WhatsApp, confirmação de ciência, dashboard de assiduidade/déficits, exportação em PDF e validação piloto. |

---

## 2. Estratégia de Desenvolvimento Paralelo (Backend & Frontend)

Para garantir que as duas frentes desenvolvam simultaneamente sem bloqueios ou dependência de entrega prévia:

```mermaid
flowchart TD
    subgraph SPRINT_START["Início da Sprint (Dia 1)"]
        Spec["Contrato de API Definido nas Issues<br/>(Endpoints, Verbos, Payloads JSON e DTOs)"]
    end

    subgraph BACKEND_SQUAD["Equipe Backend (Django REST)"]
        BE_Model["1. Modelagem ORM e Migrations"]
        BE_Serializers["2. Serializers e Validações de Negócio"]
        BE_Views["3. Views / ViewSets e Regras RBAC"]
        BE_Tests["4. Testes Automatizados e drf-spectacular"]
    end

    subgraph FRONTEND_SQUAD["Equipe Frontend (Angular 17+)"]
        FE_Types["1. Interfaces TypeScript / DTOs"]
        FE_Mock["2. Mock Services (Dados em memória / assets)"]
        FE_Components["3. Componentes Mobile-First e Telas Tailwind"]
        FE_Integration["4. Troca do Mock pela API Real (HttpClient)"]
    end

    subgraph SPRINT_END["Fim da Sprint (Dia 6-7)"]
        Sync["Integração Ponta a Ponta, Code Review e Homologação"]
    end

    Spec --> BE_Model
    Spec --> FE_Types
    FE_Types --> FE_Mock
    FE_Mock --> FE_Components
    BE_Model --> BE_Serializers --> BE_Views --> BE_Tests
    BE_Tests --> Sync
    FE_Components --> FE_Integration --> Sync
```

### 2.1 Regras de Convivência e Contratos
1. **Contratos Documentados nas Issues:** Cada funcionalidade possui um par de issues vinculadas (`[Backend]` e `[Frontend]`) compartilhando a mesma especificação de endpoints (URLs, métodos HTTP, códigos de resposta e exemplos JSON).
2. **Desenvolvimento via Mocks no Angular:** O time de frontend inicia a implementação utilizando mock services que implementam a interface TypeScript do contrato, permitindo criar telas e fluxos antes mesmo do endpoint estar no ar.
3. **Documentação Viva no Swagger:** O backend utiliza `drf-spectacular` (`/api/docs/`), servindo como validador dinâmico do contrato conforme os endpoints forem finalizados.
4. **Isolamento de Diretórios:** O repositório possui raízes isoladas:
   - `/backend`: Projeto Django, apps, testes e configurações Celery/Redis.
   - `/frontend`: Aplicação Angular, componentes standalone, serviços e estilos Tailwind.

---

## 3. Matriz de Rastreabilidade (Requisitos vs Sprints)

| Requisito Funcional | Caso de Uso | Título do Caso de Uso | Sprint | Issue Backend | Issue Frontend |
| :--- | :--- | :--- | :---: | :---: | :---: |
| **RF 1** | U.C 1.1 | Cadastrar Usuários e Membros | Sprint 1 | #S1-BE-03 | #S1-FE-03 |
| **RF 1** | U.C 1.2 | Aprovar Cadastro de Usuários (Pároco) | Sprint 1 | #S1-BE-03 | #S1-FE-03 |
| **RF 1** | U.C 1.3 | Editar Usuários e Membros | Sprint 1 | #S1-BE-03 | #S1-FE-03 |
| **RF 1** | U.C 1.4 | Visualizar Usuários por Pastoral | Sprint 1 | #S1-BE-04 | #S1-FE-04 |
| **RF 1** | U.C 1.5 | Desativar Usuários e Membros | Sprint 1 | #S1-BE-03 | #S1-FE-03 |
| **RF 1** | U.C 1.6 | Enviar Aviso a Membro | Sprint 1 | #S1-BE-04 | #S1-FE-04 |
| **RF 2** | U.C 2.1 | Promover Perfil (Pároco $\rightarrow$ Coordenador) | Sprint 1 | #S1-BE-02 | #S1-FE-02 |
| **RF 2** | U.C 2.2 | Rebaixar Perfil | Sprint 1 | #S1-BE-02 | #S1-FE-02 |
| **RF 3** | U.C 3.1 | Criar Calendário de Celebrações | Sprint 2 | #S2-BE-01 | #S2-FE-01 |
| **RF 3** | U.C 3.2 | Editar Calendário de Celebrações | Sprint 2 | #S2-BE-01 | #S2-FE-01 |
| **RF 3** | U.C 3.3 | Visualizar Calendário de Celebrações | Sprint 2 | #S2-BE-01 | #S2-FE-01 |
| **RF 3** | U.C 3.4 | Excluir Calendário de Celebrações | Sprint 2 | #S2-BE-01 | #S2-FE-01 |
| **RF 4** | U.C 4.1 | Cadastrar Missas Automaticamente (Grade) | Sprint 2 | #S2-BE-02 | #S2-FE-02 |
| **RF 4** | U.C 4.2 | Cadastrar Missas Manualmente | Sprint 2 | #S2-BE-03 | #S2-FE-03 |
| **RF 4** | U.C 4.3 | Editar Missas | Sprint 2 | #S2-BE-03 | #S2-FE-03 |
| **RF 4** | U.C 4.4 | Visualizar Missas | Sprint 2 | #S2-BE-02, 03 | #S2-FE-02, 03 |
| **RF 4** | U.C 4.5 | Excluir Missas | Sprint 2 | #S2-BE-03 | #S2-FE-03 |
| **RF 4** | U.C 4.6 | Convocar para Missa de Última Hora | Sprint 2 | #S2-BE-03 | #S2-FE-03 |
| **RF 5** | U.C 5.1 | Cadastrar Escalas | Sprint 3 | #S3-BE-03 | #S3-FE-03 |
| **RF 5** | U.C 5.2 | Gerar Escala Prévia (Rodízio + FIFO) | Sprint 3 | #S3-BE-03 | #S3-FE-03 |
| **RF 5** | U.C 5.3 | Controle de Status da Escala (Rascunho / Publicada) | Sprint 3 | #S3-BE-03 | #S3-FE-03 |
| **RF 5** | U.C 5.4 | Homologar Escala (Pároco) | Sprint 3 | #S3-BE-03 | #S3-FE-03 |
| **RF 5** | U.C 5.5 | Visualizar Escalas | Sprint 3 | #S3-BE-03 | #S3-FE-03 |
| **RF 5** | U.C 5.6 | Excluir Escalas | Sprint 3 | #S3-BE-03 | #S3-FE-03 |
| **RF 6** | U.C 6.1 | Enviar Disponibilidades (Magic Link) | Sprint 3 | #S3-BE-01 | #S3-FE-01 |
| **RF 6** | U.C 6.2 | Receber Disponibilidades | Sprint 3 | #S3-BE-02 | #S3-FE-02 |
| **RF 6** | U.C 6.3 | Escalar à Força / Remover Membro | Sprint 3 | #S3-BE-02 | #S3-FE-02 |
| **RF 6** | U.C 6.4 | Editar Disponibilidades (Janela 5 dias) | Sprint 3 | #S3-BE-01 | #S3-FE-01 |
| **RF 7** | U.C 7.1 | Enviar Notificações (Convocações, Lembrete 24h) | Sprint 4 | #S4-BE-01 | #S4-FE-01 |
| **RF 7** | U.C 7.2 | Receber Notificações e Confirmar Ciência | Sprint 4 | #S4-BE-01 | #S4-FE-01 |
| **RF 8** | U.C 8.1 | Criar Relatórios (Equilíbrio, Membros, Lacunas) | Sprint 4 | #S4-BE-02 | #S4-FE-02 |
| **RF 8** | U.C 8.2 | Visualizar Relatórios e Dashboard Executivo | Sprint 4 | #S4-BE-02 | #S4-FE-02 |

---

## 4. Padrão de Nomenclatura de Branches e Commits

Para manter a organização entre as 2 frentes:
- **Branches de Feature:**
  - Backend: `feat/be-s<sprint>-<nome-curto>` (Ex: `feat/be-s1-auth-membros`)
  - Frontend: `feat/fe-s<sprint>-<nome-curto>` (Ex: `feat/fe-s1-membros-ui`)
- **Branches de Integração da Sprint:** `sprint-<numero>-integration`
- **Mensagens de Commit:** Padrão Conventional Commits:
  - `feat(backend): implementa modelo de membro com consentimento LGPD`
  - `feat(frontend): adiciona grid de disponibilidade mobile-first com mock`
  - `test(backend): adiciona testes de alocacao FIFO e rodizio`
  - `fix(frontend): ajusta mascara de telefone do responsavel`

### 4.1 Políticas de Proteção de Branch e Pull Request (Code Review)
As branches `develop` (padrão) e `master` contam com proteção obrigatória configurada no GitHub:
- **Revisão Obrigatória:** Todo Pull Request exige pelo menos uma aprovação (`required_approving_review_count = 1`) antes do merge.
- **Bloqueio de Auto-Aprovação de Commits:** Nem o autor do Pull Request nem o autor do commit mais recente podem aprovar o próprio PR (`require_last_push_approval = true`). A aprovação deve vir obrigatoriamente de outro membro da equipe.
- **Descarte de Aprovações Obsoletas:** Novos commits enviados para a branch do PR descartam automaticamente aprovações anteriores (`dismiss_stale_reviews = true`), exigindo nova revisão.

---

## 5. Critérios de Aceitação Gerais (Definition of Done — DoD)

Uma issue só é dada como concluída quando satisfaz:

### Para o Backend:
1. Migrations criadas e aplicadas sem erros em banco PostgreSQL.
2. Regras de RBAC estritamente aplicadas (Admin, Pároco, Coordenador com isolamento por pastoral, Membro anônimo via Magic Link isolado).
3. Testes unitários e de integração implementados (cobertura dos fluxos principais de negócio).
4. Endpoints documentados e visíveis na UI Swagger do `drf-spectacular`.
5. Tratamento de exceções e respostas padronizadas (`200/201/400/401/403/404/409`).

### Para o Frontend:
1. Design responsivo com abordagem **Mobile-First** (priorizando smartphones para voluntários e boa ergonomia desktop para coordenadores/pároco).
2. Formulários reativos com validações claras de campos obrigatórios, máscaras e mensagens de erro amigáveis.
3. Tratamento de estados visuais: carregamento (loading spinners/skeletons), erro de rede e lista vazia (*empty states*).
4. Integração real validada com os endpoints do backend.
5. Sem erros no console do navegador e código TypeScript estritamente tipado.
