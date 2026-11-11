# Backend do MVP

## Monitoramento externo: 07/11/2026

Rota de saúde e proteções operacionais documentadas no
[contrato](../docs/contracts/monitoramento.md), com roteiro local no
[deploy](../deploy/README.md#monitoramento-externo-desenvolvimento-primeiro).
Validação: 425 testes backend aprovados em PostgreSQL descartável; quatro testes
de integração com Caddy real aprovados. Cadeia Caddy/Django/PostgreSQL exercitada
em rede isolada, incluindo 503 após parada do banco temporário. OpenAPI validado,
Ruff e diff check aprovados; nenhuma migration detectada. Não houve deploy,
mensagens reais ou ativação de monitor externo. Frontend/E2E não executados.

## Refatoração de consultas: 07/11/2026

A geração da prévia usa os IDs de pastoral já disponíveis e carrega apenas ID do
membro e data nas disponibilidades, sem materializar Pessoa/Membro/Pastoral para
montar os candidatos. A contagem de histórico continua sendo refeita a cada missa,
preservando o rodízio acumulado, os filtros de aptidão e os alcances existentes.

Coleta, convocação e envio de PDF carregam o responsável junto do membro, evitando
uma consulta adicional por menor. O destinatário continua sendo determinado por
`whatsapp.destinatario`, sem alteração de mensagens, tokens ou regras de consentimento.

Comparação com o código original carregado apenas em memória: a prévia de duas
missas passou de 12 para 10 consultas, incluindo uma inserção; a seleção dos
destinatários de coleta/PDF de quatro menores passou de seis para duas consultas;
a convocação individual passou de duas para uma. Nos testes de destinatários, renderização
das mensagens e geração de PDF são substituídas por dados fictícios para medir
somente o carregamento; os testes funcionais existentes continuam cobrindo os envios.

Sem alteração de regras, contratos HTTP, entidades ou arquitetura; não há migration
nova nem atualização necessária desses documentos normativos.

Validação: 40 testes direcionados e suíte completa de 419 testes aprovados em
PostgreSQL 16 descartável, sem leitura de `.env` ou mensagens reais. Os quatro
testes de medição passaram novamente após diferenciar os telefones fictícios.
Ruff do backend e `git diff --check` aprovados; `makemigrations --check --dry-run`
não detectou alterações. Frontend/E2E não executados nesta rodada; nenhum consumidor
ou contrato foi alterado.

> **Transição de acesso aprovada em 05/11/2026.** Menções abaixo a perfis fixos, promoção/rebaixamento, pastoral única ou aprovação pelo Pároco registram o sistema/planejamento anterior; não são requisitos do novo modelo. A referência atual é [usuários, permissões e modelos de grupo](../docs/REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo). Implementação local concluída em 06/11/2026; comandos/resultados históricos abaixo não substituem as validações desta entrega.

Notas da implementação do backend e registros históricos de validação. O estado de produção não foi consultado nesta revisão. Para visão técnica atual, consulte
[`CONTEXTO_PROJETO.md`](../docs/CONTEXTO_PROJETO.md); regras consolidadas ficam em
[`REGRAS_NEGOCIO.md`](../docs/REGRAS_NEGOCIO.md). Os resultados de testes abaixo são
registros de execuções anteriores, não uma certificação do estado atual. O contrato atual substitui os contratos históricos
das sprints 2 a 4. Contratos detalhados: [`docs/contracts/`](../docs/contracts/).

## Contrato entregue

Base `/api/`. Todas as rotas abaixo usam os nomes fornecidos no pedido:

- `auth/*` (inclui `login/codigo/reenviar/`), `usuarios/`, `grupos/`, `acessos/catalogo/`, `coordenacoes/`, `pastorais/` e `membros/`
  com suas subrotas existentes.
- `GET/POST escalas-mes/`, filtros `ano` e `mes`.
- `POST escalas-mes/{id}/gerar-missas/` e `homologar-calendario/`.
- `GET/POST missas/`, `PATCH/DELETE missas/{id}/`, filtros `escala_mes` e `pastoral`.
- `GET/POST horarios-semanais/`, `PATCH/DELETE horarios-semanais/{id}/`.
- `POST escalas-mes/{id}/abrir-coleta/`.
- `GET/PUT publico/disponibilidade/{token}/`.
- `POST escalas-mes/{id}/gerar-escala-previa/`, `GET escalas-mes/{id}/escala/`.
- `POST missas/{id}/escalacoes/`, `DELETE missas/{id}/escalacoes/{membro_id}/`.
- `POST escalas-mes/{id}/enviar-para-aprovacao/` e `publicar/`.
- `GET escalas-mes/{id}/pdf/`, filtro opcional `pastoral`.
- `POST missas/ultima-hora/`, `GET missas/{id}/ciencias/`.
- `GET/POST publico/ciencia/{token}/`.
- `GET dashboard/`, filtros `ano` e `mes`.
- `POST escalas-mes/{id}/aplicar-algoritmo/`, `excluir-escala/` e `excluir-missas/`.
- `PATCH missas/{id}/escalacoes/{membro_id}/funcao/`; `GET/POST/PATCH/DELETE funcoes/`.
- `GET mensagens/`, `PUT/DELETE mensagens/{chave}/`.
- `GET calendario-liturgico/`, `GET calendario-liturgico/anos/`, `POST calendario-liturgico/importar/`.
- `auth/login/codigo/`, `auth/logout/`, `auth/aceitar-lgpd/`, `publico/lgpd/{token}/`,
  `membros/{id}/reativar/`, `revogar-consentimento/`, `reenviar-lgpd/` e `funcoes/`.
- `GET whatsapp/status/`, `POST whatsapp/reconectar/` e `GET health/`.
- `GET schema/`, incluindo corpos e representações do ciclo mensal.

As listas novas são arrays JSON. Datas de resposta usam `America/Sao_Paulo`,
com offset; horários semanais usam `HH:MM`. Os erros DRF são normalizados para
`{"detail": "...", "code": "..."}`, inclusive nas rotas existentes; os testes
antigos de erros de campos foram adaptados a essa convenção explícita do MVP.
Os corpos de sucesso de autenticação e cadastro continuam com os campos anteriores.

## Decisões de domínio e conflitos resolvidos

1. `EscalaMes` é único por `(ano, mes)`, compartilhado pelas pastorais. Não existe
   uma segunda escala mensal por pastoral. Status e aprovação são do mês inteiro.
   A submissão por um coordenador encerra a montagem mensal para todos; essa é a
   consequência do status único definido pelo diagrama e pelo contrato.
2. Só Pároco/Admin criam e homologam calendário, gerem missas/horários, abrem
   coleta, convocam última hora e publicam. Coordenador monta e consulta apenas
   a própria pastoral; filtros explícitos de outra pastoral retornam 403.
   O pedido atual também autoriza o Pároco a cadastrar/editar membros e enviar
   avisos, substituindo as restrições históricas dessas ações. Perfis combinados
   preservam a autorização global de Pároco/Admin.
3. `HorarioSemanal` guarda a recorrência. `ConfiguracaoTipoMissa` guarda uma
   quantidade sugerida por par `(pastoral, tipo_missa)`. Não representa a grade.
   Pode ser administrada pelo ORM; não há rota nova de configuração no contrato.
   Vagas omitidas no POST copiam essas configurações; `vagas: []` significa
   explicitamente nenhuma pastoral. PATCH sem `vagas` preserva as existentes.
4. Qualquer pastoral cadastrada participa por `VagasPastoral` (hoje Coroinhas e
   Acólitos; novas pastorais aparecem do mesmo jeito, sem nomes fixos). Um registro tem exatamente uma missa ou um horário.
   Quantidades são inteiros não negativos; zero não convoca membros.
5. Gerar missas percorre todos os dias do mês e copia os horários daquele dia
   (domingo = 0). Uma missa já existente no mesmo instante é mantida. A resposta
   `mantidas` tem uma entrada por ocorrência preservada, podendo repetir o rótulo.
   A geração ocorre antes da homologação e não acontece implicitamente ao homologar.
   Se o calendário litúrgico do ano foi importado, a missa gerada recebe o nome e a cor
   da celebração padrão do dia (e vira SOLENE em solenidade).
6. Homologar mês vazio retorna `400 sem_missas`. Depois da homologação, POST
   comum/PATCH de missas e geração retornam `409 calendario_homologado`.
   DELETE continua permitido para cancelar uma missa, mesmo com calendário homologado.
   Excluir todas as missas reinicia o calendário e a coleta.
   A rota de última hora continua disponível, exigindo calendário homologado.
   Não se transfere uma missa existente para outro mês via PATCH.
7. A coleta inicia uma vez, em mês homologado com escala em rascunho. O prazo
   é `fim_coleta`, não a janela histórica fixa de cinco dias. A prévia exige
   que o prazo já tenha terminado: não encerra antecipadamente um link editável.
   O Beat passa a escala para `EM_MONTAGEM` no fim do prazo; a prévia também faz
   essa transição quando executada após o prazo. Links deixam de aceitar acesso
   ao atingir o prazo ou ao sair de `EM_COLETA`.
8. Tokens usam `django.core.signing`, com salt/finalidade distintos, membro,
   mês ou missa e contexto de emissão. Não há tabela de tokens. Assinatura não
   é criptografia: o conteúdo codificado não é segredo; a assinatura é a
   credencial. O teste histórico que exigia IDs ilegíveis foi substituído por
   testes de integridade e finalidade, conforme a escolha explícita do pedido.
9. PUT substitui a seleção inteira de disponibilidade. Uma seleção alterada
   atualiza o instante de resposta das missas mantidas (UC6.4/RN-28); repetir
   exatamente a mesma seleção preserva o instante. Não cria aceite LGPD implícito.
10. O rodízio considera todas as escalações acumuladas, inclusive as que acabou
    de atribuir no mês, e desempata por resposta FIFO, depois ID do membro.
    A prévia preenche vagas restantes, preservando escalações existentes, inclusive
    manuais e convocações diretas. Repetir a geração não duplica atribuições.
    Adição manual pode ultrapassar a quantidade sugerida de vagas (escalar à força),
    mas exige membro ativo/aprovado de uma pastoral participante. POST repetido
    para o mesmo membro/missa retorna 201 e mantém uma única linha.
11. Enviar para aprovação exige `EM_MONTAGEM` e `escalas.enviar_aprovacao`. Publicar exige
    `escalas.publicar` e aceita `EM_MONTAGEM` ou `AGUARDANDO_APROVACAO`: quem tem as duas monta e publica direto.
    Uma publicação dispara um PDF individual para cada membro escalado ativo e
    aprovado. Repetir publicar é rejeitado e não dispara novamente. O PDF
    individual contém apenas as participações e o nome do destinatário.
12. Última hora cria missa e escalações na mesma transação. A ciência fica em
    `Disponibilidade.data_resposta`, nunca em `Escalacao`. O link expira no
    início da missa, e remover a escalação invalida seu token. A confirmação
    é idempotente. Missas com convocação direta não entram no formulário de
    coleta; a ciência usa somente o link próprio. Lembretes regulares não pedem ciência.
13. O painel usa `membros_por_pastoral` com objetos
    `{pastoral_id, pastoral_nome, total}` (ativos e aprovados).
    `total_convocados` conta membros ativos/aprovados e com aceite LGPD, distintos das pastorais
    com vagas positivas no mês. `disponibilidades_respondidas` conta membros
    distintos com alguma disponibilidade registrada no mês. Seleção vazia não
    cria linha em `Disponibilidade` e não aumenta esse contador; não há entidade
    de resposta vazia no diagrama. `missas_com_vagas_abertas` conta cada missa
    uma vez quando alguma pastoral do escopo está abaixo da quantidade de vagas.
    Mês inexistente tem status nulos e contadores mensais zero.
14. As operações de calendário/montagem bloqueiam a linha de `EscalaMes` dentro
    de transação. A geração é serializada com homologação e edição de missas.
    Envios ligados a gravações são enfileirados com `transaction.on_commit`.
    Menores recebem mensagens e documentos no telefone do responsável.

## Migração de registros antigos

Registro da migração inicial. As tabelas de arquivo citadas abaixo foram removidas
posteriormente pela migration `0015`, com autorização do mantenedor. A `0016`
limpou meses cancelados legados e consolidou celebrações duplicadas; não há promessa
de recuperação desses dados. Veja o contrato do calendário para os detalhes atuais.

- `0006` renomeia tabela/modelo e campos, preservando IDs e vínculos.
- `0007` acrescenta auditoria à missa; a data de cadastro é o instante da migração,
  pois o modelo anterior não possuía esse dado.
- `0008` cria as entidades novas, converte e só então remove os campos antigos.
  `PUBLICADO` vira `HOMOLOGADO`; `RASCUNHO` e `PENDENTE_APROVACAO` viram
  `EM_ELABORACAO` (não existe mais submissão de calendário); cancelados continuam
  cancelados. O status de escala novo começa em `RASCUNHO`.
- `is_solene` vira `SOLENE`; outras missas são `DOMINICAL` quando a data local
  é domingo e `COMUM` nos demais dias. Cor antiga inexistente recebe `VERDE`.
- Vagas antigas viram linhas para Coroinhas e Acólitos, preservando quantidades,
  inclusive zero. Essas pastorais são criadas se ainda não existirem.
- Dados sem equivalente (`descricao`, autor/aprovador e data de aprovação,
  status original, flags e vagas antigas) foram preservados inicialmente em duas tabelas de arquivo:
  `administrativo_calendario_legado` e `administrativo_missa_legado`.
  Eram snapshots de migração, sem uso; a `0015` apagou as duas tabelas.
- `0008` é deliberadamente irreversível pelo Django: o rollback precisa de
  restauração de backup e análise dessas tabelas, não de conversão destrutiva.
  Não foram removidos bancos ou volumes existentes.

## Operação local

Comandos a partir de `backend/`, com ambiente virtual ativado:

```bash
pip install -r requirements-dev.txt
cp .env.example .env
# Ajustar o .env antes de iniciar.
docker compose up -d db redis   # ou podman compose
python manage.py migrate
python manage.py runserver
```

Em outros terminais com o mesmo ambiente:

```bash
celery -A config worker --loglevel=INFO
celery -A config beat --loglevel=INFO
```

Use `CELERY_TASK_ALWAYS_EAGER=false` para o worker executar os envios. Em dev
sem worker, `true` executa as tarefas no processo HTTP após o commit. Mantenha
somente um Beat por ambiente. Ele encerra coletas e anonimiza desligados vencidos a cada
minuto, envia lembretes a cada 10 minutos (missas nas próximas 24h,
de meses publicados ou com convocação direta) e
confere a conexão do WhatsApp a cada 5 minutos, avisando os Admins por e-mail.
Também existem `python manage.py enviar_lembretes` e `encerrar_coletas`.

`WHATSAPP_BACKEND=console` é o stub existente: usa apenas dados fictícios e imprime
mensagens no terminal. Para entrega real, configure `evolution` e as três variáveis
`EVOLUTION_API_*`; o cliente envia texto e documentos PDF em base64 ao gateway.
Nenhuma credencial real está versionada. Redis/broker indisponível ou erro do
provedor exige intervenção operacional/reenvio; este MVP não implementa outbox
transacional, garantia de entrega nem deduplicação de retries do provedor.

## Validação

Situação em 04/11/2026: 364 testes passando (`python manage.py test tests`), Ruff limpo e
sem migrations pendentes. Os números abaixo são registros das rodadas anteriores.


Executados com Python 3.12 e PostgreSQL 16.15 descartável, fora de bancos existentes:

```bash
ruff check .
python manage.py test tests --noinput
python manage.py makemigrations --check --dry-run
python manage.py spectacular --validate --fail-on-warn --file /tmp/paroquia-schema.yaml
git diff --check
```

A suíte inclui ciclo HTTP completo, restrições por pastoral/perfil, corrida real
de duas requisições, PDFs lidos com `pypdf`, verificação de datas no JSON público,
tokens adulterados/expirados e tarefas Celery em modo eager. Inclui aplicação de
todas as migrations em banco limpo e teste com schema PostgreSQL isolado partindo
de `0005`, com registros antigos e verificação de preservação/conversão.
O endpoint `/api/schema/` também é exercitado por teste. Resultado final: 279 testes
passando, sem testes pulados. `ruff` limpo e schema sem avisos.

Também foi iniciado um Redis 7.0.15 e um worker Celery 5.6.3 reais, temporários.
Uma tarefa `encerrar_coletas_expiradas.delay()` foi enfileirada no broker; o log
do worker confirmou recebimento/sucesso e uma consulta separada ao PostgreSQL
confirmou a transição do registro fictício de `EM_COLETA` para `EM_MONTAGEM`.
Isso valida o processamento assíncrono básico; não simula queda do broker ou do
provedor, carga de produção, nem o agendamento Beat durante várias horas.

Não houve entrega real no WhatsApp. O gateway foi interceptado em testes HTTP;
cliente falso recebe os documentos gerados. A integração do frontend na outra
máquina permanece para a união das branches pelo mantenedor.

## Fora do MVP

Relatórios e assiduidade (RF8) e a tela pública "Minhas escalas" não fazem parte do
sistema (a escala vai em PDF individual). Não há entidade `TermoLgpd`: o termo é um único
PDF publicado com o frontend (`/termos/termo-lgpd-v2.pdf`) e o aceite fica em
`Pessoa.data_consentimento_lgpd`. A etiqueta `s4-be-02` identifica painel operacional e PDF.

## Implementado depois do MVP inicial

- **LGPD:** aceite por link (membro/responsável) e no primeiro acesso de contas comuns, com raiz isenta; desativar temporariamente, desligar com anonimização em 90 dias, reativar e revogar consentimento, cada ação com permissão própria no alcance.
- **Segundo fator** por código no e-mail (`MFA_EMAIL`), com reenvio (60 s, até 3 por desafio) e navegador lembrado por `MFA_DISPOSITIVO_HORAS` (padrão 720 horas, 0 desativa); logout revoga a sessão, incluindo access e refresh. Troca de senha ou e-mail, desativação e exclusão revogam sessões e reconhecimentos da conta.
- **Funções por pastoral** (`FuncaoPastoral`) e função na escalação.
- **Mensagens editáveis** (`ModeloMensagem`), com texto padrão em `services/mensagens.py`.
- **Calendário litúrgico importado** (`CelebracaoLiturgica`), ver
  [`docs/contracts/calendario-liturgico.md`](../docs/contracts/calendario-liturgico.md).

## Seed local

`python manage.py seed_dev` exige `DJANGO_DEBUG=true`, roda numa transação e preserva registros existentes. Não cria contas, raiz, modelos de grupo ou concessões. Para entrar no HTTP local, crie a raiz pelo terminal com `python manage.py criar_administrador` e configure as demais contas na gestão. Contas de testes reais são criadas exclusivamente pelas fixtures de `paroquia_e2e`, não pelo seed.

Os dados novos são fictícios e o consentimento LGPD permanece vazio. Repetir o comando não duplica membros ou horários.

O seed cria membros fictícios (alguns menores com responsável), as pastorais
Coroinhas e Acólitos, as configurações de tipo e oito horários: seg a sex 19:30, sáb 18:00, dom 08:00/19:00.
Horários já existentes e suas vagas são preservados.
Use `CELERY_TASK_ALWAYS_EAGER=true` e `WHATSAPP_BACKEND=console` no `.env`
local; não há necessidade de worker para esses testes. As imagens do Compose
usam nomes completos `docker.io/library/...` para resolução pelo Podman.

Validação desta alteração: suíte Django completa, **281 testes aprovados**,
incluindo recusa sem DEBUG, idempotência e preservação das contas/senhas.
O runner Django continua disponível. Também foi configurado pytest-django para
a execução `python -m pytest -q`, com dependências registradas em requirements-dev.txt.

Os Magic Links enviados agora usam `/d/:token` e `/c/:token`, compatíveis com
as rotas públicas do frontend. O frontend mantém redirecionamentos dos endereços
longos emitidos anteriormente. Regressão do backend após essa correção: 281
 testes aprovados e Ruff sem erros.


## Execução por pytest

`python -m pytest -q` executou os mesmos 281 testes em PostgreSQL: todos
aprovados, incluindo 29 subtestes. `pytest.ini` registra as etiquetas históricas
de rastreabilidade e aponta para `config.settings`; não remove etiquetas nem
filtra funcionalidades para esconder falhas. O banco de testes segue o isolamento
do Django/pytest-django, distinto do banco de desenvolvimento e de `paroquia_e2e`.

## Gestão de acessos: validação de 06/11/2026

371 testes aprovados com PostgreSQL temporário isolado; Ruff aprovado; OpenAPI validado sem avisos; nenhuma migration adicional detectada. Migration 0018 exercitada nos bancos descartáveis de teste. Não aplicada no banco do mantenedor. Após migrate, criar a raiz com `python manage.py criar_administrador`; recuperação por `--redefinir`.

## 06/11/2026: nomeações de coordenação com origem de concessão

Migration 0020 cadastra coordenacoes.gerenciar (negada por ausência), cria configuração de modelos por pastoral e nomeações com cópia JSON normalizada. Não converte títulos/perfis em capacidade e não configura modelos iniciais. Nomeações e concessões diretas são independentes; acesso efetivo usa união na identidade e em cada autorização HTTP. A API de gestão mantém a configuração direta e informa nomeações adicionais.

A API de coordenação valida modelos autorizados, alcance, status do membro, conta e raiz; prévia assinada vinculada às versões expira em cinco minutos. Não concede administração por modelos delegados. Globais autorizadas mantêm seus efeitos e consultas dependentes amplas. Convite para definir senha sai após commit. Retirada versionada preserva conta e outras origens. Rodar testes.api.test_coordenacoes em banco descartável e validar schema após alterar as rotas.

Validação desta entrega: testes de coordenação/acessos, autenticação, segurança, desempenho e permissões em PostgreSQL temporário, schema validado e ausência de migrations não geradas. A migration 0020 foi aplicada isoladamente no banco local de desenvolvimento; produção não foi acessada e nenhuma concessão ou nomeação foi criada.

Generalização posterior: a janela é Usuários em Membros e aceita Pessoas sem Membro, inclusive nova Pessoa criada junto da conta na confirmação. Capacidade coordenacoes.gerenciar e rotas legadas permanecem estáveis; migration 0021 altera o rótulo para Gerenciar usuários em Membros. O cabeçalho não redireciona mais a Usuários e grupos.


Revisão de 06/11/2026 (substitui o fluxo anterior por pastoral): a janela Usuários em Membros não solicita nem exibe pastoral. Configurar modelos libera uma lista geral; operadores podem aplicar qualquer modelo autorizado, com cópia exata de seus alcances, inclusive fora das pastorais do operador. Configuração exige gestão completa; modelos administrativos continuam bloqueados. Migration 0022 preserva concessões antigas e inicia a lista geral vazia, para liberação explícita pelo administrador. Ver regras 2.8 e contrato frontend-auth para o fluxo atual.


## Autenticação por cookies: 08/11/2026

Substitui as descrições anteriores de tokens em JSON/localStorage e logout limitado ao refresh. Contrato atual em [autenticação](../docs/contracts/frontend-auth.md#autenticação-por-cookies-e-sessão-revogável). Aplicar migration 0024 e refazer login; nenhuma conta ou permissão é removida. Não armazenar credenciais no JavaScript. Mudanças de senha/e-mail/atividade revogam sessões e reconhecimentos permanentemente. Domínios, CSRF e cookies precisam ser implantados juntos com frontend e API.


Preferências de entrada revisadas em 08/11/2026: MFA_DISPOSITIVO_HORAS passa a 168 (sete dias), com escolha explícita na interface, sem alterar o limite absoluto de 12 horas da sessão. Detalhes atuais no [contrato](../docs/contracts/frontend-auth.md#preferências-de-entrada); descrições anteriores de 24 horas são históricas.

Reforço de 08/11/2026: aplicar migration 0025 após 0024. O backend encerra sessões após 1800s sem POST explícito de atividade e exige confirmação de até 300s para gestão sensível. Novas rotas e dados em docs/contracts/frontend-auth.md. PostgreSQL fornece advisory locks transacionais para MFA/contadores, Redis compartilhado é obrigatório em produção. As rotas de refresh/atividade e saída têm escopos separados do login. Rotina Celery expirar_contadores_login remove apenas contadores com janela iniciada há mais de um dia; não executar limpeza manual do banco. Testes devem usar banco/cache descartáveis, e-mail locmem e dados fictícios.
