# Calendário do mês, missas e calendário litúrgico

Contrato atual da API (base `/api/`). Fonte: `backend/administrativo/mvp_views.py`,
`mvp_serializers.py` e `services/calendario_liturgico.py`. Erros seguem
`{"detail": "...", "code": "..."}`. Datas de resposta usam `America/Sao_Paulo` com offset.

## Mês (`EscalaMes`)

Um registro por `(ano, mes)`, compartilhado por todas as pastorais. Tem dois status:

| Campo | Valores | Significado |
| --- | --- | --- |
| `status_calendario` | `EM_ELABORACAO` → `HOMOLOGADO` | Calendário de missas do mês |
| `status_escala` | `RASCUNHO` → `EM_COLETA` → `EM_MONTAGEM` → `AGUARDANDO_PAROCO` → `PUBLICADA` | Escala dos servidores |

| Método e rota | Quem | Regra |
| --- | --- | --- |
| `GET escalas-mes/?ano=&mes=` | Todos os perfis | Coordenador só no escopo da própria pastoral |
| `POST escalas-mes/` `{ano, mes}` | Pároco, Admin | `409 mes_existente` se já existir |
| `POST escalas-mes/{id}/gerar-missas/` | Pároco, Admin | Só com calendário em elaboração. Cria uma missa por ocorrência dos horários semanais; instantes já existentes são mantidos. Resposta `{criadas, mantidas}` |
| `POST escalas-mes/{id}/homologar-calendario/` | Pároco, Admin | Exige ao menos uma missa (`400 sem_missas`). Depois disso, criar, editar e gerar missas retorna `409 calendario_homologado` |
| `POST escalas-mes/{id}/excluir-missas/` | Pároco, Admin | Apaga as missas do mês (com escalas, disponibilidades e convocações) e volta o mês para `EM_ELABORACAO`/`RASCUNHO` |

## Missas e horários semanais

| Método e rota | Quem | Regra |
| --- | --- | --- |
| `GET missas/?escala_mes=&pastoral=` | Pároco, Admin | |
| `POST missas/`, `PATCH/DELETE missas/{id}/` | Pároco, Admin | Criar e editar só com calendário em elaboração. Excluir vale mesmo homologado (cancelamento) |
| `GET/POST horarios-semanais/`, `PATCH/DELETE horarios-semanais/{id}/` | Pároco, Admin | Grade fixa usada por "Gerar missas do mês" |

Missa: `{id, escala_mes, nome, data, cor_liturgica, tipo_missa, vagas[{pastoral_id, pastoral_nome, vagas}], ultima_hora, celebracao_id}`.

- `tipo_missa`: `COMUM` (Missa Semanal), `DOMINICAL` (Missa Dominical ou, aos sábados, Vigília Dominical) e `SOLENE` (Solenidade).
- `cor_liturgica`: `VERDE`, `BRANCO`, `VERMELHO`, `ROXO`, `ROSA`.
- `vagas` omitidas no POST copiam `ConfiguracaoTipoMissa`; `[]` significa nenhuma pastoral; PATCH sem `vagas` preserva as existentes.
- A missa não pode ser transferida para outro mês.
- `ultima_hora` (só leitura) indica missa criada pela convocação de última hora.

## Calendário litúrgico (celebrações do dia)

O Administrador importa o `.ics` do ano (formato do GCatholic, Brasil). Cada evento vira
uma `CelebracaoLiturgica` `{id, data, nome, cor_liturgica, grau, tipo_missa, padrao}`.

- **Cor:** vem do símbolo no início do `SUMMARY` (verde, branco, vermelho, roxo).
  Domingo III do Advento e Domingo IV da Quaresma ficam `ROSA`.
- **Grau:** `S` solenidade, `F` festa, `M` memória, `m` memória facultativa, vazio dia comum.
- **Tipo sugerido:** `SOLENE` em solenidade, `DOMINICAL` em domingo, `COMUM` nos demais.
- **Padrão do dia:** um dia pode ter várias celebrações. A padrão segue
  S > F > domingo > M > dia comum > m (memória facultativa nunca é padrão).

| Método e rota | Quem | Regra |
| --- | --- | --- |
| `POST calendario-liturgico/importar/` (multipart `arquivo`, `confirmar`) | Admin | Sem `confirmar`: só a prévia `{ano, dias, celebracoes, dias_com_opcoes, cores, ja_existe, mantidas}`. Com `confirmar=true`: grava. Arquivo até 2 MB, UTF-8, de um único ano; senão `400 arquivo_invalido` |
| `GET calendario-liturgico/anos/` | Admin | `[{ano, dias, celebracoes, dias_com_opcoes, importado_em}]` |
| `GET calendario-liturgico/?ano=&mes=` | Pároco, Admin | Celebrações do período (`ano` obrigatório) |

**Reimportar um ano** substitui as celebrações dele, exceto as que já estão em alguma
missa (essas são mantidas e só têm cor, grau e tipo atualizados). As missas não mudam.

**Uso nas missas:**

- "Gerar missas do mês" usa a celebração padrão do dia: nome e cor vêm dela e o tipo vira
  `SOLENE` em solenidade. Dia sem celebração importada usa os dados do horário semanal.
- Pároco e Admin trocam a celebração missa a missa (`celebracao_id`). A celebração precisa
  ser do mesmo dia da missa (`400` se não for). Com celebração escolhida, o servidor grava
  o nome e a cor dela, ignorando os valores enviados.
- `celebracao_id: null` é a missa **personalizada**: nome e cor livres.
- Se a missa mudar de dia, a celebração antiga é desvinculada.

Na interface: Configurações mostra os anos importados e o pop-up "Importar calendário"
com a prévia; a grade de Missas mostra a celebração padrão de cada dia (com "+N" quando
há opções); o pop-up da missa lista as celebrações do dia e a opção "Personalizada",
e trava título e cor enquanto uma celebração estiver escolhida.

Testes: `python manage.py test tests --tag=calendario-liturgico`.
