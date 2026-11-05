# Escala do mês, disponibilidade e missa de última hora

Contrato atual da API (base `/api/`). Fonte: `backend/administrativo/calendario_views.py` e
`services/escala.py`. O calendário do mês e as missas estão em
[calendario-liturgico.md](calendario-liturgico.md).

"Escopo" significa: Pároco e Admin veem todas as pastorais (filtro opcional `pastoral`);
o Coordenador fica restrito à própria pastoral e recebe `403` ao pedir outra.

## Ciclo da escala

| Método e rota | Quem | Regra |
| --- | --- | --- |
| `POST escalas-mes/{id}/abrir-coleta/` `{fim_coleta}` | Pároco, Admin | Exige calendário homologado e escala em `RASCUNHO`; prazo futuro. Envia o link de disponibilidade a cada membro apto |
| `GET/PUT publico/disponibilidade/{token}/` | Membro ou responsável, sem login | PUT `{missas: [...]}` substitui a seleção inteira. O link deixa de valer no fim do prazo ou fora de `EM_COLETA` |
| `POST escalas-mes/{id}/gerar-escala-previa/` | Escopo | Depois do prazo da coleta. Preenche as vagas restantes e passa para `EM_MONTAGEM` (o Beat também faz essa transição no fim do prazo) |
| `POST escalas-mes/{id}/aplicar-algoritmo/` `{algoritmo}` | Escopo | `RODIZIO` (quem serviu menos primeiro, desempate pela ordem de resposta) ou `FIFO` (ordem de resposta) |
| `GET escalas-mes/{id}/escala/` | Escopo | `{status_escala, missas[{..., escalados, disponiveis}]}` |
| `POST missas/{id}/escalacoes/` `{membro_id}` | Escopo, em `EM_MONTAGEM` | Escalar manualmente; pode passar das vagas, mas exige membro ativo, aprovado e com o termo LGPD aceito |
| `DELETE missas/{id}/escalacoes/{membro_id}/` | Escopo, em `EM_MONTAGEM` | |
| `PATCH missas/{id}/escalacoes/{membro_id}/funcao/` `{funcao_id}` | Escopo | Função do servidor na missa (`null` limpa). A função precisa ser da pastoral do membro |
| `POST escalas-mes/{id}/enviar-ao-paroco/` | Escopo, em `EM_MONTAGEM` | Coordenador envia; passa para `AGUARDANDO_PAROCO` |
| `POST escalas-mes/{id}/publicar/` | Pároco, Admin | De `EM_MONTAGEM` ou `AGUARDANDO_PAROCO` (o Coordenador nunca publica). Envia a cada escalado o PDF individual pelo WhatsApp |
| `POST escalas-mes/{id}/excluir-escala/` | Pároco, Admin | Remove só as escalações comuns; preserva missas, disponibilidades e convocações diretas. De `PUBLICADA` ou `AGUARDANDO_PAROCO`, volta a `EM_MONTAGEM`; nos outros estados, mantém o status |
| `GET escalas-mes/{id}/pdf/?pastoral=` | Escopo | PDF no formato da escala impressa: dia, dia da semana, horário, grupo e nome da missa, com o fundo na cor litúrgica |

Lembrete da véspera: tarefa a cada 10 minutos para missas futuras nas próximas
24 horas, de meses publicados ou com convocação direta. É um aviso por escalação
(`lembrete_enviado_em`); falha do gateway limpa a marca para nova tentativa na próxima
rodada. Menores recebem no telefone do responsável.

## Missa de última hora

Na interface é a terceira opção de "Nova missa", em Missas (pop-up). Não existe tela própria.

| Método e rota | Quem | Regra |
| --- | --- | --- |
| `POST missas/ultima-hora/` | Pároco, Admin | Corpo da missa + `membros: [ids]`. Exige calendário do mês homologado. Cria a missa e as escalações (`convocacao_direta=true`) na mesma transação e envia o link de ciência |
| `GET missas/{id}/ciencias/` | Pároco, Admin | `[{membro_id, nome, confirmado_em}]` |
| `GET/POST publico/ciencia/{token}/` | Convocado, sem login | Confirmação idempotente; o link expira no início da missa |

- A ciência fica em `Disponibilidade.data_resposta` daquela missa, nunca em `Escalacao`.
- Só existe ciência na última hora; missas comuns não pedem confirmação.
- Quem não pode servir simplesmente não confirma (não há botão de recusa).
- Os convocados precisam pertencer a uma pastoral com vaga na missa.
- Missas de última hora não entram no formulário de coleta.

## Funções por pastoral

Todos os perfis de login consultam o catálogo de funções; só o Administrador grava.
A consulta aceita `?pastoral={id}` e não restringe automaticamente ao Coordenador.

| Método e rota | Contrato |
| --- | --- |
| `GET funcoes/` | Array de funções por pastoral |
| `POST funcoes/` | Cria função com `{pastoral_id, nome}` |
| `PATCH funcoes/{id}/` | Atualiza a função; nome repetido na mesma pastoral é rejeitado |
| `DELETE funcoes/{id}/` | Exclui a função e limpa o vínculo nas escalações, preservando-as |

Definir a função de um membro já escalado usa a rota de escalação da tabela acima,
com o escopo da pastoral do membro, e não exige `EM_MONTAGEM`. Adicionar e remover
escalados continuam restritos à montagem.
