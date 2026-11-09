# Backend

> **Gestão de acessos implementada localmente.** Contas comuns usam permissões e alcances por ação; a raiz única é mantida pelo terminal. Consulte as [regras](../docs/REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo) e o [contrato](../docs/contracts/frontend-auth.md). Resultados históricos não comprovam validação do estado atual.

Complementa o `AGENTS.md` da raiz, que aponta as regras de domínio e define os limites e o
fluxo geral. Os comandos abaixo partem de `backend/`, com o ambiente virtual ativo.

## 1. Objetivo

API REST que concentra autenticação, autorização, regras de negócio, rotinas
agendadas e envio de mensagens. É a autoridade final sobre permissões e dados.

## 2. Stack e arquitetura

Python 3.12 (CI), Django 5.2, Django REST Framework, SimpleJWT, drf-spectacular,
PostgreSQL 16, Celery, Redis e ReportLab. Há um único app de domínio.

| Local | Conteúdo |
| --- | --- |
| `config/` | Settings por variáveis de ambiente, URLs, Celery |
| `administrativo/models.py` | Modelo de domínio; `DefaultEntity` traz auditoria e `version` |
| `administrativo/views.py`, `serializers.py` | Autenticação, pessoas, pastorais e membros |
| `administrativo/calendario_views.py`, `calendario_serializers.py` | Ciclo mensal, calendário litúrgico, missas, escala, funções, mensagens, rotas públicas e painel |
| `administrativo/lgpd.py`, `mfa.py` | Aceite LGPD e segundo fator por e-mail |
| `administrativo/autenticacao.py`, `sessoes.py`, `seguranca_conta.py`, `protecao_login.py` | Cookies, CSRF, sessões revogáveis, inatividade, confirmação recente e limites de falhas |
| `administrativo/acessos_views.py`, `coordenacoes_views.py`, `pessoas_membros.py` | Gestão completa, delegação por modelos e seleção de Pessoa para Membro |
| `administrativo/whatsapp_views.py` | Estado e reconexão do WhatsApp |
| `administrativo/permissions.py` | Permissões DRF por ação, alcance e objeto |
| `administrativo/excecoes.py` | Formato de erro e conversão de `ConflitoDeVersao` em HTTP 409 |
| `administrativo/services/` | Calendário litúrgico, escala, grade, Magic Link, mensagens, WhatsApp, PDF e anonimização |
| `administrativo/tasks.py` | Tarefas Celery e rotinas do Beat |
| `administrativo/management/commands/` | Comandos operacionais e `seed_dev` |
| `tests/` | Testes `api/` e `unit/`, com etiquetas por issue e regra |

## 3. Regras de negócio

As regras de domínio estão em `../docs/REGRAS_NEGOCIO.md`. Aqui, elas são
impostas no servidor:

- Autorização por ação e por objeto, inclusive em listagens, filtros e na pastoral
  de destino de uma edição. Filtro explícito de outra pastoral retorna 403.
- Operações de calendário e montagem bloqueiam a linha de `EscalaMes` em transação.
- Tokens públicos usam `django.core.signing`, com finalidade própria. A assinatura é
  a credencial, e o conteúdo não é segredo.
- `data_consentimento_lgpd` é somente leitura no cadastro e nasce vazia.

Decisões detalhadas de domínio estão em `NOTAS-DESENVOLVIMENTO.md`.

## 4. Convenções de código

- Ruff com linha de 140 colunas e regras `E`, `F`, `I`, `W`; migrations ficam fora do lint.
- Nomes de domínio em português (`Escalacao`, `tratar_excecao`).
- Novos modelos herdam `DefaultEntity`. Regras com lógica vão em `services/`, e as
  views ficam responsáveis por HTTP, permissão e transação.
- Erros seguem `{"detail": "...", "code": "..."}`. As listas do ciclo mensal são
  arrays JSON, sem paginação.
- Datas de resposta usam `America/Sao_Paulo` com offset; horários semanais, `HH:MM`.
- Envios externos usam `transaction.on_commit`.
- Configuração nova entra por variável de ambiente e em `.env.example`, com valor
  fictício; a de produção vai em `../deploy/.env.example`.
- Migrations novas preservam dados. `0008` é irreversível de propósito.

## 5. Testes e validação

Instale com `pip install -r requirements-dev.txt`. Os serviços locais sobem com
`podman compose up -d db redis` (ou `docker compose`), usando um `.env` copiado de
`.env.example`. Nunca use banco de produção nos testes.

```bash
ruff check .
python manage.py makemigrations --check --dry-run
python manage.py test tests --tag=s1-be-03
```

Substitua a etiqueta pela issue afetada. Execute também os testes das funcionalidades
entregues que possam sofrer regressão; a lista atual está em
`tests/issues-entregues.txt`. O workflow `../.github/workflows/backend-ci.yml`
seleciona essas etiquetas como verificação obrigatória. A suíte completa
(`python manage.py test tests`) é informativa no CI.

Testes sem etiqueta dessa lista não bloqueiam o merge. Todo teste novo precisa de
`@issue(...)` com a etiqueta da issue ou da funcionalidade. Para que seus testes
sejam obrigatórios no CI, a etiqueta precisa constar em `tests/issues-entregues.txt`.
Não presuma que `api` seja obrigatória: ela não consta na lista atual. Para rodar
um arquivo específico, use o módulo:

```bash
python manage.py test tests.api.test_pastorais
```

Ao alterar serializers ou rotas, valide o schema:

```bash
python manage.py spectacular --validate --fail-on-warn --file /tmp/paroquia-schema.yaml
```

Não remova etiquetas nem enfraqueça testes para esconder uma regressão. Ao entregar
uma nova issue, inclua sua etiqueta na lista após validar os testes correspondentes.

`tests/interfaces.py` e `tests/fabricas.py` concentram adaptações de nomes e modelos.
`tests/base.py` traz `BaseAPITest`, `WhatsAppFalso` e a etiqueta `issue()`. Consulte
`tests/README.md` para a organização da suíte e os testes atuais para exemplos.

O CI usa `MFA_EMAIL=false`, `WHATSAPP_BACKEND=console` e `CELERY_TASK_ALWAYS_EAGER=true`.

## 6. Fontes de verdade

- `NOTAS-DESENVOLVIMENTO.md`: contrato entregue e decisões de domínio do MVP.
- `../docs/contracts/`: contratos consumidos pelo frontend.
- `../docs/diagramas/administrativo.plantuml`: diagrama único do modelo implementado.
- `/api/schema/` e `/api/docs/`: schema gerado, quando `API_DOCS` estiver ligado.
- `tests/issues-entregues.txt`: issues com testes obrigatórios no CI.

## 7. Segurança e limites

- Mantenha segredos em variáveis de ambiente; nunca os versione nem os registre em log.
- Em desenvolvimento, use `WHATSAPP_BACKEND=console` e o e-mail no console.
- Mantenha testes sem disparos reais de mensagens; use `WhatsAppFalso`.
- `seed_dev` é só para desenvolvimento e exige `DJANGO_DEBUG=true`.
- `enviar_links_lgpd` envia mensagens reais conforme o backend configurado; prefira
  `--simular` e só execute o envio com autorização.
- `anonimizar_vencidos` e `services/anonimizacao.py` apagam dados pessoais de forma
  definitiva. Não os execute fora de testes sem autorização.
- Migrations que apaguem dados exigem estratégia de preservação e aprovação.

## 8. Fluxo de trabalho

1. Leia a issue, o caso de uso, `NOTAS-DESENVOLVIMENTO.md` e os testes da área;
   apresente a avaliação de impacto exigida pelo `AGENTS.md` da raiz.
2. Escreva ou ajuste primeiro o teste da regra, incluindo o caso de outra pastoral
   quando houver escopo por pastoral.
3. Ao alterar o domínio, gere a migration e confira a preservação dos dados existentes.
4. Ao alterar rota, campo, perfil ou código de erro, atualize o contrato e avise que
   o frontend, inclusive os mocks, precisa acompanhar.
5. Atualize os documentos afetados na mesma tarefa, conforme o `AGENTS.md` da raiz.
6. Valide conforme a seção 5 e informe o que não foi executado.

## 9. Skills e ferramentas aplicáveis

| Situação | Ferramenta |
| --- | --- |
| Dados locais fictícios | `python manage.py seed_dev` |
| Consultar a API | Swagger em `/api/docs/` com o servidor local |
| Conferir rotinas | Comandos `encerrar_coletas` e `enviar_lembretes`, só com `WHATSAPP_BACKEND=console` |
| Mudança em auth, tokens, permissões ou LGPD | Revisão de segurança, com `../SECURITY.md` |
| Revisar diff ou PR | Revisão de código, seguindo as regras abaixo e as da raiz |

## Code Review Rules

### Autorização e contratos

- Validar cada ação e seu alcance no servidor, incluindo filtros, objetos, agregações e pastoral de destino. Não autorizar por nome de grupo ou perfil antigo; modelos são cópias sem herança. Conferir o catálogo das regras e testar outra pastoral.
- Pessoa e Usuario continuam distintos; preservar IDs e uma conta opcional por Pessoa. Proteger raiz em todos os caminhos web, inclusive Django Admin e Pessoa vinculada. Conta comum pode existir sem Membro e sem permissões.
- Adaptar as verificações antigas de perfis, atividade e sessão coordenadamente com migrations, contratos, frontend, mocks e testes. Não manter perfis antigos como fallback permissivo e manter a documentação sincronizada.

### Membros e efeitos persistentes

- Preserve a validação de menores de 18 anos com responsável (nome, telefone e
  data de nascimento); adultos precisam do próprio telefone. Avisos individuais de
  menores vão para o responsável. No cadastro, `data_consentimento_lgpd` é somente
  leitura e nasce vazia: o aceite é feito pelo membro/responsável no link de LGPD.
  Não exija nem simule esse aceite no cadastro administrativo.
- Aponte novas migrations ou rotinas que apaguem dados sem estratégia explícita de
  preservação e aplicação. A limpeza histórica de dados de teste na migration 0003
  não autoriza novas limpezas. Preserve transações, a detecção de conflito de versão
  e a resposta 409 onde já aplicáveis; evite atualizações que contornem esse controle.
  Envios externos ligados a uma gravação devem acontecer após seu commit, para não
  comunicar operações revertidas. Mantenha testes sem disparos reais de mensagens.
