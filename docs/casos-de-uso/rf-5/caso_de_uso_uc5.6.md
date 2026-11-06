# Casos de Uso Expandido

> Atualizado em 05/11/2026 para refletir o sistema implementado. Referências: [diagrama de classes](../../diagramas/administrativo.plantuml) e [contratos](../../contracts/).

### [UC5.6] - [Excluir a Escala do Mês]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC5.6 |
| **Nome** | Excluir a Escala do Mês |
| **Ator Principal** | Pároco ou Administrador |
| **Atores Secundários / Interessados** | Membros escalados |
| **Pré-condições** | 1. O mês tem escalações. |
| **Pós-condições (Sucesso)** | 1. As escalações comuns são removidas; missas, disponibilidades e convocações diretas ficam.<br>2. De PUBLICADA ou AGUARDANDO_PAROCO, a escala volta a EM_MONTAGEM; nos demais estados, mantém o status atual. |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | Clica em Excluir escala (ponta direita do cabeçalho). | Pede confirmação. |
| **2** | Confirma. | Remove as escalações comuns e atualiza o status quando aplicável. Uma nova publicação depois disso envia novos PDFs. |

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
