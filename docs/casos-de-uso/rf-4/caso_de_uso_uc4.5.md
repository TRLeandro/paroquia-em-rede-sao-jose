# Casos de Uso Expandido

> **Modelo-alvo aprovado em 05/11/2026; implementado nesta branch.** Autorização e alcance: [regras, seção 2](../../REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo). Demais condições de domínio permanecem, salvo transições explicitadas.

### [UC4.5] - [Excluir Missa]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC4.5 |
| **Autorização-alvo** | missas.excluir; dependências e alcance conforme catálogo |
| **Nome** | Excluir Missa |
| **Ator Principal** | Usuário autorizado para a ação (ou raiz) |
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
| **RN-32** | Regra de Negócio | A operação exige sua permissão específica global sobre missas. |

---

Para apagar todas as missas do mês, ver UC 3.4.
