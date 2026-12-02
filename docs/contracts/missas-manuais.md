# Escala do mês, disponibilidade e missa de última hora

> **Contrato da implementação local.** Autorização por ação e alcance conforme o [catálogo](../REGRAS_NEGOCIO.md#27-catálogo-de-planejamento). Este documento não comprova implantação em produção.

Contrato atual da API (base `/api/`). Fonte: `backend/administrativo/calendario_views.py` e
`services/escala.py`. O calendário do mês e as missas estão em
[calendario-liturgico.md](calendario-liturgico.md).

Escopo significa as pastorais concedidas para a permissão daquela ação. Consultar e editar podem ter alcances distintos. Ações mensais globais atingem todas as pastorais; não podem ser limitadas por um filtro. O envio usa `enviar-para-aprovacao` e o status `AGUARDANDO_APROVACAO`, implementados no código.

## Ciclo da escala

| Método e rota | Quem | Regra |
| --- | --- | --- |
| `POST escalas-mes/{id}/abrir-coleta/` `{fim_coleta}` | `coleta.abrir` | Exige calendário homologado e escala em `RASCUNHO`; prazo futuro. Envia o link de disponibilidade a cada membro apto |
| `GET/PUT publico/disponibilidade/{token}/` | Membro ou responsável, sem login | PUT `{missas: [...]}` substitui a seleção inteira. Cada missa inclui `comunidade_id`, `comunidade_nome` e `comunidade_sigla` (nulos quando sem comunidade). O link deixa de valer no fim do prazo ou fora de `EM_COLETA` |
| `POST escalas-mes/{id}/gerar-escala-previa/` `{algoritmo}` | `escalas.gerar_previa` | Depois do prazo da coleta. `algoritmo` é `RODIZIO` (padrão) ou `FIFO`. Preenche as vagas restantes, sorteia a função de cada escalado entre suas habilidades (sem repetir na missa, filtrando pelo tipo da missa), ignora missas de última hora e passa para `EM_MONTAGEM` (o Beat também faz essa transição no fim do prazo) |
| `GET escalas-mes/{id}/escala/` | `escalas.consultar` | `{status_escala, missas[{..., comunidade_id, comunidade_nome, comunidade_sigla, escalados, disponiveis}]}`; cada membro traz `pastoral_id` |
| `POST missas/{id}/escalacoes/` `{membro_id}` | `escalas.adicionar` | Escalar manualmente; pode passar das vagas, mas exige membro ativo, aprovado e com o termo LGPD aceito |
| `DELETE missas/{id}/escalacoes/{membro_id}/` | `escalas.remover`, em `EM_MONTAGEM` | Pastoral do membro |
| `PATCH missas/{id}/escalacoes/{membro_id}/funcao/` `{funcao_id}` | `escalas.definir_funcao` | Função do servidor na missa (`null` limpa). A função precisa ser da pastoral do membro e valer para o tipo da missa. Bloqueado com escala `PUBLICADA` |
| `POST escalas-mes/{id}/enviar-para-aprovacao/` | `escalas.enviar_aprovacao` | Usuário com permissão global envia; passa para `AGUARDANDO_APROVACAO` |
| `POST escalas-mes/{id}/publicar/` | `escalas.publicar` | De `EM_MONTAGEM` ou `AGUARDANDO_APROVACAO` (exige permissão global própria). Envia a cada escalado o PDF individual compacto pelo WhatsApp (com sigla da comunidade no horário, se houver) |
| `POST escalas-mes/{id}/excluir-escala/` | `escalas.excluir` | Remove só as escalações comuns; preserva missas, disponibilidades e convocações diretas. De `PUBLICADA` ou `AGUARDANDO_APROVACAO`, volta a `EM_MONTAGEM`; nos outros estados, mantém o status |
| `GET escalas-mes/{id}/pdf/?pastoral=&comunidade=` | `escalas.exportar_pdf` | PDF conforme `pdf_modelo` da instituição: `padrao` (A4 retrato por missa) ou `grade_pastorais` (A4 paisagem com `DATA`, `DIA DA SEMANA`, `PROGRAMAÇÃO`, `HORÁRIO/LOCAL`, colunas restritas às pastorais do alcance autorizado, `"x"` quando vazio e `LISTA DE PRESENÇA`), ambos com cabeçalho/logo configuráveis e filtro opcional `?comunidade={id}` |

Lembrete da véspera: tarefa a cada 10 minutos para missas futuras nas próximas
24 horas, de meses publicados ou com convocação direta. É um aviso por escalação
(`lembrete_enviado_em`); falha do gateway limpa a marca para nova tentativa na próxima
rodada. Menores recebem no telefone do responsável.

## Missa de última hora

Na interface é a terceira opção de "Nova missa", em Missas (pop-up). Não existe tela própria.

| Método e rota | Quem | Regra |
| --- | --- | --- |
| `POST missas/ultima-hora/` | `convocacoes.criar` | Corpo da missa (aceita `comunidade_id` opcional ativo) + `membros: [ids]` + `funcoes: {membro_id: funcao_id}` opcional. Data no passado é rejeitada. Exige calendário do mês homologado. Cria a missa e as escalações (`convocacao_direta=true`) na mesma transação e envia o link de ciência |
| `GET missas/{id}/ciencias/` | `convocacoes.consultar_ciencias` | `[{membro_id, nome, funcao, confirmado_em}]` |
| `GET/POST publico/ciencia/{token}/` | Convocado, sem login | Confirmação idempotente; `missa` inclui `comunidade_id`, `comunidade_nome` e `comunidade_sigla`. O link expira no início da missa |

- A ciência fica em `Disponibilidade.data_resposta` daquela missa, nunca em `Escalacao`.
- Só existe ciência na última hora; missas comuns não pedem confirmação.
- Quem não pode servir simplesmente não confirma (não há botão de recusa).
- Os convocados precisam pertencer a uma pastoral com vaga na missa.
- Missas de última hora não entram no formulário de coleta.

## Funções por pastoral

Cada operação do catálogo de funções exige sua permissão `funcoes.*` no alcance da pastoral.
A consulta aceita `?pastoral={id}`, sem permitir filtro fora do alcance autorizado.

| Método e rota | Contrato |
| --- | --- |
| `GET funcoes/` | Array de funções por pastoral |
| `POST funcoes/` | Cria função com `{pastoral_id, nome, tipos_missa?}`; `tipos_missa` padrão é `[COMUM, DOMINICAL, SOLENE, OUTRA]` |
| `PATCH funcoes/{id}/` | Atualiza a função; nome repetido na mesma pastoral é rejeitado |
| `DELETE funcoes/{id}/` | Exclui função sem uso; se usada em escalas, arquiva e preserva o vínculo histórico |

Definir a função de um membro já escalado usa a rota de escalação da tabela acima,
com o escopo da pastoral do membro, e não exige `EM_MONTAGEM`, mas é bloqueada em `PUBLICADA`. Adicionar e remover
escalados continuam restritos à montagem.

### Limite da indicação de prazo no frontend

A API usa o prazo livre `fim_coleta`. Texto e medidor do formulário público ainda usam cinco dias fixos como referência visual. Detalhes e evidência estão nas [regras, seção 12](../REGRAS_NEGOCIO.md#limite-da-indicação-de-prazo-no-frontend).
