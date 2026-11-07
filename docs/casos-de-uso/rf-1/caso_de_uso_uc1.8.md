# Casos de Uso Expandido

> **Modelo-alvo aprovado em 05/11/2026; implementado nesta branch.** Autorização e alcance: [regras, seção 2](../../REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo). Demais condições de domínio permanecem, salvo transições explicitadas.

### [UC1.8] - [Revogar Consentimento]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC1.8 |
| **Autorização-alvo** | lgpd.revogar; dependências e alcance conforme catálogo |
| **Nome** | Revogar Consentimento |
| **Ator Principal** | Usuário autorizado para a ação (ou raiz) |
| **Atores Secundários / Interessados** | Membro ou Responsável |
| **Pré-condições** | 1. O titular pediu a revogação à secretaria. |
| **Pós-condições (Sucesso)** | 1. Os dados pessoais do membro são anonimizados na hora e ele é desativado. |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | No perfil, clica em Revogar consentimento. | Pede para digitar o nome completo como confirmação. |
| **2** | Digita o nome e confirma. | Anonimiza os dados e desativa o membro. |

---

#### Fluxos Alternativos e Extensões

_Nenhum._

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **2a** | **Nome não confere** | Não executa a revogação. |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :--- | :--- |
| **RN-49** | Regra de Negócio | Exigir lgpd.revogar na pastoral e confirmação nominal; irreversível. Proteger raiz e Pessoa vinculada. |

---

A revogação atende o direito do titular previsto no termo LGPD.
