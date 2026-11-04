# Casos de Uso Expandido

> Atualizado em 04/11/2026 para refletir o sistema implementado. Referências: [diagrama de classes](../../diagramas/administrativo.plantuml) e [contratos](../../contracts/).

### [UC4.5] - [Excluir Missa]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC4.5 |
| **Nome** | Excluir Missa |
| **Ator Principal** | Pároco ou Administrador |
| **Atores Secundários / Interessados** | Membros escalados |
| **Pré-condições** | 1. A missa existe. |
| **Pós-condições (Sucesso)** | 1. A missa é apagada com suas escalações e disponibilidades. |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | No pop-up da missa, clica em Excluir (à esquerda do rodapé). | Pede confirmação. |
| **2** | Confirma. | Apaga e atualiza a grade. |

---

#### Fluxos Alternativos e Extensões

| Identificador | Condição / Ponto de Extensão | Sequência de Ações |
| :---: | :--- | :--- |
| **1a** | **Calendário homologado** | A exclusão continua permitida (cancelamento de missa). |

---

#### Fluxos de Exceção

_Nenhum._

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :--- | :--- |
| **RN-32** | Regra de Negócio | Só Pároco e Admin excluem missas. |

---

Para apagar todas as missas do mês, ver UC 3.4.
