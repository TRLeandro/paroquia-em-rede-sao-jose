# Contexto do projeto

Monitoramento externo preparado localmente em 07/11/2026: saúde API/PostgreSQL,
controle de IP e Basic Auth no Caddy, sem cache e com testes locais. Configuração
de UptimeRobot/Cloudflare e implantação em produção permanecem pendentes.
Procedimento no [deploy](../deploy/README.md#monitoramento-externo--desenvolvimento-primeiro)
e contrato em [monitoramento](contracts/monitoramento.md).

Retrato atual do Paróquia em Rede: visão, stack, decisões de arquitetura, o que está
pronto e o que falta. Regras de domínio ficam em [REGRAS_NEGOCIO.md](REGRAS_NEGOCIO.md),
e o modelo de dados, no [diagrama de classes](diagramas/administrativo.plantuml).
O [índice da documentação](README.md) explica o papel de cada fonte.

**Última revisão documental:** 05/11/2026, branch `feat/usuarios-grupos-permissoes`, base `e0b0cb2`.

> Gestão de usuários, permissões e modelos de grupo implementada localmente em 06/11/2026. A migração ainda precisa ser aplicada no ambiente do mantenedor; esta tarefa não alterou produção.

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

### Quem usa — modelo aprovado

| Público | Acesso | Uso |
| --- | --- | --- |
| Raiz | Login; manutenção pelo terminal | Recuperação e acesso total permanente |
| Contas comuns | Login | Ações e alcances por permissão, sem papéis fixos |
| Membro ou responsável sem conta | Link assinado | Disponibilidade, ciência e LGPD |

Párocos e coordenadores continuam sendo pessoas da organização, mas seus títulos não concedem acesso no novo modelo. Pessoa pode ter conta sem ser membro. Detalhes e catálogo em [REGRAS_NEGOCIO.md, seção 2](REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo).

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

## 4. Arquitetura existente e evolução aprovada

| Decisão | Motivo ou consequência | Onde ver |
| --- | --- | --- |
| Monorepo com API REST e SPA separadas | Backend e frontend avançam em paralelo por contrato | `backend/`, `frontend/` |
| Um único app Django de domínio | O domínio é pequeno e muito interligado | `backend/administrativo/` |
| `Pessoa` separada de `Usuario` | Membro não tem login; os IDs não são intercambiáveis | `models.py` |
| Herança multitabela em `Pessoa` | `Membro` e `Responsavel` compartilham dados pessoais e a anonimização | `models.py` |
| Sem perfil `MEMBRO` | Membros agem só por links assinados | `services/magic_link.py` |
| Tokens por `django.core.signing`, sem tabela | Cada finalidade tem salt próprio; a assinatura é a credencial, e o conteúdo não é segredo | `services/magic_link.py` |
| `EscalaMes` único por ano e mês | O status é do mês inteiro: o envio para aprovação encerra a montagem para todas as pastorais | `backend/NOTAS-DESENVOLVIMENTO.md` |
| Bloqueio de linha em `EscalaMes` | Serializa calendário, montagem e publicação | `calendario_views.py` |
| Bloqueio otimista por `version` | Cada gravação confere a versão lida; a colisão vira 409 `conflito_versao` | `DefaultEntity._do_update` |
| Envios após o commit | Operação revertida não gera mensagem | `transaction.on_commit` |
| Cliente de WhatsApp atrás de uma interface | `console` em desenvolvimento e `evolution` em produção; testes usam um falso | `services/whatsapp.py` |
| Rotinas no Celery Beat | Encerram coletas, enviam lembretes, anonimizam e vigiam o WhatsApp | `config/settings.py` |
| Textos de WhatsApp editáveis | O padrão fica no código e a alteração, em `ModeloMensagem` | `services/mensagens.py` |
| JWT com refresh rotativo e lista de bloqueio | Logout cancela o refresh no servidor | `config/settings.py` |
| Segundo fator por e-mail | Ligado por padrão fora de `DEBUG`; o código fica só no cache, como hash; reenvio após 60 s (até 3) e navegador lembrado por `MFA_DISPOSITIVO_HORAS` (padrão 24 h) | `mfa.py` |
| Erros em `{"detail", "code"}` | Formato único para a interface | `excecoes.py` |
| Modo mock do frontend | O mesmo código é o protótipo público, sem fallback para mock em erro da API | `frontend/src/environments/` |
| Frontend só reflete permissões | A autorização definitiva é da API | `core/auth/permissions.ts` |

### Gestão de acessos entregue

- Contas comuns com permissões por ação e alcance, sem perfis fixos ou pastoral única.
- Raiz única, oculta da gestão e mantida pelo terminal, com acesso atual e futuro.
- Cadastro independente de Membro, atividade própria, exclusão preservando Pessoa e revogação em sessão aberta.
- Modelos sem herança, cópia integral com prévia assinada e validação de versões.
- Navegação com Usuários e grupos entre Missas e Configurações.
- Membro nasce aprovado quando o autor pode homologar naquela pastoral; alertas de WhatsApp usam a permissão de reconectar.
- Catálogo de 55 capacidades e dependências no backend; autorização definitiva na API.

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
| Autenticação | Login, segundo fator (com reenvio e navegador lembrado), refresh, logout, recuperação e definição de senha; troca de senha ou e-mail, desativação e exclusão encerram as sessões | RF 2, RNF 1.3 |
| Perfis | Contas, concessões e modelos de grupo | RF 2 |
| Pastorais e funções | Catálogo de pastorais e funções por pastoral | RF 9 para funções; API de pastorais |
| Membros | Cadastro, edição, homologação, desativação, reativação, listagem e aviso | RF 1 |
| LGPD | Aceite por link e no primeiro acesso, reenvio, revogação e anonimização | RF 1 |
| Calendário | Mês, grade semanal, geração de missas, missas manuais e homologação | RF 3, RF 4 |
| Calendário litúrgico | Importação anual `.ics` com permissão específica, prévia, reimportação e seleção de celebrações nas missas | RF 9, UC 9.3 |
| Coleta | Abertura, link público, edição até o prazo e encerramento automático | RF 6 |
| Escala | Prévia por rodízio, algoritmo FIFO, ajuste manual, funções, envio para aprovação e publicação | RF 5, RF 6 |
| Exclusões do mês | `excluir-escala` e `excluir-missas` | RF 5 |
| Última hora | Missa, convocação direta e ciência por link | RF 4, RF 7 |
| Notificações | Coleta, convocação, PDF da escala, lembrete da véspera e LGPD | RF 7 |
| Painel e PDF | Indicadores operacionais e PDF geral, por pastoral e individual | RF 8 e UC 5.5 |
| Configurações | Tela filtrada por permissões para calendário litúrgico, funções e mensagens | RF 9 |
| WhatsApp | Vigia de conexão, aviso por e-mail e reconexão por QR Code | RF 9, UC 9.4 |
| Deploy | Compose de produção, Caddy e workflow de deploy | RNF |

### Evidência de validação

Validação desta implementação em 06/11/2026: 371 testes backend aprovados; esquema OpenAPI validado sem avisos e nenhuma migration pendente de geração. E2E de usuários e grupos: dois cenários mock (desktop/celular) e um cenário com API real aprovados. As suítes legadas completas de E2E não foram reexecutadas. Resultados unitários frontend e build são registrados nas notas da área.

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
| Gestão de pastorais | Já existe na tela Configurações após o merge de CRUD; adaptar ações para permissões granulares |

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

Em 06/11/2026, por decisão do mantenedor, Permitir tudo passou a selecionar Todas as pastorais nas ações por pastoral, ainda sem gravar antes de Salvar. O botão Aplicar grupo mantém prévia e confirmação com rótulo abreviado.

A gestão de grupos exibe a contagem de contas cujo último modelo aplicado é aquele grupo, por referência histórica de ID. A migration 0019 acrescenta a referência anulável sem herança de autorização; não foi aplicada a produção.

## Gestão simplificada de coordenadores, 06/11/2026

Implementada localmente em Membros: capacidade coordenacoes.gerenciar (sem pastoral desde a 0023), janela de nomeações e configuração de vários modelos autorizados pelo gestor de acessos. Nomeações são cópias independentes; a autorização efetiva une acessos diretos e cópias. A retirada preserva conta e demais origens. Ações globais autorizadas continuam globais e são mostradas na prévia. Conta nova recebe convite de senha após confirmação e commit. Mocks usam dados fictícios e não enviam e-mail real.

Migration 0020 cria ConfiguracaoCoordenacao e NomeacaoCoordenacao e cadastra a nova capacidade, negada por padrão. Não cria modelos ou nomeações iniciais nem converte perfis antigos. A migration 0020 foi aplicada no banco local de desenvolvimento após verificar que era a única pendente. Nenhum modelo, nomeação ou concessão foi criado automaticamente; produção não foi acessada. Detalhes em regras 2.8, contrato frontend-auth e UC 2.6.

### Generalização para Usuários em Membros

O atalho Coordenadores passa a Usuários, sem o redirecionamento Usuários e grupos no cabeçalho de Membros. A janela permite concessões simplificadas a membros e a Pessoas sem vínculo de Membro, incluindo cadastro de nova Pessoa/conta somente após confirmação. O escopo de pastoral continua na concessão, não cria filiação de Membro para funcionários. A migration 0021 atualiza apenas o rótulo da capacidade; códigos técnicos, políticas e concessões existentes são mantidos. A gestão administrativa completa permanece no menu próprio.


Novo usuário da gestão administrativa também seleciona modelo no diálogo padronizado e cria conta com cópia atômica das permissões e registro do último modelo aplicado. Não altera modelos de dados nem exige migration.


Editar dados do usuário na gestão completa inclui nome, nascimento, telefone e e-mail, carregados do detalhe autorizado. API e mock mantêm o vínculo com Pessoa; a API reutiliza a validação de Membro quando aplicável e confere versão pessoal. Modelo no cadastro administrativo é opcional; na gestão simplificada em Membros continua obrigatório. Sem nova entidade ou migration.


A janela Usuários em Membros foi reorganizada em três abas, com Novo usuário e ajuda no cabeçalho. A listagem reúne os alcances retornados pela API e permite busca por nome. A pastoral sai do filtro e permanece na concessão e configuração de modelos. Sem mudança de endpoints ou modelo de dados.


Revisão de 06/11/2026 (substitui o fluxo anterior por pastoral): a janela Usuários em Membros não solicita nem exibe pastoral. Configurar modelos libera uma lista geral; operadores podem aplicar qualquer modelo autorizado, com cópia exata de seus alcances, inclusive fora das pastorais do operador. Configuração exige gestão completa; modelos administrativos continuam bloqueados. Migration 0022 preserva concessões antigas e inicia a lista geral vazia, para liberação explícita pelo administrador. Ver regras 2.8 e contrato frontend-auth para o fluxo atual.


Revisão de segurança de 07/11/2026: edição de responsáveis na gestão de contas exige edição em todas as pastorais dos membros vinculados; colisão concorrente de e-mail devolve validação e reverte a edição inteira. Critérios de candidatos simplificados consolidados nas [regras 2.8](REGRAS_NEGOCIO.md#28-gestão-simplificada-de-usuários-em-membros). Sem alteração de entidades ou migrations.
