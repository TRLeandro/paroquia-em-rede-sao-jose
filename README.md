# Paróquia em Rede — Sistema de Gestão de Pastorais

**Paróquia em Rede** é uma plataforma web moderna, segura e responsiva projetada para informatizar o ciclo de escalas litúrgicas do Santuário Nossa Senhora de Fátima. O sistema facilita a vida dos coordenadores, voluntários e do pároco, automatizando a coleta de disponibilidade, geração de escalas e os avisos de convocação, eliminando horas de trabalho manual.

Atualmente em fase piloto, o projeto atende inicialmente as pastorais dos **Coroinhas** e **Acólitos**.

## 🎯 O Problema
Atualmente, a elaboração da escala mensal consome cerca de 24 horas de esforço voluntário por mês, dependendo fortemente de processos manuais (Google Forms para coleta, montagem manual e PDF via WhatsApp). Esse processo é suscetível a erros, sobreposição de horários e dificulta o acompanhamento da assiduidade e reposição de faltas.

## ✨ Principais Funcionalidades

- **Cadastro de Membros com LGPD:** Suporte a membros menores de idade, exigindo registro obrigatório de responsável legal e termo de consentimento.
- **Validação e Comunicação via WhatsApp:** Envio automatizado de boas-vindas, formulários de disponibilidade, convocações e lembretes 24h antes da celebração.
- **Coleta Simplificada de Disponibilidade:** Envio de links seguros sem necessidade de senha (*Magic Link*), permitindo que voluntários informem seus horários de forma ágil pelo celular.
- **Geração de Calendário e Escala Automática:** Escala prévia baseada em algoritmo de rodízio (para garantir equilíbrio) e desempate por ordem cronológica (FIFO).
- **Homologação em Duas Etapas:** Permite ajustes e revisão pelos Coordenadores e aprovação final pelo Pároco.
- **Dashboard e Relatórios:** Exportação de escalas em PDF e visualização da assiduidade para o Pároco e Coordenadores.

## 👥 Perfis de Acesso (RBAC)

1. **Pároco (Administrador Global):** Visão de todas as pastorais, homologação de novos membros e aprovação oficial das escalas.
2. **Coordenador de Pastoral:** Gestão dos membros, edição do calendário litúrgico e elaboração da escala prévia da própria pastoral.
3. **Membro / Responsável:** Acesso público via link no WhatsApp para declarar disponibilidade e confirmar ciência da convocação.
4. **Admin de Sistema:** Gestão técnica, infraestrutura e monitoramento.

## 🛠 Tecnologias e Arquitetura

- **Frontend:** Angular 22 (Standalone, Zoneless, Vitest), Angular Material M3 (tema personalizado com as cores do Santuário: Azul-Marinho `#102F5D`, Dourado `#FDC204`, Verde `#057D36`), TailwindCSS v4, com foco Mobile-First.
- **Backend:** Python com Django REST Framework.
- **Banco de Dados:** PostgreSQL 16+.
- **Fila e Background Jobs:** Celery & Redis 7+ para tarefas assíncronas (geração de escalas e disparos de mensagens).
- **Integração Externa:** Gateway WhatsApp (Evolution API / Baileys).
- **Hospedagem:** Preparado para servidores Linux (Oracle Cloud Free Tier / VPS em Docker).

### 💻 Executando o Frontend Localmente

O frontend está localizado no diretório `/frontend`.

```bash
# 1. Acesse o diretório do frontend
cd frontend

# 2. Instale as dependências (caso ainda não tenham sido instaladas)
npm install

# 3. Inicie o servidor de desenvolvimento (com proxy configurado para http://localhost:8000)
npm start
# ou: npx ng serve
```
A aplicação estará disponível em `http://localhost:4200/`.

#### Testes Unitários
```bash
npm test -- --watch=false
# ou: npx ng test --watch=false
```

#### Build de Produção
```bash
npm run build
```


### 🐍 Executando o Backend Localmente

O backend está localizado no diretório `/backend` (Python 3.12, Django REST Framework e PostgreSQL 16 via Docker).

```bash
# 1. Acesse o diretório do backend
cd backend

# 2. Crie o arquivo de ambiente a partir do exemplo
cp .env.example .env          # no Windows: copy .env.example .env

# 3. Suba o PostgreSQL 16
docker compose up -d

# 4. Crie o ambiente virtual e instale as dependências
python -m venv .venv
.venv\Scripts\activate         # no Linux/macOS: source .venv/bin/activate
pip install -r requirements-dev.txt

# 5. Aplique as migrations e inicie o servidor
python manage.py migrate
python manage.py runserver
```
A API estará disponível em `http://localhost:8000/` e a documentação Swagger em `http://localhost:8000/api/docs/`.

#### Testes
```bash
python manage.py test tests --tag=s1-be-01     # testes de uma issue
python manage.py test tests                    # suíte inteira
```
Mais detalhes em [`backend/tests/README.md`](backend/tests/README.md).

## Contribuição, revisão e segurança

As orientações para agentes e revisores estão em [`AGENTS.md`](AGENTS.md), com
regras específicas em [`backend/AGENTS.md`](backend/AGENTS.md) e
[`frontend/AGENTS.md`](frontend/AGENTS.md). Consulte
[`docs/codex-review.md`](docs/codex-review.md) para configurar e usar a revisão
de PRs do Codex e [`SECURITY.md`](SECURITY.md) para reporte de vulnerabilidades
e contexto de segurança.

## 📅 Status do Projeto e Sprints
O projeto está sendo desenvolvido como requisito prático da disciplina de **Projeto Integrador** no curso de Sistemas de Informação da **UNITINS — Universidade Estadual do Tocantins** (segundo semestre letivo de 2026).

Consulte o planejamento de desenvolvimento dividido entre **Backend** e **Frontend**:
- 📋 [**Visão Geral do Planejamento de Sprints**](docs/sprints/visao-geral-sprints.md)
- 🏃 [**Sprint 1 — Fundação, Autenticação, Membros (LGPD) e Perfis RBAC**](docs/sprints/sprint-1.md)
- 🏃 [**Sprint 2 — Calendário Litúrgico e Gestão de Missas**](docs/sprints/sprint-2.md)
- 🏃 [**Sprint 3 — Disponibilidades (Magic Link) e Motor de Escalas**](docs/sprints/sprint-3.md)
- 🏃 [**Sprint 4 — Notificações WhatsApp, Relatórios/Dashboard e Homologação**](docs/sprints/sprint-4.md)

---
*Este documento é uma síntese baseada no PRD (Product Requirements Document).*
