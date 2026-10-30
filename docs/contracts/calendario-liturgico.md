# Calendário litúrgico mensal — #S2-BE-01 e #S2-FE-01

Contrato local da API mensal (issue #9) e decisões de escopo do frontend (issue #10).
Referências: [sprint 2](../sprints/sprint-2.md) e
[UC3.2](../casos-de-uso/rf-3/caso_de_uso_uc3.2.md).

## Edição

`PUT /api/calendarios/{id}/` aceita `ano`, `mes` e `descricao` por
Coordenador, Pároco ou Administrador, somente no estado `RASCUNHO`.
Sem autenticação retorna 401; sem perfil de gestão retorna 403;
em outro estado retorna 400. O mês deve ser válido e o par ano/mês único.
Status e metadados de criação/aprovação são somente leitura.
O endpoint não edita celebrações individuais.
Homologação e exclusão permanecem restritas a Pároco/Administrador.

## Consulta por ano

`GET /api/calendarios/?ano=2026` filtra pelo ano informado.
Sem `ano`, retorna a listagem sem filtro de ano. Quando fornecido, o parâmetro
precisa ser inteiro; texto, valor fracionário ou vazio retorna 400 com erro
no campo `ano`. Não há restrição adicional a anos futuros.

## Texto preparado para atualizar a issue #9

Atualização pendente de aprovação para publicação no GitHub:

- Substituir a linha conjunta de PUT/DELETE por:
  - `PUT /api/calendarios/{id}/` — Coordenador, Pároco ou Admin; somente em `RASCUNHO`.
  - `DELETE /api/calendarios/{id}/` — Pároco ou Admin.
- Explicitar que a edição mensal altera `ano`, `mes` e `descricao`.
- Acrescentar a validação do filtro opcional `ano`: inteiro ou resposta 400.
- Acrescentar ao aceite: os três perfis editam rascunhos; nenhum edita
  calendários pendentes, publicados ou cancelados pelo PUT.

A rota de submissão para homologação e a devolução para ajustes continuam sem
contrato definido. O teste de submissão permanece ignorado por essa lacuna;
esta alteração não define novas transições de estado.

## Frontend — #S2-FE-01

### Escopo revisado em 25/10/2026

O mantenedor aprovou a grade mensal do [protótipo publicado](https://davirsuassuna.github.io/Paroquia-Em-Rede/prototipo/#calendario),
substituindo os cards anuais e o formulário separado de abertura descritos no
planejamento original. O recorte atualizado está na [Sprint 2](../sprints/sprint-2.md).
O [rascunho de atualização da issue #10](../issues/issue-10-escopo-revisado.md)
aguarda revisão e publicação pelo mantenedor; a decisão local não altera o GitHub.

A tela `/calendario` apresenta:

- Grade diária com navegação mensal, inclusive entre anos, horários, postos,
  destaque para solenidades, seleção de celebração e badge de status do mês.
- Painel lateral de 320 px no desktop, com data, horário, título litúrgico,
  cor litúrgica, servidores, categoria e seleção de Coroinhas/Acólitos.
  No celular, o formulário fica abaixo da grade, sem rolagem horizontal da página.
- “Abrir mês” no cabeçalho quando o mês selecionado ainda não existir. A abertura
  usa o ano e o mês selecionados e cria um calendário em `RASCUNHO`.
- “Submeter para o Pároco” no cabeçalho do coordenador para calendários em elaboração.
- “Homologar calendário” para Pároco/Administrador, oculto para coordenadores,
  com modal de confirmação. Cancelar não envia homologação.

A homologação pode partir de `RASCUNHO` ou `PENDENTE_APROVACAO`, como a API permite.
Celebrações de calendários fora de `RASCUNHO` são apresentadas somente para consulta
nesta interface. A exclusão de uma celebração exige confirmação.

### Operações e disponibilidade

| Operação | Mock | HTTP |
| --- | --- | --- |
| Consultar calendários por ano | Disponível | `GET /api/calendarios/?ano=...` |
| Abrir o mês selecionado | Disponível | `POST /api/calendarios/` com `ano`, `mes` e `descricao` vazia |
| Homologar o calendário | Disponível | `PATCH /api/calendarios/{id}/homologar/` com `{"acao": "APROVAR"}` |
| Submeter ao Pároco | `RASCUNHO` → `PENDENTE_APROVACAO` | Contrato pendente; `suportaSubmissao=false` |
| Consultar, criar, editar e excluir celebrações | Disponível em memória | Contrato pendente; `suportaCelebracoes=false` |

O desenvolvimento separado permite validar o frontend com mock antes da integração
completa. A ausência dos contratos pendentes não é defeito nem impedimento ao aceite
deste recorte frontend. No modo HTTP, a interface informa indisponibilidade e
desabilita essas ações, sem fallback, requisições inventadas ou sucesso simulado.
Consulta indisponível não é apresentada como grade vazia de uma consulta bem-sucedida.

### Dados de celebração e integração futura

O [DTO do frontend](../../frontend/src/app/core/models/calendario.model.ts) contém
`id`, `calendario_id`, `data` (AAAA-MM-DD), `horario` (HH:mm), `titulo`, `cor`,
`servidores`, `categoria`, `coroinhas` e `acolitos`. O formulário exige título,
data válida no mês selecionado, horário válido, quantidade inteira positiva de
servidores e pelo menos uma pastoral. No mock, criar, editar e excluir altera os
dados em memória e atualiza a grade e os totais; recarregar a aplicação restaura
as fixtures fictícias.

Esse DTO é uma fronteira do frontend, não um novo contrato HTTP. Quando o backend
estiver disponível, a integração deverá mapear seu contrato para esse DTO,
implementar `listarCelebracoes`, `salvarCelebracao`, `excluirCelebracao` e
`submeter` no [adaptador HTTP](../../frontend/src/app/core/services/calendario-backend.ts)
e habilitar as capacidades correspondentes. Os testes deverão validar essa
integração, incluindo autorização e persistência no servidor.

### Limites de escopo e validação

A interface de grade e celebrações aprovada não conclui S2-FE-02 e S2-FE-03.
Alternância lista/calendário, filtros e vagas por pastoral continuam em S2-FE-02;
fluxos específicos de missa manual/esporádica e convocação de última hora, com
seleção de membros e mensagem de urgência, continuam em S2-FE-03. Geração automática
é responsabilidade do backend. Solicitação/devolução para ajustes e edição/exclusão
do registro mensal não integram este recorte de interface; os endpoints mensais
existentes não são removidos nem alterados por essa decisão.

### Integração com a consulta de missas — #S2-FE-02

A rota `/calendario` mantém a gestão mensal como seção inicial e oferece
“Missas e vagas” para a consulta em lista ou calendário da issue #12. Alternar
entre as seções preserva o formulário de gestão e a seleção da consulta.
A consulta só é carregada quando essa seção é aberta pela primeira vez.

Os adaptadores permanecem distintos: a gestão usa `CalendarioService` e suas
capacidades; a consulta usa `MissaService` e `GET /api/missas/` com `data_inicio`
e `data_fim`, conforme S2-BE-02. Seu resumo contém vagas por pastoral e escalados,
sem converter o DTO de edição em contrato HTTP. Os mocks são independentes e
não sincronizam edições de celebrações com a consulta de missas. A integração
real depende dos endpoints de celebrações e missas; falhas da consulta exibem
indisponibilidade sem afetar as ações mensais nem ativar mock em produção.

As verificações do frontend são `npm test -- --watch=false`, `npm run build`,
`npm run test:e2e:mock` e `npm run test:e2e:http`, executadas em `frontend/`.
Os cenários de calendário estão em
[`calendario.spec.ts`](../../frontend/e2e/calendario.spec.ts) e
[`http.spec.ts`](../../frontend/e2e/http.spec.ts).
E2E com HTTP interceptado comprova o comportamento diante das respostas simuladas,
sem comprovar integração real com API e banco. Checklists de planejamento ou
critérios de aceite não substituem evidência de execução dos testes.
