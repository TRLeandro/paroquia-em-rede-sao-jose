# Casos de Uso Expandido

> Atualizado em 04/11/2026 para refletir o sistema implementado. Referências: [diagrama de classes](../../diagramas/administrativo.plantuml) e [contratos](../../contracts/).

### [UC5.6] - [Excluir a Escala do Mês]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC5.6 |
| **Nome** | Excluir a Escala do Mês |
| **Ator Principal** | Pároco ou Administrador |
| **Atores Secundários / Interessados** | Membros escalados |
| **Pré-condições** | 1. O mês tem escalações. |
| **Pós-condições (Sucesso)** | 1. Os servidores escalados do mês são removidos; as missas ficam.<br>2. A escala volta para a montagem (ou rascunho, se a coleta não tinha começado). |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | Clica em Excluir escala (ponta direita do cabeçalho). | Pede confirmação. |
| **2** | Confirma. | Remove as escalações e atualiza o status. |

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
| **RN-20** | Regra de Negócio | Só Pároco e Admin excluem a escala. |

---

Para apagar também as missas, ver UC 3.4.
