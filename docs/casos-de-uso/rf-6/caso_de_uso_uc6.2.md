# Casos de Uso Expandido

> **Modelo-alvo aprovado em 05/11/2026; implementado nesta branch.** Autorização e alcance: [regras, seção 2](../../REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo). Demais condições de domínio permanecem, salvo transições explicitadas.

### [UC6.2] - [Consultar Disponibilidades]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC6.2 |
| **Autorização-alvo** | disponibilidades.consultar; dependências e alcance conforme catálogo |
| **Nome** | Consultar Disponibilidades |
| **Ator Principal** | Usuário autorizado para a ação (ou raiz) |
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
| **RN-07** | Regra de Negócio | Consultar disponibilidades exige disponibilidades.consultar no alcance de cada pastoral. |
| **RN-24** | Regra de Negócio | Os disponíveis aparecem em ordem de resposta (FIFO). |

---

O painel geral mostra quantos membros já responderam.
