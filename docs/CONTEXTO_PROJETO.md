# Contexto do projeto

Preferências de entrada revisadas localmente em 08/11/2026: dispensa de código por sete dias (opt-in), sessão mantida em até 12 horas e Lembrar meu e-mail independente. Logout exige senha no próximo login e preserva reconhecimento ainda válido. Sem nova migration, sem Google e sem alteração em produção. Detalhes no [contrato](contracts/frontend-auth.md#preferências-de-entrada).

Autenticação migrada localmente em 08/11/2026 para cookies HttpOnly, sessões revogáveis no servidor e CSRF. Migration aditiva 0024; login antigo precisa ser refeito. Sem implantação em produção. Ver [contrato](contracts/frontend-auth.md#autenticação-por-cookies-e-sessão-revogável).

Aviso de segurança de login implementado localmente em 08/11/2026: e-mail por autenticação concluída com IP, navegador resumido e horário de Brasília, sem geolocalização. Envio assíncrono após commit, sem alterar corpos HTTP ou modelos; SMTP e worker precisam estar configurados no ambiente. Detalhes no [contrato de autenticação](contracts/frontend-auth.md#aviso-de-login-por-e-mail). Produção não foi alterada.

Monitoramento externo preparado localmente em 07/11/2026: saúde API/PostgreSQL,
controle de IP e Basic Auth no Caddy, sem cache e com testes locais. Configuração
de UptimeRobot/Cloudflare e implantação em produção permanecem pendentes.
Procedimento no [deploy](../deploy/README.md#monitoramento-externo-desenvolvimento-primeiro)
e contrato em [monitoramento](contracts/monitoramento.md).

Retrato atual do Paróquia em Rede: visão, stack, decisões de arquitetura, o que está
pronto e o que falta. Regras de domínio ficam em [REGRAS_NEGOCIO.md](REGRAS_NEGOCIO.md),
e o modelo de dados, no [diagrama de classes](diagramas/administrativo.plantuml).
O [índice da documentação](README.md) explica o papel de cada fonte.

**Última revisão documental:** 29/12/2026, com base no código local da branch `feat/whatsapp-envio-manual` e nas alterações ainda não commitadas. Não comprova implantação em produção.

> Gestão de usuários, permissões e modelos de grupo implementada localmente em 06/11/2026. A aplicação das migrations depende do ambiente; esta revisão não consultou nem alterou bancos ou produção.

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
| Mensagens | WhatsApp (`manual` via links `wa.me`, Evolution API ou `console` em dev); e-mail por SMTP | `backend/administrativo/services/` |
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
| `Pessoa` separada de `Usuario` | Membro pode ter conta opcional; IDs de Pessoa e Usuario não são intercambiáveis | `models.py` |
| Herança multitabela em `Pessoa` | `Membro` e `Responsavel` compartilham dados pessoais e a anonimização | `models.py` |
| Sem perfil `MEMBRO` | Links públicos funcionam sem conta; conta opcional usa permissões próprias | `services/magic_link.py` |
| Tokens por `django.core.signing`, sem tabela | Cada finalidade tem salt próprio; a assinatura é a credencial, e o conteúdo não é segredo | `services/magic_link.py` |
| `EscalaMes` único por ano e mês | O status é do mês inteiro: o envio para aprovação encerra a montagem para todas as pastorais | `backend/NOTAS-DESENVOLVIMENTO.md` |
| Bloqueio de linha em `EscalaMes` | Serializa calendário, montagem e publicação | `calendario_views.py` |
| Bloqueio otimista por `version` | Cada gravação confere a versão lida; a colisão vira 409 `conflito_versao` | `DefaultEntity._do_update` |
| Envios após o commit | Operação revertida não gera mensagem | `transaction.on_commit` |
| Cliente de WhatsApp atrás de uma interface | `console` em desenvolvimento, `evolution` para envio automático e `manual` para links `wa.me` sem servidor de WhatsApp; testes usam um falso | `services/whatsapp.py`, `services/whatsapp_manual.py` |
| Rotinas no Celery Beat | Encerram coletas, enviam lembretes, anonimizam e vigiam o WhatsApp | `config/settings.py` |
| Textos de WhatsApp editáveis | O padrão fica no código e a alteração, em `ModeloMensagem` | `services/mensagens.py` |
| JWT com refresh rotativo e lista de bloqueio | Sessão revogável invalida access e refresh no logout | `config/settings.py` |
| Segundo fator por e-mail | Ligado por padrão fora de `DEBUG`; o código fica no cache como hash; reenvio após 60 s (até 3) e navegador lembrado por `MFA_DISPOSITIVO_HORAS` (padrão 720 h, 30 dias) | `mfa.py` |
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
- Catálogo de 63 capacidades e dependências no backend; autorização definitiva na API.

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
| Autenticação | Cookies HttpOnly/CSRF, MFA, refresh, logout revogável, recuperação, inatividade, confirmação recente e gestão das próprias sessões; troca de credencial, desativação ou exclusão da conta revoga sessões e reconhecimento | RF 2, RNF 1.3 |
| Usuários e grupos | Contas, concessões e modelos de grupo, sem perfis fixos | RF 2 |
| Pastorais e funções | Catálogo de pastorais e funções por pastoral | RF 9 para funções; API de pastorais |
| Membros | Cadastro de Pessoa nova ou existente, edição, homologação, desativação, reativação, listagem e aviso | RF 1 |
| LGPD | Aceite por link e no primeiro acesso, reenvio, revogação e anonimização | RF 1 |
| Calendário | Mês, grade semanal, geração de missas, missas manuais e homologação | RF 3, RF 4 |
| Calendário litúrgico | Importação anual `.ics` com permissão específica, prévia, reimportação e seleção de celebrações nas missas | RF 9, UC 9.3 |
| Coleta | Abertura, link público, edição até o prazo e encerramento automático | RF 6 |
| Escala | Prévia por rodízio ou FIFO com sorteio de funções pelas habilidades, ajuste manual, funções por tipo de missa, envio para aprovação e publicação | RF 5, RF 6 |
| Exclusões do mês | `excluir-escala` e `excluir-missas` | RF 5 |
| Última hora | Missa em data futura, convocação direta com função por convocado e ciência por link | RF 4, RF 7 |
| Notificações | Coleta, convocação, PDF da escala, lembrete da véspera e LGPD | RF 7 |
| Painel e PDF | Indicadores operacionais e PDF em modelo configurável (`padrao` ou `grade_pastorais` em paisagem com isolamento por pastoral e filtro opcional por comunidade) e individual compacto no WhatsApp | RF 8 e UC 5.5 |
| Configurações | Tela filtrada por permissões para identidade institucional (textos, cor WCAG AA, logotipo, modelo de PDF), comunidades/capelas, pastorais, calendário litúrgico, funções e mensagens | RF 9 |
| Comunidades e capelas | Cadastro de capelas/igrejas (`Comunidade`), vínculo opcional em horários/missas, geração por `(data, comunidade_id)` e exibição condicional quando ativa | RF 3, RF 4, RF 6 |
| WhatsApp | Vigia de conexão, aviso por e-mail e reconexão por QR Code (automático); envio manual assistido por links `wa.me` (coleta, LGPD, aviso individual e PDF geral) | RF 9, UC 9.4 |
| Deploy | Compose de produção (VM Azure + Cloudflare Pages) e stack VPS self-hosted same-origin (`docker-compose.vps.yml`, `Caddyfile.vps`, `Dockerfile.frontend`, `backup-postgres.sh`) | RNF |

### Evidência de validação

Na refatoração local anterior a esta revisão, passaram 225 testes do frontend, dez testes da grade, 18 cenários de membros (um após repetição por timeout) e 41 cenários HTTP; 11 cenários E2E estavam desabilitados. Build, lint e diff check passaram. A ampliação dos testes backend foi limitada pelo acesso ao PostgreSQL. Não houve homologação integral.

Validação local em 02/12/2026 (branch `feat/white-label-configuravel`, após os ajustes finais do código):
- **Backend:** `ruff check .`, `python manage.py makemigrations --check --dry-run` (`No changes detected`) e `python manage.py spectacular --validate --fail-on-warn` aprovados; `python manage.py test tests` (PostgreSQL 16 local descartável, `MFA_EMAIL=false`, `WHATSAPP_BACKEND=console`, `CELERY_TASK_ALWAYS_EAGER=true`) aprovou **516/516 testes**; execução filtrada pelas 19 etiquetas bloqueantes de `backend/tests/issues-entregues.txt` (incluindo `instituicao` e `comunidades`) aprovou **415/415 testes**.
- **Frontend:** `npm test -- --watch=false` aprovou **32 arquivos / 245 testes** (0 falhas); `npm run build` (`autoCsp: true`) e `npx ng build --configuration mock` concluídos sem erros; `npm run test:e2e:mock` aprovou **59 cenários** (4 pulados pré-existentes em `calendario.spec.ts`, 0 falhas); `npm run test:e2e:http` aprovou **43 cenários** (7 pulados pré-existentes em `http.spec.ts`, 0 falhas); `prettier --check` passou nos arquivos novos e editados (`npm run lint` global mantém `[warn]` em 5 arquivos pré-existentes intocados). `test:e2e:real` não foi executado.
- **Infra VPS:** `bash -n deploy/scripts/backup-postgres.sh` aprovado (sem implantação em VPS real nesta entrega).
- **Diagrama:** `docs/diagramas/administrativo.plantuml` atualizado; `docs/diagramas/administrativo.svg` pendente de renderização por ausência do executável `plantuml` no ambiente local.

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

Ao revisar, atualize a data e a base de conferência do início do arquivo. Indique quando houver alterações locais sem commit. Registre apenas o que
foi conferido, e separe sempre o que foi planejado do que foi entregue.

## 8. Detalhes das entregas recentes

### Contas, modelos e concessões simplificadas

Permitir tudo seleciona Todas as pastorais nas ações por pastoral sem gravar antes de Salvar. Modelos são cópias independentes. A contagem de contas por grupo usa o último modelo aplicado por ID, incluindo contas desativadas, e preserva o nome histórico se o modelo for excluído. A migration 0019 adiciona essa referência.

Usuários e grupos permite criar conta para Pessoa nova ou existente, com modelo opcional, e editar nome, nascimento, telefone e e-mail da mesma Pessoa. As versões de conta e Pessoa são conferidas separadamente. Para Membros e responsáveis vinculados, a edição pessoal exige também os alcances de membros.editar. Colisão de e-mail reverte a operação inteira. Nova conta recebe convite após commit.

Membros > Usuários usa abas Com acesso, Permitir acesso e Configurar grupos, esta última restrita à gestão completa. Não há seletor de pastoral. A lista geral de modelos é liberada pelo administrador; as permissões e os alcances são copiados exatamente, inclusive fora das pastorais do operador. Modelos com poderes administrativos de gestão não podem ser delegados. Candidatos respeitam as regras de visibilidade e proteção da raiz. Retirar uma origem preserva conta, concessões diretas e outras nomeações.

As migrations 0020 a 0023 introduzem a gestão simplificada e generalizam a lista de modelos. A 0020 foi aplicada no banco local em uma entrega anterior, conforme as notas do backend. Esta revisão documental não verificou quais migrations estão aplicadas nos demais ambientes nem criou concessões.

### Sessão e segurança da conta

As migrations 0024 e 0025 implementam sessões revogáveis por cookies, CSRF, reconhecimento opcional, atividade, confirmação recente e contadores de falhas. Inatividade de 30 minutos, aviso aos 28, limite absoluto padrão de 12 horas e confirmação recente de cinco minutos para gravações sensíveis. MFA e contadores usam serialização no PostgreSQL; Redis compartilhado é obrigatório em produção.

O menu da conta abre /seguranca para listar e encerrar sessões individualmente. A tela tem largura integral e não mostra navegadores confiáveis nem encerramento em lote; a API mantém as operações anteriores por compatibilidade. Sair preserva reconhecimento; Sair e remover acesso revoga o cookie de reconhecimento apresentado antes de encerrar a sessão. Google permanece adiado. Detalhes no [contrato](contracts/frontend-auth.md).

### Pessoa existente e visibilidade

Membros > Novo membro permite escolher Pessoa elegível com membros.cadastrar no destino e acessos.gerenciar. Reutiliza o ID, preserva conta, dados pessoais e consentimento já registrado; confere versão e bloqueia a Pessoa antes de criar somente a filiação. Não foi adicionada interface para exclusão ou anonimização direta de Pessoa. Contrato em [membros](contracts/frontend-membros.md#cadastro-a-partir-de-pessoa-existente).

Ocultar no sistema é a capacidade membros.ocultar, sem campo separado em Pessoa. Quando permitida direta ou por nomeação, retira a Pessoa das escolhas operacionais e impede sua filiação como Membro; quem já é Membro não pode receber essa permissão. A Pessoa continua na gestão completa. As migrations 0026 e 0027 foram etapas intermediárias; a 0028 remove os campos e converte registros para permissões. Ver [regras 2.9](REGRAS_NEGOCIO.md#29-ocultar-no-sistema).

### Habilidades, funções por tipo de missa e carregamento

As migrations 0030 a 0032 criam `Membro.habilidades` (funções que o membro sabe exercer, editadas no perfil), `FuncaoPastoral.tipos_missa` (padrão: todos os tipos) e o tipo `OUTRA` ("Outras missas"). A 0032 inclui `OUTRA` nas funções que já tinham os outros três tipos. Gerar escala prévia abre um pop-up com o algoritmo e sorteia a função de cada escalado entre suas habilidades, sem repetir na missa. Definir função é bloqueado com escala publicada.

No frontend, o interceptor `memoriaTelasInterceptor` guarda GETs (stale-while-revalidate), limpa o cache em qualquer gravação e na troca de usuário, e nunca guarda rotas de autenticação, segurança, WhatsApp, notificações e públicas. `PreCarregamentoService` aquece o cache após o login. Em DEBUG, `EMAIL_NO_TERMINAL` e `WHATSAPP_NO_TERMINAL` espelham e-mails e mensagens no terminal.

### Identidade White-Label, comunidades e deploy VPS

As migrations `0034_instituicao_e_comunidades` e `0035_permissoes_instituicao_comunidades` criam o singleton `ConfiguracaoInstituicao`, a entidade `Comunidade`, a FK opcional `CelebracaoBase.comunidade` (`PROTECT`) e registram as 6 novas permissões (`instituicao.consultar`, `instituicao.editar`, `comunidades.consultar`, `comunidades.cadastrar`, `comunidades.editar`, `comunidades.excluir`), negadas por padrão para contas comuns e modelos. A identidade consolida banco → variáveis `PAROQUIA_*` → padrão do Santuário de Fátima, mantendo `/termos/termo-lgpd-v2.pdf` estático, validação WCAG AA `>= 4,5:1` contra branco e upload de logotipo sanitizado via `Pillow` (PNG/JPEG/WEBP até 256 KB, re-encode sem EXIF e `X-Content-Type-Options: nosniff`). `gerar_missas` checa duplicidade por `(data, comunidade_id)` e o PDF suporta estratégia `padrao` ou `grade_pastorais` (paisagem com isolamento estrito por pastoral e filtro `?comunidade=`), preservando o formato compacto individual no WhatsApp. No frontend, `InstituicaoService` carrega no boot via `provideAppInitializer` e `tema-instituicao.ts` aplica os tokens dinâmicos nas três camadas CSS. Para operação self-hosted em VPS, foram adicionados `deploy/docker-compose.vps.yml`, `deploy/Caddyfile.vps` (same-origin), `deploy/Dockerfile.frontend` e `deploy/scripts/backup-postgres.sh`. Contrato completo em [instituicao-comunidades.md](contracts/instituicao-comunidades.md).

### Modo manual de WhatsApp

Entrega local em 29/12/2026 (branch `feat/whatsapp-envio-manual`), sem novas migrations. Quando `WHATSAPP_BACKEND=manual`, o backend usa `ManualWhatsAppClient` (sem rede nem logs de mensagens, telefones ou tokens), expõe `whatsapp_modo: "manual"` em `GET /api/auth/me/` e no login, e devolve `estado: "manual"`, `conectado: true` e `modo: "manual"` em `GET /api/whatsapp/status/` (com `POST /api/whatsapp/reconectar/` retornando `200` sem QR Code e `vigiar_whatsapp` sem envio de e-mail). As rotas autenticadas `GET /api/escalas-mes/{id}/links-coleta/`, `GET /api/membros/links-lgpd/` e `GET /api/membros/{id}/link-lgpd/` (além do retorno `status: "MANUAL"` + `wa_url` em `POST /api/membros/{id}/enviar-aviso/`) reutilizam as permissões existentes (`disponibilidades.consultar`, `lgpd.reenviar` e `membros.enviar_aviso`) e respondem com `Cache-Control: no-store, private`. No frontend, a central `<app-envio-manual-whatsapp>` (Escalas e Membros) organiza os fluxos de Coleta, LGPD e PDF geral; no `docker-compose.vps.yml` e no `docker-compose.prod.yml`, o serviço `evolution-api` passou a ser opcional sob `profiles: ["evolution"]` (e `.github/workflows/deploy.yml` ativa `--profile evolution` automaticamente apenas quando `WHATSAPP_BACKEND=evolution`). Contrato completo em [whatsapp-manual.md](contracts/whatsapp-manual.md).

### Importação administrativa de membros em lote

Entrega local em 29/12/2026, com a migration aditiva `0036_pessoa_data_nascimento_opcional` tornando `Pessoa.data_nascimento` anulável no banco (`null=True, blank=True`) sem afastar a obrigatoriedade do campo no cadastro e na edição via API/interface. O comando `python manage.py importar_membros <arquivo.csv> --pastoral "<Nome>" [--simular] [--pendente]` lê CSV UTF-8/UTF-8-BOM (vírgula ou ponto e vírgula), ignora colunas como `SITUAÇÃO`, extrai o primeiro telefone brasileiro válido (emitindo aviso para múltiplos números ou ausência), evita duplicados na mesma pastoral e cria membros ativos com `data_nascimento=None` e `data_consentimento_lgpd=None`, sem disparo automático de WhatsApp. No backend (`utils.py`, `whatsapp.py`, `lgpd.py`, `serializers.py`) e no frontend (`perfil-membro`, `homologacao`, `cadastro-membro`, `membro-data.ts`), `data_nascimento: null` é tratado com exibição `"Não informada"`.

Validação local em 29/12/2026:
- **Backend:** `ruff check .`, `makemigrations --check --dry-run` (`No changes detected`) e `spectacular --validate --fail-on-warn` aprovados; suíte direcionada e de regressão (`test_permissoes_e_idade`, `test_importar_membros`, `test_membro_sem_nascimento`, `test_s1_be_03_membros`, `test_s1_be_04_listagem_aviso`, `test_s4_be_04_lgpd`, `test_s4_be_04_anonimizacao`, `test_whatsapp_manual`, `test_acessos`, `test_membro_pessoa_existente`) aprovou **175/175 testes** (após corrigir 2 asserções no novo `test_membro_sem_nascimento.py`, reexecutado com **5/5**). A suíte completa `issues-entregues.txt` não foi executada integralmente nesta rodada.
- **Frontend:** `npm test -- --watch=false` aprovou **37 arquivos / 314 testes**; `npm run build` concluído sem erros; `npx prettier --check` aprovado nos 11 arquivos alterados (após `prettier --write` em `membro.model.ts` e `membro-data.ts`). E2E (`test:e2e:mock`, `test:e2e:http`, `test:e2e:real`) não foram executados.
- **Diagrama:** `docs/diagramas/administrativo.plantuml` atualizado (`data_nascimento: Date [0..1]`); `administrativo.svg` não foi re-renderizado nesta máquina.
