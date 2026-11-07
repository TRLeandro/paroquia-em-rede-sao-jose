# Casos de Uso Expandido

> **Modelo-alvo aprovado em 05/11/2026; implementado nesta branch.** Autorização e alcance: [regras, seção 2](../../REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo). Demais condições de domínio permanecem, salvo transições explicitadas.

### [UC9.1] - [Gerenciar Funções nas Missas]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC9.1 |
| **Autorização-alvo** | funcoes.consultar / funcoes.cadastrar / funcoes.editar / funcoes.excluir; dependências e alcance conforme catálogo |
| **Nome** | Gerenciar Funções nas Missas |
| **Ator Principal** | Usuário autorizado para a ação (ou raiz) |
| **Atores Secundários / Interessados** | Usuários de consulta e operação com alcance autorizado |
| **Pré-condições** | 1. O ator possui a permissão específica da operação em funções, na pastoral. |
| **Pós-condições (Sucesso)** | 1. As funções de cada pastoral ficam disponíveis na montagem da escala. |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | Em Configurações, no painel Funções nas missas, digita o nome na pastoral e clica em Adicionar. | Grava a função. |
| **2** | Renomeia ou exclui uma função. | Grava; excluir pede confirmação. Função sem uso é apagada; função usada é arquivada, preservando o histórico. |

---

#### Fluxos Alternativos e Extensões

_Nenhum._

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **1a** | **Nome repetido na pastoral** | Recusa com 400. |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :--- | :--- |
| **RN-67** | Regra de Negócio | Cadastro, consulta, edição e exclusão/arquivamento têm permissões próprias por pastoral. |

---

O perfil do membro mostra quantas vezes ele serviu em cada função.
