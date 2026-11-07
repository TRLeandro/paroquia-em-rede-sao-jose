# Casos de Uso Expandido

> **Modelo-alvo aprovado em 05/11/2026; implementado nesta branch.** Autorização e alcance: [regras, seção 2](../../REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo). Demais condições de domínio permanecem, salvo transições explicitadas.

### [UC3.4] - [Excluir as Missas do Mês]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC3.4 |
| **Autorização-alvo** | missas.excluir_mes; dependências e alcance conforme catálogo |
| **Nome** | Excluir as Missas do Mês |
| **Ator Principal** | Usuário autorizado para a ação (ou raiz) |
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
| **RN-24** | Regra de Negócio | Exige missas.excluir_mes global; afeta todas as pastorais. |

---

Excluir uma única missa é o UC 4.5.
