# Casos de Uso Expandido

> **Modelo-alvo aprovado em 05/11/2026; implementado nesta branch.** Autorização e alcance: [regras, seção 2](../../REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo). Demais condições de domínio permanecem, salvo transições explicitadas.

### [UC6.4] - [Editar Disponibilidade]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC6.4 |
| **Autorização-alvo** | Link público assinado; dependências e alcance conforme catálogo |
| **Nome** | Editar Disponibilidade |
| **Ator Principal** | Membro ou Responsável |
| **Atores Secundários / Interessados** | Nenhum |
| **Pré-condições** | 1. Escala EM_COLETA e prazo não encerrado. |
| **Pós-condições (Sucesso)** | 1. A seleção é substituída. |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | Abre de novo o mesmo link. | Mostra a seleção atual. |
| **2** | Altera e salva. | Grava a nova seleção. |

---

#### Fluxos Alternativos e Extensões

_Nenhum._

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **1a** | **Prazo encerrado ou escala fora da coleta** | O link deixa de aceitar alterações. |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :--- | :--- |
| **RN-27** | Regra de Negócio | O membro pode editar quantas vezes quiser até o prazo. |
| **RN-28** | Regra de Negócio | Uma seleção alterada atualiza o horário de resposta usado no desempate (FIFO); repetir a mesma seleção preserva o horário. |

---

O mesmo link vale durante toda a coleta.
