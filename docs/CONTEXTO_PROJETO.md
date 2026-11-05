# Contexto do projeto

Retrato atual do Paróquia em Rede: visão, stack, decisões de arquitetura, o que está
pronto e o que falta. Regras de domínio ficam em [REGRAS_NEGOCIO.md](REGRAS_NEGOCIO.md),
e o modelo de dados, no [diagrama de classes](diagramas/administrativo.plantuml).
O [índice da documentação](README.md) explica o papel de cada fonte.

**Última revisão:** 05/11/2026, sobre o commit `d06b996` da `develop`, incorporado nesta branch.

Este documento descreve o que existe no código. Em caso de conflito, confira o código
e os testes, registre a divergência e atualize este arquivo. O levantamento original
de requisitos continua em [contexto.md](contexto.md) e no
[PRD](PRD-Paroquia-Em-Rede.md).

## 1. Visão

O Paróquia em Rede informatiza o ciclo mensal de escalas litúrgicas do Santuário Nossa
Senhora de Fátima. Antes do sistema, a escala consumia cerca de 24 horas de trabalho
voluntário por mês, com coleta em Google Forms, montagem manual e PDF por WhatsApp.

O sistema cobre:

- cadastro de membros com LGPD, incluindo menores com responsável legal;
- calendário mensal de missas, gerado a partir de uma grade semanal;
- coleta de disponibilidade por link no WhatsApp, sem login para o membro;
- geração da escala por rodízio e ajustes manuais;
- homologação pelo Pároco e envio de avisos aos convocados.

O piloto atende Coroinhas e Acólitos, mas o catálogo de pastorais é cadastrável.
É o Projeto Integrador de Sistemas de Informação da UNITINS (segundo semestre de 2026),
desenvolvido por uma equipe de cinco pessoas em dois squads, backend e frontend.

### Quem usa

| Público | Acesso | Uso principal |
| --- | --- | --- |
| Administrador | Login | Funções, mensagens, WhatsApp e operação do ciclo |
| Pároco | Login | Calendário, homologação de cadastros, publicação da escala |
| Coordenador | Login | Membros e montagem da escala da própria pastoral |
| Membro ou responsável | Link assinado, sem login | Disponibilidade, ciência e aceite LGPD |

## 2. Stack

| Parte | Tecnologias | Local |
| --- | --- | --- |
| API | Python 3.12, Django 5.2, DRF, SimpleJWT, drf-spectacular | `backend/` |
| Tarefas | Celery 5 (worker e Beat), Redis 7 | `backend/administrativo/tasks.py` |
| Banco | PostgreSQL 16 | `backend/docker-compose.yml` (dev) |
| PDF | ReportLab | `backend/administrativo/services/pdf.py` |
| Interface | Angular 22 standalone e zoneless, TypeScript 6, Material, Tailwind 4, Node 24 | `frontend/` |
| Testes | Django test e pytest; Vitest; Playwright com axe | `backend/tests/`, `frontend/e2e/` |
| Mensagens | WhatsApp pela Evolution API; e-mail por SMTP | `backend/administrativo/services/` |
| Produção | Docker Compose em VM Azure, Caddy, gunicorn, PostgreSQL gerenciado, Cloudflare Pages | `deploy/` |

## 3. Estrutura do repositório

| Caminho | Conteúdo |
| --- | --- |
| `backend/administrativo/` | Único app de domínio: modelos, views, serializers, serviços e tarefas |
| `backend/config/` | Settings por variáveis de ambiente, URLs e Celery |
| `backend/tests/` | Testes `api/` e `unit/`, com etiquetas por issue |
| `frontend/src/app/core/` | Sessão, guards, permissões, layout e clientes da API |
| `frontend/src/app/features/` | Uma pasta por área, com rotas carregadas sob demanda |
| `frontend/e2e/` | Suítes mock, HTTP interceptado, real e visual |
| `deploy/` | Compose de produção, Caddyfile e roteiro de deploy |
| `scripts/` | Automação de issues e pareamento do WhatsApp |
| `docs/` | Requisitos, casos de uso, contratos, design e estes documentos |

## 4. Decisões arquiteturais

| Decisão | Motivo ou consequência | Onde ver |
| --- | --- | --- |
| Monorepo com API REST e SPA separadas | Backend e frontend avançam em paralelo por contrato | `backend/`, `frontend/` |
| Um único app Django de domínio | O domínio é pequeno e muito interligado | `backend/administrativo/` |
| `Pessoa` separada de `Usuario` | Membro não tem login; os IDs não são intercambiáveis | `models.py` |
| Herança multitabela em `Pessoa` | `Membro` e `Responsavel` compartilham dados pessoais e a anonimização | `models.py` |
| Sem perfil `MEMBRO` | Membros agem só por links assinados | `services/magic_link.py` |
| Tokens por `django.core.signing`, sem tabela | Cada finalidade tem salt próprio; a assinatura é a credencial, e o conteúdo não é segredo | `services/magic_link.py` |
| `EscalaMes` único por ano e mês | O status é do mês inteiro: o envio de um Coordenador encerra a montagem para todas as pastorais | `backend/NOTAS-DESENVOLVIMENTO.md` |
| Bloqueio de linha em `EscalaMes` | Serializa calendário, montagem e publicação | `calendario_views.py` |
| Bloqueio otimista por `version` | Cada gravação confere a versão lida; a colisão vira 409 `conflito_versao` | `DefaultEntity._do_update` |
| Envios após o commit | Operação revertida não gera mensagem | `transaction.on_commit` |
| Cliente de WhatsApp atrás de uma interface | `console` em desenvolvimento e `evolution` em produção; testes usam um falso | `services/whatsapp.py` |
| Rotinas no Celery Beat | Encerram coletas, enviam lembretes, anonimizam e vigiam o WhatsApp | `config/settings.py` |
| Textos de WhatsApp editáveis | O padrão fica no código e a alteração, em `ModeloMensagem` | `services/mensagens.py` |
| JWT com refresh rotativo e lista de bloqueio | Logout cancela o refresh no servidor | `config/settings.py` |
| Segundo fator por e-mail | Ligado por padrão fora de `DEBUG`; o código fica só no cache, como hash | `mfa.py` |
| Erros em `{"detail", "code"}` | Formato único para a interface | `excecoes.py` |
| Modo mock do frontend | O mesmo código é o protótipo público, sem fallback para mock em erro da API | `frontend/src/environments/` |
| Frontend só reflete permissões | A autorização definitiva é da API | `core/auth/permissions.ts` |

### Ambientes e publicação

| Destino | Origem | Gatilho |
| --- | --- | --- |
| Protótipo público (GitHub Pages, modo mock) | `develop` | Push em `frontend/**` |
| Frontend (Cloudflare Pages) | `master` | Push |
| API e serviços na VM Azure | `master` | Push em `backend/**` ou `deploy/**` |

O CI de backend e frontend roda em PRs e pushes para `develop` e `master`. No backend,
só as etiquetas de `backend/tests/issues-entregues.txt` bloqueiam o merge.

## 5. Estado atual

### Entregue no código

| Área | Situação | Requisito |
| --- | --- | --- |
| Autenticação | Login, segundo fator, refresh, logout, recuperação e definição de senha | RF 2, RNF 1.3 |
| Perfis | Promoção e rebaixamento de Coordenador | RF 2 |
| Pastorais e funções | Catálogo de pastorais e funções por pastoral | RF 9 para funções; API de pastorais |
| Membros | Cadastro, edição, homologação, desativação, reativação, listagem e aviso | RF 1 |
| LGPD | Aceite por link e no primeiro acesso, reenvio, revogação e anonimização | RF 1 |
| Calendário | Mês, grade semanal, geração de missas, missas manuais e homologação | RF 3, RF 4 |
| Calendário litúrgico | Importação anual `.ics` pelo Administrador, prévia, reimportação e seleção de celebrações nas missas | RF 9, UC 9.3 |
| Coleta | Abertura, link público, edição até o prazo e encerramento automático | RF 6 |
| Escala | Prévia por rodízio, algoritmo FIFO, ajuste manual, funções, envio ao Pároco e publicação | RF 5, RF 6 |
| Exclusões do mês | `excluir-escala` e `excluir-missas` | RF 5 |
| Última hora | Missa, convocação direta e ciência por link | RF 4, RF 7 |
| Notificações | Coleta, convocação, PDF da escala, lembrete da véspera e LGPD | RF 7 |
| Painel e PDF | Indicadores operacionais e PDF geral, por pastoral e individual | RF 8 e UC 5.5 |
| Configurações | Tela do Administrador para calendário litúrgico, funções e mensagens | RF 9 |
| WhatsApp | Vigia de conexão, aviso por e-mail e reconexão por QR Code | RF 9, UC 9.4 |
| Deploy | Compose de produção, Caddy e workflow de deploy | RNF |

### Evidência de validação

Os números abaixo são resultados registrados nas notas de cada área; não foram
reexecutados nesta revisão. **Nenhuma suíte foi executada para produzir este documento.**

| Suíte | Último resultado registrado | Fonte |
| --- | --- | --- |
| Backend | 364 testes aprovados (registro de 04/11/2026) | `backend/NOTAS-DESENVOLVIMENTO.md` |
| Frontend unitário | 241 testes aprovados | `frontend/NOTAS-DESENVOLVIMENTO.md` |
| E2E real | 14 cenários e 75 baselines | `frontend/NOTAS-DESENVOLVIMENTO.md` |
| E2E mock e HTTP | 60 e 27 cenários | `frontend/NOTAS-DESENVOLVIMENTO.md` |

Não há evidência no repositório de entrega real pelo WhatsApp, de carga de produção ou
da validação piloto com usuários. Ter deploy configurado não comprova o sistema em uso.

## 6. Pendências

O levantamento de 04/11/2026 não encontrou issues abertas. O estado atual do GitHub
não foi reconferido nesta revisão local; os itens abaixo são pendências documentadas.

### Decisões do mantenedor

Os limites atuais de proteção contra formulário desatualizado, aceite administrativo
e entrega de mensagens estão em [REGRAS_NEGOCIO.md, seção 12](REGRAS_NEGOCIO.md#12-limites-atuais).
Qualquer evolução desses controles exige uma tarefa própria; esta revisão só corrige documentação.

### Funcionalidades fora do MVP

| Item | Situação |
| --- | --- |
| Relatórios e assiduidade (RF 8 do planejamento original) | Não implementados; o painel entrega só indicadores operacionais |
| Tela pública "Minhas escalas" | Não implementada |
| `TermoLgpd` versionado e reaceite | Não implementados; issues #44 e #45 fechadas como "não planejadas" |
| Contexto litúrgico por API externa | Sem consulta automática a API externa; o contexto litúrgico é importado por `.ics`. Issues #51 e #52 fechadas como "não planejadas" |
| Rota para `ConfiguracaoTipoMissa` | Não existe; a configuração é feita fora da API |
| Tela para gravar pastorais | Não existe; o frontend só lê o catálogo, gravado pela API, pelo Django Admin ou por `criar_pastorais` |

### Qualidade e operação

| Item | Detalhe |
| --- | --- |
| Fidelidade visual | Alcance e pendências da comparação com o protótipo em `frontend/e2e/visual/README.md` |
| Garantia de entrega | Não há outbox nem reenvio automático; só o lembrete tenta de novo depois de falha |
| Validação piloto | Sem registro de homologação com usuários reais |
| Regressão completa | Registrar novos resultados das suítes após as últimas entregas |
| Planejamento histórico | Sprints, histórias e levantamento preservam requisitos originais; não são evidência de entrega |
| Diagrama de classes | `docs/diagramas/administrativo.plantuml` concentra o modelo implementado, com campos, relações e restrições |
| Checklist de produção | `deploy/README.md` cita `CHECKLIST-PRODUCAO.md`, que é ignorado pelo Git e não acompanha o repositório |

## 7. Como manter este documento

Atualize este arquivo no mesmo trabalho que:

- entregar ou retirar uma funcionalidade (seções 5 e 6);
- mudar stack, deploy ou uma decisão de arquitetura (seções 2 a 4);
- produzir novos resultados de validação (seção 5);
- resolver ou descobrir uma pendência (seção 6).

Ao revisar, atualize a data e o commit do início do arquivo. Registre apenas o que
foi conferido, e separe sempre o que foi planejado do que foi entregue.
