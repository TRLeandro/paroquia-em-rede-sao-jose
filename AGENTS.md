# Orientações para agentes

Vale para todo o repositório. `backend/AGENTS.md` e `frontend/AGENTS.md` acrescentam
o que é específico de cada área e não repetem o que está aqui.

## 1. Objetivo do projeto

Paróquia em Rede informatiza o ciclo mensal de escalas litúrgicas do Santuário
Nossa Senhora de Fátima: cadastro de membros com LGPD, calendário de missas, coleta
de disponibilidade por link no WhatsApp, geração da escala por rodízio, homologação
pelo Pároco e avisos aos convocados. O piloto atende Coroinhas e Acólitos, mas o
catálogo de pastorais é cadastrável.

É o Projeto Integrador de Sistemas de Informação da UNITINS. O desenvolvimento é
incremental, por issues e sprints; o planejamento não significa funcionalidade entregue.

## 2. Stack e arquitetura

| Parte | Tecnologias | Local |
| --- | --- | --- |
| API | Python 3.12, Django 5.2, DRF, SimpleJWT, Celery, Redis | `backend/` |
| Banco | PostgreSQL 16 | `backend/docker-compose.yml` (dev) |
| Interface | Angular 22 standalone e zoneless, Material, Tailwind 4, Node 24 | `frontend/` |
| Mensagens | WhatsApp pela Evolution API; e-mail por SMTP | `backend/administrativo/services/` |
| Produção | Docker Compose em VM Azure, Caddy; frontend no Cloudflare Pages | `deploy/` |

O frontend consome a API REST em `/api/`. O protótipo público é o próprio frontend
em modo mock, publicado no GitHub Pages a partir da `develop`. O deploy do backend
parte da `master`. Automação de issues fica em `scripts/`.

## 3. Regras de negócio

Não altere estes comportamentos sem aprovação do mantenedor. Mudança aprovada exige
atualização coordenada de API, consumidor, contrato e testes.

**Perfis e acesso**

- `Pessoa` e `Usuario` são entidades distintas, e seus IDs não são intercambiáveis.
- Os perfis de login são `PAROCO`, `ADMINISTRADOR` e `COORDENADOR`, combináveis.
  Não existe perfil `MEMBRO`: membros agem só por links assinados.
- A permissão varia por ação. O Coordenador fica restrito à própria pastoral.
- Só o Administrador grava pastorais. Pároco e Administrador gerem perfis; ninguém
  altera o próprio perfil, e o Administrador não é promovível.

**Membros e LGPD**

- Menores de 18 anos exigem responsável (nome, telefone e data de nascimento); adultos,
  telefone próprio. Mensagens individuais de menores vão ao responsável.
- Aprovação do cadastro (`status_aprovacao`) e situação (`ativo`) são independentes.
- O cadastro administrativo não registra consentimento. O aceite vem do membro ou
  responsável pelo link `/l/:token`; Pároco e Coordenador aceitam no primeiro acesso,
  e o Administrador é isento.
- Só membro ativo, aprovado e com aceite entra em coleta, escala e convocação.
- A anonimização apaga os dados pessoais e preserva o histórico de escalas.

**Ciclo mensal**

- `EscalaMes` é único por ano e mês, compartilhado pelas pastorais.
- Calendário: `EM_ELABORACAO` → `HOMOLOGADO`. Escala: `RASCUNHO` → `EM_COLETA` →
  `EM_MONTAGEM` → `AGUARDANDO_PAROCO` → `PUBLICADA`.
- Pároco e Administrador criam e homologam o calendário, gerem missas e horários,
  abrem a coleta, convocam a última hora e publicam, inclusive direto de `EM_MONTAGEM`.
  O Coordenador monta e consulta a própria pastoral e envia ao Pároco; nunca publica.
- Calendário homologado trava as operações comuns de missas; depois disso, só a
  convocação de última hora acrescenta missas.
- O rodízio considera as escalações acumuladas e desempata por ordem de resposta
  (FIFO). A adição manual pode ultrapassar as vagas, mas exige membro apto.
- Ciência existe só na convocação de última hora, em `Disponibilidade.data_resposta`.
- Função já usada em escalas é arquivada, não apagada. Pastoral com vínculos ou
  histórico não é excluída.

**Consistência**

- Edições concorrentes retornam 409 `conflito_versao`.
- Envios externos ligados a uma gravação acontecem após o commit.

## 4. Convenções de código

- Domínio, mensagens, documentação e commits em português. Termos técnicos do
  framework seguem o padrão dele.
- Commits no padrão `tipo(escopo): descrição`, por exemplo `feat(backend): ...`.
- Branches `feat/...`, `fix/...` ou as criadas pela issue (`N-issue-...`); o destino
  habitual dos PRs é `develop`.
- Dados de testes, fixtures e mocks são sempre fictícios.
- Convenções de cada linguagem estão nos `AGENTS.md` de área.

## 5. Testes e validação

Siga os comandos dos `AGENTS.md` de cada área e os workflows em `.github/workflows/`.
Execute verificações proporcionais à mudança e informe o que foi executado e o que
não pôde ser validado.

Uma mudança está pronta quando atende aos critérios da issue, tem testes da regra
alterada e não enfraquece testes existentes. Alteração de contrato também exige o
documento em `docs/contracts/` atualizado.

Para alterações apenas de documentação, confira links, caminhos, comandos e
`git diff --check`; não é necessário executar toda a aplicação.

## 6. Fontes de verdade

| Assunto | Fonte |
| --- | --- |
| Visão, arquitetura, estado atual e pendências | `docs/CONTEXTO_PROJETO.md` |
| Regras de domínio consolidadas | `docs/REGRAS_NEGOCIO.md` |
| Modelo de dados implementado | `docs/modelo.plantuml` |
| Requisitos levantados | `docs/contexto.md`, `docs/PRD-Paroquia-Em-Rede.md` |
| Regras e fluxos detalhados | `docs/casos-de-uso/`, `docs/historias-de-usuario/`, `docs/sprints/` |
| Modelo conceitual histórico | `docs/diagramas/administrativo.plantuml` |
| Autenticação e perfis | `docs/contracts/frontend-auth.md` |
| Outros contratos | `docs/contracts/` |
| Decisões do MVP | `backend/NOTAS-MVP.md`, `frontend/NOTAS-MVP.md` |
| Telas | `docs/design/README.md`, `docs/design/DESIGN.md`, `docs/design/PRODUCT.md` |
| Segurança | `SECURITY.md` |
| Revisão por Codex | `docs/codex-review.md` |

Consulte `docs/CONTEXTO_PROJETO.md`, `docs/REGRAS_NEGOCIO.md` e `docs/modelo.plantuml`
antes de qualquer nova implementação, e mantenha-os sincronizados no mesmo trabalho
que alterar o que eles descrevem:

| Mudança | Arquivo a atualizar |
| --- | --- |
| Regra, fluxo, status, permissão, validação ou código de erro | `docs/REGRAS_NEGOCIO.md` |
| Entidade, campo, tipo, restrição, relacionamento ou migration | `docs/modelo.plantuml` e, se afetar regras, `docs/REGRAS_NEGOCIO.md` |
| Funcionalidade entregue ou retirada, pendência, stack, deploy ou decisão de arquitetura | `docs/CONTEXTO_PROJETO.md` |

Há documentos históricos e conflitos de requisitos. Confira as decisões atuais, o
código e os testes da área; registre divergências sem inventar uma regra nova nem
tratar o comportamento existente como prova de que ele está correto.

Divergências conhecidas:

- `backend/NOTAS-MVP.md` substitui os contratos históricos das sprints 2–4 nos pontos
  que lista, como a escala única por mês e o prazo por `fim_coleta` em vez de 5 dias.
- As `NOTAS-MVP.md` dizem que publicar exige `AGUARDANDO_PAROCO`; o código também aceita
  `EM_MONTAGEM`, porque Pároco e Administrador montam a escala.
- `docs/contracts/calendario-liturgico.md` descreve as rotas antigas `/api/calendarios/`;
  a API atual usa `escalas-mes/`.
- `docs/contexto.md` diz que não há funções na escala; `FuncaoPastoral` foi entregue depois.
- `docs/contracts/frontend-auth.md` descreve o logout como apenas local e omite o segundo
  fator; o código cancela o refresh em `/auth/logout/` e tem `/auth/login/codigo/`.
- `backend/tests/README.md` descreve a suíte inicial, anterior ao backend.
- As divergências entre as regras da seção 3 e o código, ainda sem decisão, estão na
  seção 12 de `docs/REGRAS_NEGOCIO.md`.

## 7. Segurança e limites

Consulte `SECURITY.md` para os limites de confiança e cuidados com os dados.

- O sistema trata dados pessoais, inclusive de menores. Use dados fictícios e limite
  respostas, logs e mensagens ao necessário para a operação autorizada.
- Não leia, copie nem publique `.env`, senhas, tokens, chaves ou cópias do banco.
- Toda entrada do cliente é não confiável; autorização e validação ocorrem na API.
- Não dispare mensagens reais de WhatsApp ou e-mail, nem use banco ou credenciais
  de produção, em testes e desenvolvimento.

Ações proibidas sem autorização explícita do usuário para aquela ação:

- Commit, push, PR, comentário, review ou qualquer alteração de issues, configurações
  e outro estado do GitHub. A autorização para editar arquivos locais não autoriza
  commit nem publicação.
- Merge, deploy ou acesso à VM e aos serviços de produção.
- Limpeza de banco, remoção de volumes e outras ações destrutivas.

## 8. Fluxo de trabalho

Antes de implementar:

1. Leia o contrato da issue, as regras da seção 3 e os testes da área.
2. Consulte `docs/CONTEXTO_PROJETO.md`, `docs/REGRAS_NEGOCIO.md`, `docs/modelo.plantuml`
   e as demais fontes da seção 6, e registre conflitos encontrados.
3. Se a mudança alterar uma regra de negócio ou um contrato HTTP sem decisão registrada,
   pergunte ao mantenedor antes de seguir.

Ao implementar e testar:

4. Prepare as alterações localmente e preserve alterações de terceiros.
5. Mantenha a mudança no escopo da issue e valide conforme a seção 5.
6. Em mudança de domínio, altere de forma coordenada modelo e migration, API, frontend,
   mock, contrato e testes.

Ao concluir:

7. Atualize `docs/CONTEXTO_PROJETO.md`, `docs/REGRAS_NEGOCIO.md` e `docs/modelo.plantuml`
   sempre que o domínio, o modelo de dados ou o progresso do projeto mudarem, conforme
   a seção 6.
8. Informe o que mudou, o que foi validado e o que ficou pendente. O mantenedor
   prefere fazer pessoalmente o envio após analisar as mudanças.

Uma solicitação explícita de review no GitHub autoriza publicar o resultado desse
review naquele PR; não autoriza enviar correções ou fazer merge.

## 9. Skills e ferramentas aplicáveis

O repositório não versiona skills próprias. Use o procedimento equivalente do seu
agente, quando existir:

| Situação | Procedimento |
| --- | --- |
| Revisar diff ou PR | Revisão de código, seguindo as `Code Review Rules` abaixo |
| Mudança em autenticação, permissões, tokens ou dados pessoais | Revisão de segurança, com `SECURITY.md` |
| Limpar código já funcional, sem mudar comportamento | Simplificação |
| Confirmar comportamento na aplicação real | Execução local com dados fictícios |
| Tela nova ou mudança visual | Skills de design e acessibilidade, subordinadas a `docs/design/DESIGN.md` |

Revisões por Codex são manuais e seguem `docs/codex-review.md`.

Os scripts `sync_github_sprints.py`, `vincular_testes_issues.py` e
`vincular_prototipo_issues.py` alteram o GitHub, e `evolution_parear.py` conecta o
WhatsApp real: execute-os só com autorização explícita.

## Code Review Rules

### Atendimento à issue

- Quando houver issue vinculada, leia seus requisitos, critérios de aceite e decisões
  relevantes e compare cada critério com o diff. Aponte critérios não implementados
  ou implementados incorretamente, além de regressões. Não considere um checkbox
  marcado ou a descrição do PR como prova de funcionamento.
- Se a issue não estiver acessível ou houver vínculos ambíguos, declare a limitação.
  Sem issue vinculada, dispense a avaliação de aceite e mantenha a revisão de defeitos.
- Diferencie evidência de leitura do código de teste executado. A revisão rápida
  não comprova execução integral, integração real ou funcionamento em produção.

### Contratos e dados

- Aponte alterações de contrato HTTP que quebrem consumidores existentes, incluindo
  nomes de campos, formatos, perfis e códigos de erro. Caminho seguro: manter
  compatibilidade ou atualizar de forma coordenada API, consumidor, contrato e testes.
- Aponte novas exposições de dados pessoais, credenciais ou tokens em código,
  logs, artefatos e protótipos. Use dados fictícios e limite as respostas ao necessário
  para a operação autorizada; veja `SECURITY.md`.

### Evidência e escopo

- Revise os problemas introduzidos ou agravados pelo diff, com cenário concreto,
  impacto e localização precisa. Escreva em português e priorize defeitos funcionais,
  segurança, perda de dados e regressões; deixe formatação e lint para o CI.
- Não cobre funcionalidades de sprints futuras em PRs que não as implementam.
  Diferencie falha nova de limitação existente e conflito de requisito documentado.
  Não afirme que testes passaram sem evidência de execução.
