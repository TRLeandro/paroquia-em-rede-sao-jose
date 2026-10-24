# Calendário litúrgico mensal — #S2-BE-01

Contrato local alinhado à decisão do mantenedor para a issue #9.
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
