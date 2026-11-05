# Documentação do Paróquia em Rede

Cada assunto tem uma referência principal. Os resumos apontam para os detalhes;
não crie outro modelo de dados ou outra lista de regras para representar o mesmo assunto.

| Pergunta | Referência | Manutenção |
| --- | --- | --- |
| Como trabalhar no repositório? | [AGENTS.md](../AGENTS.md) e os de [backend](../backend/AGENTS.md) e [frontend](../frontend/AGENTS.md) | Processo, limites, caminhos e comandos |
| Qual é a visão técnica e o estado atual? | [CONTEXTO_PROJETO.md](CONTEXTO_PROJETO.md) | Stack, arquitetura, entregas e pendências |
| Qual problema o produto resolve e qual é seu escopo? | [PRD](PRD-Paroquia-Em-Rede.md) | Objetivos, atores e catálogo de RF/UC |
| Quais são as regras vigentes? | [REGRAS_NEGOCIO.md](REGRAS_NEGOCIO.md) | Regras transversais e limites; contratos e UCs detalham cada fluxo |
| Quais entidades e relações existem? | [Diagrama de classes](diagramas/administrativo.plantuml) | Único modelo de dados, alinhado a models.py e migrations |
| O que cada ator faz? | [Casos de uso](casos-de-uso/) e [diagramas por RF](casos-de-uso/diagramas/) | Pré-condições, passos e exceções; RN/RNF devem ser citadas com o UC, pois seus números se repetem entre arquivos |
| Como consumir a API? | [Contratos](contracts/) | Métodos, rotas, entradas, respostas, erros e permissões |
| Como são as telas? | [Design](design/README.md), [DESIGN.md](design/DESIGN.md) e [PRODUCT.md](design/PRODUCT.md) | Aparência, navegação e acessibilidade |
| Como executar e testar? | [Notas backend](../backend/NOTAS-DESENVOLVIMENTO.md), [notas frontend](../frontend/NOTAS-DESENVOLVIMENTO.md) e [testes backend](../backend/tests/README.md) | Instruções operacionais e registros datados de validação |
| Quais são os limites de segurança? | [SECURITY.md](../SECURITY.md) | Controles e limites conhecidos |
| Como revisar mudanças? | [Revisão por Codex](codex-review.md) | Escopo e evidências de revisão |

## Contratos por área

- [Autenticação, sessão, perfis e pastorais](contracts/frontend-auth.md).
- [Membros e LGPD](contracts/frontend-membros.md).
- [Calendário do mês, horários, missas e importação litúrgica](contracts/calendario-liturgico.md).
- [Disponibilidade, escala, funções e convocação de última hora](contracts/missas-manuais.md).

## Planejamento e histórico

[Levantamento](contexto.md), [histórias de usuário](historias-de-usuario/),
[sprints](sprints/) e [revisão da issue 10](issues/issue-10-escopo-revisado.md)
registram requisitos e decisões de suas épocas. Preserve esse histórico; não use
um checkbox ou requisito antigo como prova de implementação. O modelo de caso de
uso em [casos_de_uso_expandido.md](casos-de-uso/casos_de_uso_expandido.md) é um template.

Em caso de divergência, confira código, testes e decisões registradas. Informe o
conflito ao mantenedor antes de mudar comportamento. A revisão documental não
autoriza alterar a aplicação para fazê-la coincidir com um texto antigo.

## Atualização junto com a mudança

Antes de implementar, o agente apresenta impacto e conflitos conforme o
[AGENTS.md](../AGENTS.md#2-avaliação-antes-de-alterar). Durante a mesma tarefa,
atualiza as fontes afetadas e seus links. Diagramas com SVG versionado exigem que
fonte e imagem sejam atualizados juntos. Não é necessário editar todos os arquivos
em toda tarefa, apenas os que descrevem o comportamento alterado.

A consolidação de 05/11/2026 conferiu estaticamente os contratos e os fluxos de
RF 1 a RF 9 contra views, serializers, serviços e os consumidores relevantes.
O diagrama foi comparado com o modelo implementado. Essa conferência não equivale
a execução integral da aplicação, auditoria de produção ou homologação do piloto.
