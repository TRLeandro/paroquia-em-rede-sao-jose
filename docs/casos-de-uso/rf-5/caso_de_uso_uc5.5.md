# Casos de Uso Expandido

> Atualizado em 04/11/2026 para refletir o sistema implementado. Referências: [diagrama de classes](../../diagramas/administrativo.plantuml) e [contratos](../../contracts/).

### [UC5.5] - [Visualizar a Escala e Baixar o PDF]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC5.5 |
| **Nome** | Visualizar a Escala e Baixar o PDF |
| **Ator Principal** | Pároco, Administrador ou Coordenador |
| **Atores Secundários / Interessados** | Nenhum |
| **Pré-condições** | 1. O ator está autenticado. |
| **Pós-condições (Sucesso)** | 1. O ator vê a escala do mês e pode baixar o PDF. |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | Abre Escalas. | Mostra a grade do mês com a ocupação de cada missa e o status da escala. |
| **2** | Escolhe a pastoral (Pároco e Admin, pelo seletor em pop-up). | Filtra a escala. |
| **3** | Clica em Baixar PDF. | Gera o PDF no formato da escala impressa: dia, dia da semana, horário, grupo (nomes) e nome da missa, com o fundo na cor litúrgica. |

---

#### Fluxos Alternativos e Extensões

| Identificador | Condição / Ponto de Extensão | Sequência de Ações |
| :---: | :--- | :--- |
| **2a** | **Coordenador** | Vê só a própria pastoral. |

---

#### Fluxos de Exceção

_Nenhum._

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :--- | :--- |
| **RN-05** | Regra de Negócio | Escalas só são visíveis a Admin, Pároco e Coordenador da pastoral. |
| **RNF-1.3** | Requisito Não Funcional | O PDF mostra só nomes, sem telefones ou dados sensíveis. |

---

Membros recebem só o próprio PDF pelo WhatsApp.
