# Paróquia em Rede: Sistema de Gestão de Pastorais

**Paróquia em Rede** é uma plataforma web moderna, segura e responsiva projetada para informatizar o ciclo de escalas litúrgicas do Santuário Nossa Senhora de Fátima. O sistema facilita a vida dos coordenadores, voluntários e do pároco, automatizando a coleta de disponibilidade, geração de escalas e os avisos de convocação, eliminando horas de trabalho manual.

Atualmente em fase piloto, o projeto atende inicialmente as pastorais dos **Coroinhas** e **Acólitos**.

## Documentação

Consulte o [índice da documentação](docs/README.md) para localizar as regras vigentes,
contratos da API, casos de uso, diagrama de classes e instruções para agentes.
O planejamento histórico está identificado separadamente nesse índice.

## O Problema
Atualmente, a elaboração da escala mensal consome cerca de 24 horas de esforço voluntário por mês, dependendo fortemente de processos manuais (Google Forms para coleta, montagem manual e PDF via WhatsApp). Esse processo é suscetível a erros, sobreposição de horários e dificulta o acompanhamento da assiduidade e reposição de faltas.

## Principais Funcionalidades

- **Cadastro de membros com LGPD:** menores com responsável legal; homologação de cadastros por permissão e alcance; aceite do termo por link no WhatsApp; desativar, desligar (anonimização após 90 dias) e revogar consentimento.
- **Calendário de missas:** horários semanais, "Gerar missas do mês", missa avulsa e homologação do calendário. O **calendário litúrgico** do ano é importado (`.ics`) e define o nome e a cor das missas, com celebração escolhida por missa ou personalizada.
- **Coleta de disponibilidade por link (Magic Link):** o membro responde pelo celular, sem senha, até o prazo definido.
- **Escala automática:** prévia por rodízio (quem serviu menos primeiro) ou FIFO, com ajustes manuais e **funções** por servidor (ex.: Turíbulo).
- **Aprovação:** montagem e publicação por permissões; envio para aprovação global, sem obrigar pessoas distintas.
- **WhatsApp (Evolution API):** link de disponibilidade, PDF individual da escala publicada, lembrete da véspera e convocação de **missa de última hora** com confirmação de ciência. Os textos das mensagens são editáveis.
- **Painel geral** e **PDF da escala** no formato da escala impressa da paróquia.
- **Login com segundo fator** por código enviado ao e-mail.

## Usuários e grupos

**Implementado no código local.** A autorização por Pároco/Coordenador/Administrador foi substituída por contas comuns com permissões detalhadas e alcance por ação, mais uma raiz única protegida e mantida pelo terminal.

Grupos são modelos copiados para a conta, sem herança: aplicar exige prévia e substitui toda a configuração. A nova página fica entre Missas e Configurações. Membro/Responsável pode continuar sem conta, usando links públicos.

Regras, catálogo e limites: [REGRAS_NEGOCIO.md](docs/REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo). Modelo de dados: [diagrama](docs/diagramas/administrativo.plantuml). Contrato: [autenticação e acessos](docs/contracts/frontend-auth.md). Estado atual: [contexto](docs/CONTEXTO_PROJETO.md).

## Tecnologias e Arquitetura

- **Frontend:** Angular 22 (Standalone, Zoneless, Vitest), Angular Material M3 (tema personalizado conforme o [design system](docs/design/DESIGN.md)), TailwindCSS v4, com foco Mobile-First.
- **Backend:** Python com Django REST Framework.
- **Banco de Dados:** PostgreSQL 16+.
- **Fila e Background Jobs:** Celery & Redis 7+ para tarefas agendadas e disparos de mensagens.
- **Integração Externa:** Gateway WhatsApp (Evolution API / Baileys).
- **Hospedagem:** API em Docker Compose numa VM do Azure (Caddy, gunicorn, Celery, Redis, Evolution), PostgreSQL gerenciado no Azure e frontend no Cloudflare Pages.

### Executando o Frontend Localmente

O frontend está localizado no diretório `/frontend`.

```bash
# 1. Acesse o diretório do frontend
cd frontend

# 2. Instale as dependências (caso ainda não tenham sido instaladas)
npm ci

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


### Executando o Backend Localmente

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

# 5. Aplique as migrations, crie a raiz pelo terminal e inicie o servidor
python manage.py migrate
python manage.py criar_administrador
python manage.py runserver
```
A API estará disponível em `http://localhost:8000/` e a documentação Swagger em `http://localhost:8000/api/docs/`.

#### Testes
```bash
pytest -q                      # suíte inteira
pytest -q -m s1-be-01          # testes de uma issue
```
Mais detalhes em [`backend/tests/README.md`](backend/tests/README.md).

## Comandos de gerenciamento (backend)

Rodar dentro de `backend/` com o ambiente virtual ativo. Em produção, usar o container `api`:
`docker compose -f deploy/docker-compose.prod.yml --env-file deploy/.env exec api python manage.py <comando>`.

### Primeira configuração

Depois das migrations, crie a raiz com o comando abaixo. Contas comuns e modelos são configurados pela gestão de acessos, sem perfis predefinidos.

| Comando | O que faz |
|---|---|
| `python manage.py migrate` | Cria ou atualiza as tabelas do banco (inclui a lista de bloqueio do JWT). |
| `python manage.py criar_pastorais` | Cria Coroinhas e Acólitos, sem duplicar. |
| `python manage.py criar_pastorais "Ministros" "Leitores"` | Cria as pastorais informadas. |
| `python manage.py criar_administrador` | Cria a raiz única pelo terminal (pergunta nome, nascimento, telefone, e-mail e senha). Substitui o `createsuperuser`. |
| `python manage.py criar_administrador --redefinir` | Recupera a senha e reativa a raiz existente pelo terminal. |
| (pela tela) | Em Configurações, quem possui `liturgia.importar` importa o calendário litúrgico do ano (`.ics`). |
| `python manage.py seed_dev` | Cria pastorais, membros, responsáveis e horários fictícios com `DEBUG=true`; não cria contas, raiz ou modelos e não altera registros existentes. |

### Rotinas (já rodam sozinhas pelo Celery Beat)

| Comando | Tarefa automática | Frequência | O que faz |
|---|---|---|---|
| `python manage.py enviar_lembretes` | `enviar_lembretes_24h` | 10 min | Lembrete da véspera aos convocados. |
| `python manage.py encerrar_coletas` | `encerrar_coletas_expiradas` | 1 min | Encerra coletas que passaram do prazo. |
| `python manage.py anonimizar_vencidos` | `anonimizar_vencidos` | 1 min | Anonimiza desligados com o prazo da LGPD vencido. |
| (sem comando) | `vigiar_whatsapp` | 5 min | Confere a conexão e avisa contas ativas com `whatsapp.reconectar`, incluindo raiz. |

### LGPD

| Comando | O que faz |
|---|---|
| `python manage.py enviar_links_lgpd --simular` | Lista quem ainda não aceitou o termo, sem enviar nada. |
| `python manage.py enviar_links_lgpd` | Envia pelo WhatsApp o link do termo a quem ainda não aceitou. |
| `python manage.py enviar_links_lgpd --pastoral "Coroinhas" --intervalo 5` | Só uma pastoral, com 5 s entre envios (padrão 3 s, para não bloquear o número). |

### Scripts auxiliares (pasta `scripts/`, rodar da raiz)

| Script | O que faz |
|---|---|
| `python scripts/evolution_parear.py` | Cria a instância da Evolution e pareia o WhatsApp (código no celular ou `evolution-qrcode.png`). Lê o `backend/.env`. |

### Frontend (`frontend/`)

| Comando | O que faz |
|---|---|
| `npm start` | Servidor de desenvolvimento ligado à API local. |
| `npm run start:mock` | Roda com dados falsos, sem backend (modo protótipo). |
| `npm test -- --watch=false` | Testes unitários (Vitest). |
| `npm run lint` | Confere a formatação (Prettier). |
| `npm run test:e2e` | Build e testes E2E (mock e HTTP). |
| `npm run build:cloudflare` | Build de produção para o Cloudflare Pages. |

### Produção

Passo a passo do servidor em [`deploy/README.md`](deploy/README.md).

```bash
docker compose -f deploy/docker-compose.prod.yml --env-file deploy/.env up -d --build   # subir ou atualizar
docker compose -f deploy/docker-compose.prod.yml --env-file deploy/.env logs -f api      # ver logs
docker compose -f deploy/docker-compose.prod.yml --env-file deploy/.env ps               # status dos containers
```

## Contribuição, revisão e segurança

As orientações para agentes e revisores estão em [`AGENTS.md`](AGENTS.md), com
regras específicas em [`backend/AGENTS.md`](backend/AGENTS.md) e
[`frontend/AGENTS.md`](frontend/AGENTS.md). Consulte
[`docs/codex-review.md`](docs/codex-review.md) para configurar e usar a revisão
de PRs do Codex e [`SECURITY.md`](SECURITY.md) para reporte de vulnerabilidades
e contexto de segurança.

## Status do Projeto e Sprints
O projeto está sendo desenvolvido como requisito prático da disciplina de **Projeto Integrador** no curso de Sistemas de Informação da **UNITINS - Universidade Estadual do Tocantins** (segundo semestre letivo de 2026).

O MVP está implementado no repositório, com configuração para Azure e Cloudflare. O código local não comprova que as últimas mudanças foram implantadas. Documentação atual:
- [PRD](docs/PRD-Paroquia-Em-Rede.md) e [casos de uso](docs/casos-de-uso/) (RF 1 a RF 9)
- [Diagrama de classes](docs/diagramas/administrativo.plantuml) e [contratos da API](docs/contracts/)
- Notas [`backend/NOTAS-DESENVOLVIMENTO.md`](backend/NOTAS-DESENVOLVIMENTO.md) e [`frontend/NOTAS-DESENVOLVIMENTO.md`](frontend/NOTAS-DESENVOLVIMENTO.md)

O planejamento em sprints fica como **registro histórico**: [Visão Geral do Planejamento de Sprints](docs/sprints/visao-geral-sprints.md).

---
*Este documento é uma síntese baseada no PRD (Product Requirements Document).*
