# Casos de Uso Expandido

> Atualizado em 04/11/2026 para refletir o sistema implementado. Referências: [diagrama de classes](../../diagramas/administrativo.plantuml) e [contratos](../../contracts/).

### [UC3.3] - [Visualizar o Calendário do Mês]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC3.3 |
| **Nome** | Visualizar o Calendário do Mês |
| **Ator Principal** | Pároco ou Administrador |
| **Atores Secundários / Interessados** | Nenhum |
| **Pré-condições** | 1. O ator está autenticado. |
| **Pós-condições (Sucesso)** | 1. O ator vê a grade do mês com as missas e as celebrações litúrgicas de cada dia. |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | Abre Missas. | Mostra a grade do mês com o status do calendário, as missas (horário, vagas e cor) e a celebração padrão de cada dia, com "+N" quando há opções. |
| **2** | Navega entre os meses. | Carrega o mês escolhido. |

---

#### Fluxos Alternativos e Extensões

| Identificador | Condição / Ponto de Extensão | Sequência de Ações |
| :---: | :--- | :--- |
| **1a** | **Celular** | Mostra a lista de dias com missa, com a celebração acima das missas. |

---

#### Fluxos de Exceção

_Nenhum._

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :--- | :--- |
| **RN-53** | Regra de Negócio | Missas mostram sempre todas as pastorais (sem filtro de pastoral). |
| **RN-54** | Regra de Negócio | A cor de fundo de cada horário é a cor litúrgica da missa; solenidade tem filete dourado. |

---

O Coordenador acompanha as missas pela tela de Escalas.
