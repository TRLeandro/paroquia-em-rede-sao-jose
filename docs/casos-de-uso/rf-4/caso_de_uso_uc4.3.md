# Casos de Uso Expandido

> **Modelo-alvo aprovado em 05/11/2026; implementado nesta branch.** Autorização e alcance: [regras, seção 2](../../REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo). Demais condições de domínio permanecem, salvo transições explicitadas.

### [UC4.3] - [Editar Missa]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC4.3 |
| **Autorização-alvo** | missas.editar; dependências e alcance conforme catálogo |
| **Nome** | Editar Missa |
| **Ator Principal** | Usuário autorizado para a ação (ou raiz) |
| **Atores Secundários / Interessados** | Nenhum |
| **Pré-condições** | 1. Calendário do mês em EM_ELABORACAO. |
| **Pós-condições (Sucesso)** | 1. A missa fica atualizada; a celebração escolhida define título e cor. |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | Clica na missa na grade. | Abre o pop-up "Detalhes da missa". |
| **2** | Altera dia, horário, celebração (ou Personalizada), categoria ou vagas e salva. | Grava as alterações. |

---

#### Fluxos Alternativos e Extensões

| Identificador | Condição / Ponto de Extensão | Sequência de Ações |
| :---: | :--- | :--- |
| **2a** | **Missa muda de dia** | A celebração do dia antigo é desvinculada. |

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **2b** | **Calendário homologado** | O pop-up mostra só os detalhes, sem Salvar. |
| **2c** | **Celebração de outro dia** | Recusa com 400. |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :--- | :--- |
| **RN-58** | Regra de Negócio | Com celebração escolhida, o servidor grava o nome e a cor dela, ignorando valores enviados. |
| **RN-59** | Regra de Negócio | Uma missa não pode ser transferida para outro mês. |

---

Editar celebração exige missas.editar e consulta litúrgica necessária.
