# Casos de Uso Expandido

> **Modelo-alvo aprovado em 05/11/2026; implementado nesta branch.** Autorização e alcance: [regras, seção 2](../../REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo). Demais condições de domínio permanecem, salvo transições explicitadas.

### [UC1.2] - [Homologar Cadastro de Membros]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC1.2 |
| **Autorização-alvo** | membros.homologar; dependências e alcance conforme catálogo |
| **Nome** | Homologar Cadastro de Membros |
| **Ator Principal** | Usuário autorizado para a ação (ou raiz) |
| **Atores Secundários / Interessados** | Autor do cadastro, Membro |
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
| **RN-02** | Regra de Negócio | Exigir membros.homologar na pastoral do membro. |
| **RN-03** | Regra de Negócio | Membro PENDENTE não recebe links de disponibilidade nem entra em escalas. |
| **RN-42** | Regra de Negócio | O status de aprovação serve só para a entrada no sistema; estar ativo ou não é outro campo. |

---

Homologação trata cadastros pendentes. Se o autor já possuía membros.homologar na pastoral ao cadastrar, o cadastro nasce aprovado; possuir apenas membros.cadastrar não basta.
