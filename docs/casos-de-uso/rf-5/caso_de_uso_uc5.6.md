# Casos de Uso Expandido

> **Modelo-alvo aprovado em 05/11/2026; implementado nesta branch.** Autorização e alcance: [regras, seção 2](../../REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo). Demais condições de domínio permanecem, salvo transições explicitadas.

### [UC5.6] - [Excluir a Escala do Mês]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC5.6 |
| **Autorização-alvo** | escalas.excluir; dependências e alcance conforme catálogo |
| **Nome** | Excluir a Escala do Mês |
| **Ator Principal** | Usuário autorizado para a ação (ou raiz) |
| **Atores Secundários / Interessados** | Membros escalados |
| **Pré-condições** | 1. O mês tem escalações. |
| **Pós-condições (Sucesso)** | 1. As escalações comuns são removidas; missas, disponibilidades e convocações diretas ficam.<br>2. De PUBLICADA ou AGUARDANDO_APROVACAO, a escala volta a EM_MONTAGEM; nos demais estados, mantém o status atual. |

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
| **RN-20** | Regra de Negócio | Excluir exige escalas.excluir global e afeta o mês inteiro. |

---

Para apagar também as missas, ver UC 3.4.
