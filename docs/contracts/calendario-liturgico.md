# Calendário do mês, missas e calendário litúrgico

> **Contrato da implementação local.** Autorização por ação e alcance conforme o [catálogo](../REGRAS_NEGOCIO.md#27-catálogo-de-planejamento). Este documento não comprova implantação em produção.

Formatos implementados da API (base `/api/`). Fonte: `backend/administrativo/calendario_views.py`,
`calendario_serializers.py` e `services/calendario_liturgico.py`. Erros seguem
`{"detail": "...", "code": "..."}`. Datas de resposta usam `America/Sao_Paulo` com offset.

## Mês (`EscalaMes`)

Um registro por `(ano, mes)`, compartilhado por todas as pastorais. Tem dois status:

| Campo | Valores | Significado |
| --- | --- | --- |
| `status_calendario` | `EM_ELABORACAO` → `HOMOLOGADO` | Calendário de missas do mês |
| `status_escala` | `RASCUNHO` → `EM_COLETA` → `EM_MONTAGEM` → `AGUARDANDO_APROVACAO` → `PUBLICADA` | Escala dos servidores |

| Método e rota | Quem | Regra |
| --- | --- | --- |
| `GET escalas-mes/?ano=&mes=` | `calendario.consultar` | Calendário compartilhado; dados de membros/escala exigem permissões próprias |
| `POST escalas-mes/` `{ano, mes}` | Permissão específica global da operação | `409 mes_existente` se já existir |
| `POST escalas-mes/{id}/gerar-missas/` | Permissão específica global da operação | Só com calendário em elaboração. Cria uma missa por ocorrência dos horários semanais ativos (pulando horários com comunidade inativa), copiando `comunidade_id`; pares `(data, comunidade_id)` já existentes são mantidos e listados em `mantidas` (com sigla quando houver). Resposta `{criadas, mantidas}` |
| `POST escalas-mes/{id}/homologar-calendario/` | Permissão específica global da operação | Exige ao menos uma missa (`400 sem_missas`). Depois disso, criar, editar e gerar missas retorna `409 calendario_homologado` |
| `POST escalas-mes/{id}/excluir-missas/` | Permissão específica global da operação | Apaga as missas do mês (com escalas, disponibilidades e convocações) e volta o mês para `EM_ELABORACAO`/`RASCUNHO` |

## Missas e horários semanais

| Método e rota | Quem | Regra |
| --- | --- | --- |
| `GET missas/?escala_mes=&pastoral=&comunidade=` | Permissão específica global da operação | Filtro opcional por mês, pastoral e comunidade |
| `POST missas/`, `PATCH/DELETE missas/{id}/` | Permissão específica global da operação | Criar e editar só com calendário em elaboração. Excluir vale mesmo homologado (cancelamento) |
| `GET/POST horarios-semanais/`, `PATCH/DELETE horarios-semanais/{id}/` | Permissão específica global da operação | Grade fixa usada por "Gerar missas do mês"; aceita `comunidade_id` opcional e retorna `comunidade_nome` e `comunidade_sigla` |

Missa: `{id, escala_mes, nome, data, cor_liturgica, tipo_missa, comunidade_id, comunidade_nome, comunidade_sigla, vagas[{pastoral_id, pastoral_nome, vagas}], ultima_hora, celebracao_id}`.

- `comunidade_id`: opcional (`null` quando sem comunidade). Associação inicial ou alteração para uma comunidade com `ativa=false` retorna `400`.
- `tipo_missa`: `COMUM` (Missa Semanal), `DOMINICAL` (Missa Dominical) e `SOLENE` (Solenidade).
- Padrão de cadastro: domingo é `DOMINICAL`; sábado antes das 17h é `COMUM` e a partir das
  17h, inclusive, é `DOMINICAL`; demais dias são `COMUM`. O horário é o de São Paulo.
  É uma sugestão editável: o tipo informado pelo operador prevalece, inclusive Missa Semanal
  no sábado após as 17h. Na API, o padrão se aplica à criação quando `tipo_missa` é omitido.
  Na interface, uma escolha manual de categoria é preservada ao alterar o horário e ao editar
  um registro existente. A geração respeita o tipo salvo no horário semanal.
- `cor_liturgica`: `VERDE`, `BRANCO`, `VERMELHO`, `ROXO`, `ROSA`.
- `vagas` omitidas no POST copiam `ConfiguracaoTipoMissa`; `[]` significa nenhuma pastoral; PATCH sem `vagas` preserva as existentes.
- A missa não pode ser transferida para outro mês.
- `ultima_hora` (só leitura) indica missa criada pela convocação de última hora.

## Calendário litúrgico (celebrações do dia)

Quem possui `liturgia.importar` importa o `.ics` do ano (formato do GCatholic, Brasil). Cada evento vira
uma `CelebracaoLiturgica` `{id, data, nome, cor_liturgica, grau, tipo_missa, padrao}`.

- **Cor:** vem do símbolo no início do `SUMMARY` (verde, branco, vermelho, roxo).
  Domingo III do Advento e Domingo IV da Quaresma ficam `ROSA`.
- **Grau:** `S` solenidade, `F` festa, `M` memória, `m` memória facultativa, vazio dia comum.
- **Tipo sugerido:** `SOLENE` em solenidade, `DOMINICAL` em domingo, `COMUM` nos demais.
- **Padrão do dia:** um dia pode ter várias celebrações. A padrão segue
  S > F > domingo > M > dia comum > m (memória facultativa tem a menor prioridade).

| Método e rota | Quem | Regra |
| --- | --- | --- |
| `POST calendario-liturgico/importar/` (multipart `arquivo`, `confirmar`) | `liturgia.importar` | Sem `confirmar`: só a prévia `{ano, dias, celebracoes, dias_com_opcoes, cores, ja_existe, mantidas, eventos, ignorados}`. Com `confirmar=true`: grava. Arquivo até 2 MB, UTF-8, de um único ano; senão `400 arquivo_invalido` |
| `GET calendario-liturgico/anos/` | `liturgia.consultar_anos` | `[{ano, dias, celebracoes, dias_com_opcoes, importado_em}]` |
| `GET calendario-liturgico/?ano=&mes=` | Permissão específica global da operação | Celebrações do período (`ano` obrigatório) |

**Reimportar um ano** substitui as celebrações dele, exceto as que já estão em alguma
missa (essas são mantidas e só têm cor, grau e tipo atualizados). As missas não mudam.
O padrão de cada dia é escolhido somente entre as celebrações presentes na nova importação.
Registros históricos ausentes do arquivo permanecem vinculados às missas, mas ficam sem `padrao`.

**Uso nas missas:**

- "Gerar missas do mês" usa a celebração padrão do dia: nome e cor vêm dela e o tipo vira
  `SOLENE` em solenidade. Horários `DOMINICAL` aos sábados são vigílias e usam a celebração
  padrão do domingo seguinte, inclusive na virada do mês ou ano. Os demais horários de sábado
  usam a celebração do próprio sábado. Dia litúrgico sem celebração importada usa os dados do horário semanal.
- Quem possui a permissão específica troca a celebração missa a missa (`celebracao_id`). A celebração precisa
  ser do mesmo dia litúrgico da missa (`400` se não for): para a vigília dominical de sábado,
  é o domingo seguinte. Uma solenidade desse domingo pode manter o tipo `SOLENE` na vigília.
  Com celebração escolhida, o servidor grava o nome e a cor dela, ignorando os valores enviados,
  inclusive em PATCH que omita `celebracao_id` e preserve o vínculo existente.
- `celebracao_id: null` é a missa **personalizada**: nome e cor livres.
- Se a missa mudar de dia ou de tipo e o vínculo antigo ficar incompatível com o dia
  litúrgico, PATCH sem nova seleção limpa esse vínculo. Uma seleção explícita
  incompatível retorna 400.

Na interface: Configurações mostra os anos importados e o pop-up "Importar calendário"
com a prévia; a grade de Missas mostra a celebração padrão de cada dia (com "+N" quando
há opções); o pop-up da missa lista as celebrações do dia e a opção "Personalizada",
e trava título e cor enquanto uma celebração estiver escolhida.

Testes: `python manage.py test tests --tag=calendario-liturgico`.

## Limpeza legada (migration 0015)

O mantenedor autorizou a exclusão das tabelas legadas neste estágio inicial do projeto,
sem dados que precisem ser preservados nesses arquivos. A migration 0015 é mantida;
a reversão não recupera o conteúdo apagado. Esta autorização vale para a limpeza legada
prevista nessa migration.
Na `0016`, meses com os status históricos `CANCELADO` ou `CANCELADA` são removidos com
seus registros dependentes. Celebrações duplicadas de mesma data/nome são consolidadas,
preservando os vínculos das missas, antes de aplicar a constraint de unicidade.

A prévia informa o total de eventos lidos e quantos foram ignorados por formato não reconhecido,
data inválida ou duplicidade de data/nome. Símbolos conhecidos com seletor de variação são aceitos.
Importações simultâneas do mesmo ano são serializadas; data/nome é único no banco.
O nome da missa aceita até 200 caracteres, assim como o nome da celebração.

## Autorização implementada

Usar as ações distintas `calendario.*`, `missas.*` e `horarios.*` do catálogo, com alcance global. Importação e consultas litúrgicas usam `liturgia.importar`, `liturgia.consultar_anos` e `liturgia.consultar`, sem pastoral. Agrupamentos GET/POST/PATCH/DELETE das tabelas não significam uma única permissão. `AGUARDANDO_APROVACAO` é o status implementado, convertido pela migration 0018.
