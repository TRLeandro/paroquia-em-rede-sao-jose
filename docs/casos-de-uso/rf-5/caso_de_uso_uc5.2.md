# Casos de Uso Expandido

> Atualizado em 05/11/2026 para refletir o sistema implementado. Referências: [diagrama de classes](../../diagramas/administrativo.plantuml) e [contratos](../../contracts/).

### [UC5.2] - [Gerar a Escala Prévia]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC5.2 |
| **Nome** | Gerar a Escala Prévia |
| **Ator Principal** | Pároco, Administrador ou Coordenador |
| **Atores Secundários / Interessados** | Sistema |
| **Pré-condições** | 1. Calendário HOMOLOGADO.<br>2. Escala EM_COLETA com prazo encerrado, ou EM_MONTAGEM. |
| **Pós-condições (Sucesso)** | 1. As vagas restantes de cada missa são preenchidas e a escala fica EM_MONTAGEM. |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | Em Escalas, clica em Gerar escala prévia. | Aloca os disponíveis de cada missa até completar as vagas. |
| **2** | Se quiser, aplica outro algoritmo (Rodízio ou FIFO). | Refaz a alocação com o algoritmo escolhido. |

---

#### Fluxos Alternativos e Extensões

| Identificador | Condição / Ponto de Extensão | Sequência de Ações |
| :---: | :--- | :--- |
| **1a** | **Coordenador** | Gera só para a própria pastoral. |

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **1b** | **Coleta ainda aberta** | Recusa com coleta_aberta. |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :--- | :--- |
| **RN-10** | Regra de Negócio | Rodízio: prioriza quem serviu menos vezes (todas as escalações acumuladas). |
| **RN-11** | Regra de Negócio | Desempate pela ordem de resposta (FIFO) e depois pelo identificador do membro. |
| **RN-12** | Regra de Negócio | Nunca escala o mesmo membro duas vezes na mesma missa. |
| **RN-63** | Regra de Negócio | Gerar prévia preserva escalações existentes. Aplicar algoritmo refaz as automáticas e manuais no escopo; convocações diretas são preservadas nas duas operações. |

---

Repetir a geração não duplica escalações.
