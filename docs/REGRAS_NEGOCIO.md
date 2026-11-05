# Regras de negócio

O que o sistema deve fazer: entidades, fluxos, validações e regras de domínio. A visão
geral e o progresso estão em [CONTEXTO_PROJETO.md](CONTEXTO_PROJETO.md), e os atributos
de cada entidade, em [modelo.plantuml](modelo.plantuml).

**Última revisão:** 04/11/2026, sobre o commit `e88f017` da `develop`.

As regras vêm da seção 3 do [`AGENTS.md`](../AGENTS.md), de
[`backend/NOTAS-MVP.md`](../backend/NOTAS-MVP.md) e do comportamento conferido no código.
Quando esses pontos discordam, a divergência fica na [seção 12](#12-divergências-entre-regra-e-código)
até o mantenedor decidir. Um comportamento existente não é prova de que está correto.

Mudar uma regra exige aprovação do mantenedor e atualização coordenada de API,
consumidor, contrato, testes e deste documento.

## 1. Entidades

| Entidade | O que representa | Regras centrais |
| --- | --- | --- |
| `Pessoa` | Dados pessoais de qualquer pessoa | Base de `Membro` e `Responsavel`; guarda aceite LGPD e situação `ativo` |
| `Membro` | Voluntário de uma pastoral | Pertence a uma pastoral; tem `status_aprovacao` próprio |
| `Responsavel` | Responsável legal de membro menor | Recebe as mensagens individuais do menor |
| `Usuario` | Login de uma pessoa | Existe só enquanto a pessoa tem algum perfil |
| `Pastoral` | Grupo de servidores | Nome único; catálogo cadastrável |
| `FuncaoPastoral` | Função exercida na missa, como Turíbulo | Nome único por pastoral |
| `EscalaMes` | Ciclo de um mês | Único por ano e mês; compartilhado pelas pastorais |
| `HorarioSemanal` | Grade fixa da paróquia | Origem da geração de missas; domingo é 0 |
| `Missa` | Celebração de um mês | Sempre dentro do mês do seu `EscalaMes` |
| `VagasPastoral` | Vagas de uma pastoral | Liga-se a uma missa ou a um horário, nunca aos dois |
| `ConfiguracaoTipoMissa` | Vagas sugeridas por pastoral e tipo | Preenche as vagas quando elas são omitidas |
| `Disponibilidade` | Resposta do membro para uma missa | Na última hora, registra a ciência |
| `Escalacao` | Membro escalado em uma missa | Única por membro e missa |
| `ModeloMensagem` | Texto de WhatsApp alterado | Sem registro, vale o texto padrão |

Enumerações: `TipoMissa` (`DOMINICAL`, `COMUM`, `SOLENE`), `CorLiturgica` (`VERDE`,
`BRANCO`, `VERMELHO`, `ROXO`, `ROSA`) e `StatusAprovacao` (`PENDENTE`, `APROVADO`,
`RECUSADO`). Os status do ciclo estão na [seção 5](#5-ciclo-mensal).

## 2. Perfis e permissões

`Pessoa` e `Usuario` são entidades distintas, e seus IDs não são intercambiáveis. Os
perfis de login são `PAROCO`, `ADMINISTRADOR` e `COORDENADOR`, combináveis. Não existe
perfil `MEMBRO`: membros agem só por links assinados.

Toda autorização acontece na API, por ação e por objeto. O Coordenador fica restrito à
própria pastoral, e um filtro explícito de outra pastoral retorna 403.

| Ação | Administrador | Pároco | Coordenador |
| --- | :---: | :---: | :---: |
| Consultar painel, escala e PDF | Sim | Sim | Própria pastoral |
| Listar e consultar membros | Sim | Sim | Própria pastoral |
| Cadastrar e editar membro | Sim | Sim | Própria pastoral |
| Enviar aviso e reenviar link LGPD | Sim | Sim | Própria pastoral |
| Homologar cadastro | Sim | Sim | Não |
| Desativar e reativar membro | Sim | Sim | Não |
| Revogar consentimento | Sim | Não | Não |
| Alterar perfis | Sim | Sim | Não |
| Criar e homologar calendário, gerir missas e horários | Sim | Sim | Não |
| Abrir coleta | Sim | Sim | Não |
| Gerar prévia, aplicar algoritmo e ajustar escalados | Sim | Sim | Própria pastoral |
| Enviar ao Pároco | Sim | Sim | Própria pastoral |
| Publicar | Sim | Sim | Não |
| Excluir escala ou missas do mês | Sim | Sim | Não |
| Convocar última hora e ver ciências | Sim | Sim | Não |
| Cadastrar funções | Sim | Não | Não |
| Alterar mensagens | Sim | Não | Não |
| Ver estado do WhatsApp | Sim | Sim | Não |
| Reconectar WhatsApp | Sim | Não | Não |

A gravação de pastorais tem uma divergência registrada em [D1](#12-divergências-entre-regra-e-código).

### Alteração de perfil

- Ninguém altera o próprio perfil.
- Promover acrescenta `COORDENADOR` e exige a pastoral. Se a pessoa não tem login, exige
  um e-mail ainda não usado, cria o `Usuario` e envia o link para definir a senha.
- Pessoa inativa não é promovida, nem quem já é Coordenador, Administrador ou Pároco.
- Rebaixar retira `COORDENADOR` e a pastoral. Sem nenhum perfil restante, o `Usuario`
  é apagado.
- `Usuario.pastoral` é preenchido se, e somente se, o perfil inclui `COORDENADOR`.

### Autenticação

- O login usa e-mail e senha, e só vale enquanto `Pessoa.ativo` for verdadeiro.
- Com `MFA_EMAIL` ligado, o login devolve um desafio, e os tokens só saem depois do
  código de 6 dígitos enviado por e-mail, válido por 10 minutos e com até 5 tentativas.
- O token de acesso vale 30 minutos e o refresh, 12 horas, com rotação e lista de bloqueio.
- A recuperação de senha responde sempre o mesmo, para não revelar e-mails cadastrados.
- Limites padrão: login, 10 por minuto; senha, 5 por minuto; links públicos, 60 por minuto.

## 3. Membros

### Cadastro e edição

- Nome e data de nascimento são obrigatórios, e a data não pode estar no futuro.
- Menor de 18 anos exige responsável com nome, telefone e data de nascimento.
- Adulto exige telefone próprio. O telefone do menor é opcional.
- O Coordenador só cadastra e edita na própria pastoral, inclusive a pastoral de destino.
- Cadastro feito por Coordenador nasce `PENDENTE`; por Pároco ou Administrador, `APROVADO`.
- O cadastro administrativo não registra consentimento: `data_consentimento_lgpd` é
  somente leitura e nasce vazia.
- Membro anonimizado não pode ser editado.

### Aprovação e situação

`status_aprovacao` e `ativo` são independentes.

- Só cadastro `PENDENTE` é homologado, com `APROVAR` ou `RECUSAR`. `RECUSADO` não tem saída pela API.
- Ao ser aprovado, o membro ativo sem aceite recebe o link LGPD.
- Só membro aprovado e não anonimizado é desativado, em dois modos:
  - `TEMPORARIO`, o padrão: sai das escalas, mantém os dados e pode ser reativado.
  - `DESLIGAR`: desativa e agenda a anonimização. O prazo padrão é de 90 dias
    (`PRAZO_ANONIMIZACAO_SEGUNDOS`).
- Reativar desfaz a desativação e cancela o desligamento agendado, salvo se o membro já
  foi anonimizado.

### Membro apto

**Só membro ativo, aprovado e com aceite LGPD entra em coleta, escala e convocação.**
A regra vale para a coleta, a prévia, a adição manual, a última hora, os links públicos
e os envios automáticos.

### Aviso individual

- A mensagem é obrigatória e não fica registrada no sistema.
- O envio acontece na própria requisição; falha do gateway retorna 502 `whatsapp_indisponivel`.
- Sem telefone do destinatário, retorna erro de validação.
- Este envio não exige membro apto. Veja [D7](#12-divergências-entre-regra-e-código).

## 4. LGPD

### Aceite

- O membro, ou o responsável se ele for menor, aceita pelo link `/l/:token`.
- O aceite de um menor grava a data no membro e no responsável.
- Pároco e Coordenador aceitam no primeiro acesso, e o Administrador é isento.
- O link vale 30 dias e só funciona para membro ativo e aprovado.
- O reenvio exige membro ativo, aprovado e ainda sem aceite.
- O termo vigente é um PDF fixo, `/termos/termo-lgpd-v2.pdf`. Não há versionamento nem reaceite.

### Anonimização

- A anonimização apaga os dados pessoais e preserva o histórico de escalas.
- Ela substitui o nome por `Membro removido #<id>`, limpa o telefone, troca o nascimento
  por 01/01/1900, limpa o aceite e marca `anonimizado`.
- O login da pessoa é apagado.
- O responsável é desvinculado e também anonimizado se não tiver outros membros.
- Ela é irreversível.
- Ocorre por revogação, feita pelo Administrador a pedido do titular e confirmada com
  o nome completo, ou pelo vencimento do prazo de desligamento.
- O vencimento é conferido com a linha travada: uma reativação anterior cancela a operação.
- A rotina roda a cada minuto e também ao listar ou consultar membros.
- Anonimizados ficam fora da lista; só o Administrador os vê, com `?anonimizados=true`.

### Destino das mensagens

Mensagens individuais de menores vão ao telefone do responsável. A idade é calculada na
data do envio, portanto o destino muda quando o membro completa 18 anos.

## 5. Ciclo mensal

`EscalaMes` é único por ano e mês e compartilhado pelas pastorais. Calendário e escala
têm status separados, e a aprovação vale para o mês inteiro.

### Calendário

```text
EM_ELABORACAO ──homologar-calendario──▶ HOMOLOGADO
```

- Criar um mês repetido retorna 409 `mes_existente`.
- Homologar mês sem missas retorna 400 `sem_missas`. Repetir a homologação não muda nada.
- Com o calendário homologado, criar ou editar missa e gerar missas retornam 409
  `calendario_homologado`.
- Depois da homologação, só a convocação de última hora acrescenta missas.

### Escala

```text
RASCUNHO ──abrir-coleta──▶ EM_COLETA ──prazo──▶ EM_MONTAGEM ──enviar-ao-paroco──▶ AGUARDANDO_PAROCO
                                                     │                                   │
                                                     └───────────publicar────────────────┴──▶ PUBLICADA
```

| Transição | Quem | Condição |
| --- | --- | --- |
| `RASCUNHO` → `EM_COLETA` | Pároco, Administrador | Calendário homologado e `fim_coleta` futuro |
| `EM_COLETA` → `EM_MONTAGEM` | Rotina do Beat, prévia ou algoritmo | `fim_coleta` já passou |
| `EM_MONTAGEM` → `AGUARDANDO_PAROCO` | Todos, Coordenador se a pastoral participa | Escala em montagem |
| `EM_MONTAGEM` ou `AGUARDANDO_PAROCO` → `PUBLICADA` | Pároco, Administrador | O Coordenador nunca publica |
| `AGUARDANDO_PAROCO` ou `PUBLICADA` → `EM_MONTAGEM` | Pároco, Administrador | Por `excluir-escala` |
| Qualquer status → `RASCUNHO` | Pároco, Administrador | Por `excluir-missas` |

O envio de um Coordenador encerra a montagem para todas as pastorais, consequência do
status único por mês.

### Exclusões do mês

- `excluir-escala` apaga as escalações comuns e preserva missas, disponibilidades e
  convocações de última hora.
- `excluir-missas` apaga missas, escalações e disponibilidades, volta o calendário a
  `EM_ELABORACAO`, a escala a `RASCUNHO` e limpa as datas da coleta.

## 6. Missas e vagas

### Validações

- A data da missa, no fuso `America/Sao_Paulo`, deve pertencer ao mês do `EscalaMes`.
- Uma missa não muda de mês: retorna 400 `mes_invalido`.
- Vagas são inteiros não negativos, sem pastoral repetida. Zero significa não participar.
- Vagas omitidas na criação copiam `ConfiguracaoTipoMissa`; `vagas: []` significa nenhuma
  pastoral; PATCH sem `vagas` preserva as existentes.
- `HorarioSemanal.dia_semana` vai de 0 (domingo) a 6, e `hora` usa `HH:MM`.

### Geração pela grade

`gerar-missas` percorre os dias do mês e cria uma missa por horário, copiando nome, cor,
tipo e vagas. Uma missa no mesmo instante é mantida e informada em `mantidas`. A geração
ocorre antes da homologação e nunca é implícita.

## 7. Coleta de disponibilidade

- Abrir a coleta envia o link aos membros aptos de pastorais com vagas positivas no mês.
- O envio ocorre uma única vez. Quem se torna apto depois não recebe o link automaticamente.
- O link `/d/:token` funciona enquanto a escala estiver `EM_COLETA` e antes de `fim_coleta`.
- Depois disso, retorna 410 `prazo_encerrado`. Token ou membro inválido retorna 404 `link_invalido`.
- O formulário mostra missas da pastoral do membro com vagas positivas e sem escalações.
- O PUT substitui a seleção inteira, e missa fora da lista retorna 400 `missas_invalidas`.
- Seleção alterada atualiza `data_resposta` das missas mantidas; repetir a mesma seleção
  preserva o instante, e isso afeta a ordem FIFO.
- Seleção vazia não cria registro.
- Responder não gera aceite LGPD.

## 8. Montagem da escala

### Algoritmos

| Algoritmo | Ordem de escolha |
| --- | --- |
| `RODIZIO`, padrão | Menos escalações acumuladas, depois resposta mais antiga (FIFO), depois ID do membro |
| `FIFO` | Resposta mais antiga, depois ID do membro |

- Só entram membros aptos que responderam disponibilidade para a missa.
- As missas são percorridas por data, e o acumulado inclui todo o histórico e o que acabou
  de ser atribuído.
- `gerar-escala-previa` preenche só as vagas restantes e preserva o que já existe. Repeti-la
  não duplica escalações.
- `aplicar-algoritmo` refaz a escala no escopo, removendo escalações automáticas e manuais.
  Convocações de última hora ficam intactas.
- Ambas exigem calendário homologado e coleta encerrada; antes do prazo, retornam 400
  `coleta_aberta`.

### Ajuste manual

- Adicionar e remover exige escala `EM_MONTAGEM`.
- A adição pode ultrapassar as vagas, mas exige membro apto de pastoral com vagas positivas
  na missa. Membro não apto retorna 404.
- Repetir a adição retorna 201 e mantém uma única escalação.

### Funções

- Só o Administrador cadastra funções, com nome único por pastoral, sem diferenciar maiúsculas.
- A função escolhida deve ser da pastoral do membro: caso contrário, 400 `funcao_invalida`.
- Pároco, Administrador e Coordenador da pastoral definem a função, em qualquer status da escala.
- Mensagens sem função definida mostram "a definir".

### Publicação

Publicar envia a cada membro apto escalado um PDF individual, só com o nome e as
participações dele. Repetir a publicação é rejeitado.

## 9. Convocação de última hora

- Exige calendário homologado, ao menos um membro e todos aptos, de pastorais com vagas
  positivas na missa.
- Missa e escalações são criadas na mesma transação, com `convocacao_direta` verdadeiro.
- A convocação vale na hora, mesmo com a escala do mês ainda não publicada.
- A missa de última hora não entra no formulário de coleta.

### Ciência

- Ciência existe só na convocação de última hora.
- A confirmação fica em `Disponibilidade.data_resposta`, nunca em `Escalacao`.
- O link `/c/:token` expira no início da missa, com 410 `prazo_encerrado`.
- Remover a escalação invalida o link, com 404 `link_invalido`.
- Confirmar de novo não altera o instante registrado.

## 10. Notificações e rotinas

Envios ligados a uma gravação acontecem após o commit. Os envios automáticos exigem
membro apto, com exceção do link LGPD, que precede o aceite.

| Mensagem (`chave`) | Quando |
| --- | --- |
| `coleta` | Ao abrir a coleta |
| `convocacao` | Na convocação de última hora, se a missa ainda não ocorreu |
| `escala_pdf` | Ao publicar a escala |
| `lembrete` | Nas 24 horas anteriores à missa, uma vez por escalação |
| `lgpd` | Ao cadastrar já aprovado, ao homologar, ao reenviar e pelo comando `enviar_links_lgpd` |

| Rotina | Frequência | Efeito |
| --- | --- | --- |
| `enviar_lembretes_24h` | 10 min | Avisa escalações de meses publicados e convocações diretas |
| `encerrar_coletas_expiradas` | 1 min | Move `EM_COLETA` vencida para `EM_MONTAGEM` |
| `anonimizar_vencidos` | 1 min | Anonimiza desligados com prazo vencido |
| `vigiar_whatsapp` | 5 min | Guarda o estado da conexão e avisa os Administradores por e-mail |

- Se o lembrete falhar, a marca é desfeita e a próxima rodada tenta de novo. Os demais
  envios registram a falha no log e seguem para o próximo membro, sem reenvio.
- Lembretes não pedem ciência.

### Edição de mensagens

- Texto obrigatório, com até 1000 caracteres.
- Mensagem cujo padrão tem `{link}` precisa mantê-lo: 400 `sem_link`.
- Só são aceitas as variáveis da mensagem: 400 `variavel_desconhecida`.
- Salvar o texto padrão, ou excluir, volta ao padrão.

## 11. Consistência e histórico

- Edições concorrentes retornam 409 `conflito_versao`. Veja [D3](#12-divergências-entre-regra-e-código).
- Operações de calendário e montagem bloqueiam a linha de `EscalaMes` em transação.
- Pastoral com membros, coordenadores ou vagas não é excluída: 409 `pastoral_vinculada`.
- Erros seguem `{"detail": "...", "code": "..."}`; erros por campo acrescentam `campos`.

### Painel

| Indicador | Cálculo |
| --- | --- |
| `membros_por_pastoral` | Membros ativos e aprovados, com ou sem aceite |
| `total_convocados` | Membros aptos distintos de pastorais com vagas positivas no mês |
| `disponibilidades_respondidas` | Membros distintos com alguma disponibilidade no mês |
| `missas_com_vagas_abertas` | Missas com alguma pastoral do escopo abaixo das vagas |

Mês inexistente retorna status nulos e contadores mensais zerados. Quem respondeu com
seleção vazia não é contado, porque não há registro.

## 12. Divergências entre regra e código

Abertas em 04/11/2026. Nenhuma foi corrigida neste documento. Cada uma precisa de uma
decisão: ajustar o código ou ajustar a regra.

| ID | Regra documentada | Comportamento do código | Evidência |
| --- | --- | --- | --- |
| D1 | `AGENTS.md`: só o Administrador grava pastorais | O Pároco também cria, edita e exclui; o Coordenador edita e exclui a própria pastoral | `views.py`, `PastoralListCreateView` e `PastoralDetailView`; `test_edita_pastoral` usa o Pároco |
| D2 | `AGENTS.md`: função já usada é arquivada, não apagada | A função é apagada, e a escalação perde a referência (`SET_NULL`). Não há campo de arquivamento | `Escalacao.funcao`; `test_excluir_funcao_limpa_escalacao` |
| D3 | `AGENTS.md`: edições concorrentes retornam 409 | A API não recebe `version` do cliente, então o 409 só cobre colisões durante a gravação. Um formulário desatualizado sobrescreve dados sem erro | `DefaultEntity._do_update`; serializers sem `version` gravável |
| D4 | `AGENTS.md` e `NOTAS-MVP.md`: calendário homologado trava as operações de missas | Excluir missa continua permitido depois da homologação, para cancelamentos. `excluir-missas` reinicia o mês em qualquer status | `MissaViewSet.destroy`; `test_homologado_permite_excluir_missa_e_leva_a_escala` |
| D5 | `AGENTS.md`: fluxo linear até `PUBLICADA` | `excluir-escala` devolve uma escala publicada à montagem, e publicar de novo reenvia os PDFs | `EscalaMesViewSet.excluir_escala` |
| D6 | `AGENTS.md`: Pároco e Coordenador aceitam no primeiro acesso | Só o guard do frontend impõe o aceite; a API continua atendendo quem não aceitou | `auth.guards.ts`; `precisa_aceitar` só alimenta `/auth/me/` |
| D7 | `AGENTS.md`: só membro apto entra em coleta, escala e convocação | O aviso individual não exige aprovação, atividade nem aceite. A regra não cita avisos, então falta confirmar se isso é aceito | `EnviarAvisoMembroView` |
| D8 | `AGENTS.md`: fluxos sem estados de cancelamento | Existem `AGUARDANDO_PAROCO` e `CANCELADO` no calendário e `CANCELADA` na escala, sem transição que os alcance | `StatusCalendario`, `StatusEscala` |
| D9 | `NOTAS-MVP.md`: lembretes de hora em hora, na janela de 24 a 25 horas | A rotina roda a cada 10 minutos e cobre as próximas 24 horas | `config/settings.py`; `enviar_lembretes_24h` |
| D10 | `backend/AGENTS.md`: `excecoes.py` confere `version` e cita `conferir_versao` | Essa função não existe; a conferência fica em `DefaultEntity._do_update` | `excecoes.py`, `models.py` |
| D11 | `models.py` e `backend/AGENTS.md`: fonte de verdade é `administrativo.plantuml` | O diagrama antigo traz `TermoLgpd`, que não existe, e omite `FuncaoPastoral`, `ModeloMensagem` e `Escalacao.funcao` | `docs/diagramas/administrativo.plantuml` |
| D12 | README: perfil de Membro, Coordenador edita o calendário e há assiduidade | Não há perfil `MEMBRO`, o calendário é de Pároco e Administrador, e não há relatório de assiduidade | `README.md`, `permissions.ts` |

As divergências já listadas na seção 6 do `AGENTS.md` continuam valendo.

## 13. Como manter este documento

Atualize este arquivo no mesmo trabalho que alterar uma regra, um status, uma permissão,
uma validação, um código de erro ou um fluxo. Se a mudança resolver uma divergência,
retire a linha da seção 12 e ajuste a regra correspondente.
