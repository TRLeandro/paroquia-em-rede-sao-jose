# Casos de Uso Expandido

> Atualizado em 04/11/2026 para refletir o sistema implementado. Referências: [diagrama de classes](../../diagramas/administrativo.plantuml) e [contratos](../../contracts/).

### [UC1.2] - [Homologar Cadastro de Membros]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC1.2 |
| **Nome** | Homologar Cadastro de Membros |
| **Ator Principal** | Pároco ou Administrador |
| **Atores Secundários / Interessados** | Coordenador, Membro |
| **Pré-condições** | 1. Existe membro com status PENDENTE. |
| **Pós-condições (Sucesso)** | 1. O membro fica APROVADO (habilitado) ou RECUSADO.<br>2. Aprovado e ativo, recebe o link do termo LGPD (UC 1.7). |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | Abre Homologação (ou o aviso no sino). | Lista os cadastros pendentes, um por vez. |
| **2** | Confere os dados e escolhe Aprovar ou Recusar. | Pede confirmação. |
| **3** | Confirma. | Grava a decisão e avança para a próxima pendência. |

---

#### Fluxos Alternativos e Extensões

| Identificador | Condição / Ponto de Extensão | Sequência de Ações |
| :---: | :--- | :--- |
| **2a** | **Recusa** | O status vira RECUSADO; a confirmação não pede motivo. |

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **2b** | **Cadastro já decidido por outra pessoa** | Informa que o cadastro não está mais pendente e recarrega a fila. |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :--- | :--- |
| **RN-02** | Regra de Negócio | Só Pároco e Administrador homologam cadastros. |
| **RN-03** | Regra de Negócio | Membro PENDENTE não recebe links de disponibilidade nem entra em escalas. |
| **RN-42** | Regra de Negócio | O status de aprovação serve só para a entrada no sistema; estar ativo ou não é outro campo. |

---

A homologação existe só para cadastros feitos pelo Coordenador.
