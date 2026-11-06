# Casos de Uso Expandido

> Atualizado em 04/11/2026 para refletir o sistema implementado. Referências: [diagrama de classes](../../diagramas/administrativo.plantuml) e [contratos](../../contracts/).

### [UC3.4] - [Excluir as Missas do Mês]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC3.4 |
| **Nome** | Excluir as Missas do Mês |
| **Ator Principal** | Pároco ou Administrador |
| **Atores Secundários / Interessados** | Membros escalados |
| **Pré-condições** | 1. O mês tem missas. |
| **Pós-condições (Sucesso)** | 1. As missas do mês são apagadas, com escalas, disponibilidades e convocações.<br>2. O mês volta para EM_ELABORACAO e RASCUNHO. |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | Clica em Excluir missas (ponta direita do cabeçalho). | Pede confirmação com aviso de que não pode ser desfeito. |
| **2** | Confirma. | Apaga e recarrega a grade. |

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
| **RN-24** | Regra de Negócio | Só Pároco e Admin excluem as missas do mês. |

---

Excluir uma única missa é o UC 4.5.
