# Rascunho de atualização da issue #10 — S2-FE-01

> **Transição de acesso aprovada em 05/11/2026.** Menções abaixo a perfis fixos, promoção/rebaixamento, pastoral única ou aprovação pelo Pároco registram o sistema/planejamento anterior; não são requisitos do novo modelo. A referência atual é [usuários, permissões e modelos de grupo](../REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo). Implementação local concluída em 06/11/2026; comandos/resultados históricos abaixo não substituem as validações desta entrega.

> **Documento histórico.** Registra o planejamento original e não acompanha todas as decisões atuais (ex.: coleta com prazo livre em vez de 5 dias, sem relatórios de assiduidade, missa de última hora e perfis de acesso em pop-up, funções na escala, calendário litúrgico importado, hospedagem no Azure e Cloudflare). O comportamento vigente está no código, no [diagrama de classes](../diagramas/administrativo.plantuml), nos [contratos](../contracts/) e nas notas `backend/NOTAS-DESENVOLVIMENTO.md` e `frontend/NOTAS-DESENVOLVIMENTO.md`.

Texto preparado para revisão do mantenedor. **Não publicado no GitHub.**
Destino: [issue #10](https://github.com/DaviRSuassuna/Paroquia-Em-Rede/issues/10).
O corpo proposto abaixo registra as decisões aprovadas em 25/10/2026, sem marcar
a issue ou suas tarefas como concluídas. Referências locais:
[Sprint 2](../sprints/sprint-2.md) e [contrato](../contracts/calendario-liturgico.md).

---

## Corpo proposto

### Casos de Uso

RF 3: U.C 3.1 a U.C 3.4.

### Contexto e escopo revisado

Interface de calendário litúrgico mensal com grade diária, painel de celebrações,
submissão pelo coordenador e homologação pelo Pároco/Administrador.

Decisão do mantenedor em 25/10/2026: seguir a grade e o painel lateral do protótipo,
substituindo a descrição anterior de cards anuais e formulário separado com
seletores de ano/mês. No celular, o formulário fica abaixo da grade. O botão de
homologação é oculto para coordenadores, conforme o critério de permissão da issue.

<!-- prototipo:inicio -->
### Protótipo

- Tela: [Calendário litúrgico](https://davirsuassuna.github.io/Paroquia-Em-Rede/prototipo/#calendario).
- Design system: [`docs/design/DESIGN.md`](https://github.com/DaviRSuassuna/Paroquia-Em-Rede/blob/develop/docs/design/DESIGN.md).
- Os links mostram sempre a versão mais recente. Para propor mudança no protótipo: editar `docs/design/prototipo/index.html` numa branch, testar no navegador e abrir PR para a `develop` ([passo a passo](https://github.com/DaviRSuassuna/Paroquia-Em-Rede/blob/develop/docs/design/README.md#como-alterar-o-protótipo)).
<!-- prototipo:fim -->

### Checklist de Tarefas

- [ ] Manter `CalendarioService` com mock explícito e adaptador HTTP separado, sem fallback para mock em falhas da API.
- [ ] Construir grade diária do mês com navegação mensal, inclusive entre anos, badges de status, horários, postos e destaque para solenidades e celebração selecionada.
- [ ] Criar painel de celebrações com data, horário, título litúrgico, cor litúrgica, servidores, categoria e seleção de Coroinhas/Acólitos.
- [ ] Permitir criar, editar e excluir celebrações no mock, com confirmação de exclusão e atualização da grade e dos totais.
- [ ] Exibir “Abrir mês” no cabeçalho para um mês selecionado inexistente, criando-o em elaboração.
- [ ] Exibir “Submeter para o Pároco” no cabeçalho do coordenador para calendários em elaboração.
- [ ] Exibir “Homologar calendário” para Pároco/Administrador, com modal de confirmação.
- [ ] Seguir o protótipo e os tokens do `DESIGN.md`, com painel lateral de 320 px no desktop e formulário abaixo da grade no celular.
- [ ] Cobrir os fluxos e permissões com testes unitários e Playwright, incluindo cenários de indisponibilidade HTTP.

### Critérios de Aceite

- Coordenador não visualiza o botão de homologação.
- Pároco/Administrador consegue homologar após confirmação; cancelar não envia alteração e o sucesso atualiza o status.
- Navegação entre meses e anos funciona; um mês inexistente pode ser aberto em `RASCUNHO`.
- No mock, criar, editar e excluir preserva os campos e atualiza a grade e os totais; cancelar a exclusão não remove a celebração.
- O formulário exige título, data válida no mês selecionado, horário válido, quantidade inteira positiva de servidores e pelo menos uma pastoral.
- Celebrações de calendários fora de `RASCUNHO` ficam somente para consulta.
- No mock, submeter muda `RASCUNHO` para `PENDENTE_APROVACAO`; homologar muda o calendário para `PUBLICADO`.
- A tela segue a referência com as adaptações aprovadas, funciona no desktop e em celulares de 360–480 px e não causa rolagem horizontal da página.
- Listagem, abertura do mês e homologação usam os contratos HTTP existentes. Submissão e gestão de celebrações são validadas com mock enquanto seus contratos de backend estiverem pendentes.
- No modo HTTP, operações sem contrato ficam indisponíveis com aviso, sem fallback ou simulação de sucesso. Essa dependência não impede o aceite deste recorte frontend com mock; a integração será validada quando os contratos estiverem disponíveis.

### Limites e dependências

Os dados e operações do mock ficam em memória; recarregar a aplicação restaura as
fixtures fictícias. O DTO de celebração é uma fronteira do frontend, não um novo
contrato HTTP. Testes HTTP interceptados não comprovam integração real com banco.

A grade e o formulário desta issue atendem à interface aprovada, sem concluir as
outras issues da Sprint 2:

- S2-FE-02: alternância lista/calendário, filtros e contadores de vagas por pastoral.
- S2-FE-03: fluxos específicos de missa manual/esporádica e convocação de última hora, com seleção de membros e mensagem de urgência.
- Backend: geração automática, persistência, autorização e contratos pendentes.

Solicitação/devolução para ajustes e edição/exclusão do registro mensal não
integram este recorte de interface. Essa decisão não remove nem altera os
endpoints mensais existentes.
