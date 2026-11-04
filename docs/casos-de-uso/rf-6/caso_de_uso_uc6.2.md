# Casos de Uso Expandido

> Atualizado em 04/11/2026 para refletir o sistema implementado. Referências: [diagrama de classes](../../diagramas/administrativo.plantuml) e [contratos](../../contracts/).

### [UC6.2] - [Consultar Disponibilidades]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC6.2 |
| **Nome** | Consultar Disponibilidades |
| **Ator Principal** | Pároco, Administrador ou Coordenador |
| **Atores Secundários / Interessados** | Nenhum |
| **Pré-condições** | 1. Coleta aberta ou encerrada. |
| **Pós-condições (Sucesso)** | 1. O ator vê, por missa, quem marcou disponibilidade. |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | Em Escalas, clica numa missa. | Mostra os escalados e a lista de disponíveis na ordem de resposta. |

---

#### Fluxos Alternativos e Extensões

_Nenhum._

---

#### Fluxos de Exceção

_Nenhum._

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :--- | :--- |
| **RN-07** | Regra de Negócio | O Coordenador vê só a própria pastoral; Pároco e Admin veem todas. |
| **RN-24** | Regra de Negócio | Os disponíveis aparecem em ordem de resposta (FIFO). |

---

O painel geral mostra quantos membros já responderam.
