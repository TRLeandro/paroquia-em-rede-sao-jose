# Casos de Uso Expandido

> **Modelo-alvo aprovado em 05/11/2026; implementado nesta branch.** Autorização e alcance: [regras, seção 2](../../REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo). Demais condições de domínio permanecem, salvo transições explicitadas.

### [UC4.4] - [Visualizar Missa]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC4.4 |
| **Autorização-alvo** | missas.consultar; dependências e alcance conforme catálogo |
| **Nome** | Visualizar Missa |
| **Ator Principal** | Usuário autorizado para a ação (ou raiz) |
| **Atores Secundários / Interessados** | Nenhum |
| **Pré-condições** | 1. A missa existe. |
| **Pós-condições (Sucesso)** | 1. O ator vê os detalhes da missa. |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | Clica na missa na grade ou na lista do celular. | Mostra dia, horário, celebração, título, cor, categoria e vagas por pastoral. |

---

#### Fluxos Alternativos e Extensões

| Identificador | Condição / Ponto de Extensão | Sequência de Ações |
| :---: | :--- | :--- |
| **1a** | **Missa de última hora** | Abre o acompanhamento das ciências (UC 4.6). |

---

#### Fluxos de Exceção

_Nenhum._

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :--- | :--- |
| **RN-30** | Regra de Negócio | A área de Missas depende de missas.consultar; links públicos não concedem sessão administrativa. |

---

Membros recebem a escala em PDF (UC 5.4).
