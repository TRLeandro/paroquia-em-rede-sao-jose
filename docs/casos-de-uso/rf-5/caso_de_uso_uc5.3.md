# Casos de Uso Expandido

> **Modelo-alvo aprovado em 05/11/2026; implementado nesta branch.** Autorização e alcance: [regras, seção 2](../../REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo). Demais condições de domínio permanecem, salvo transições explicitadas.

### [UC5.3] - [Montar e Enviar a Escala para Aprovação]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC5.3 |
| **Autorização-alvo** | escalas.adicionar / escalas.remover / escalas.definir_funcao / escalas.enviar_aprovacao; dependências e alcance conforme catálogo |
| **Nome** | Montar e Enviar a Escala para Aprovação |
| **Ator Principal** | Usuário autorizado para a ação (ou raiz) |
| **Atores Secundários / Interessados** | Usuários com a permissão de aprovação/publicação |
| **Pré-condições** | 1. Escala EM_MONTAGEM. |
| **Pós-condições (Sucesso)** | 1. A escala passa para AGUARDANDO_APROVACAO. |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | Revisa cada missa (clicando nela): escalados, disponíveis e outros membros. | Mostra ocupação e listas. |
| **2** | Escala ou remove membros e define a função de cada um (UC 6.3). | Grava as alterações. |
| **3** | Clica em Enviar para aprovação e confirma. | Muda o status e mostra a pendência a quem pode publicar. |

---

#### Fluxos Alternativos e Extensões

_Nenhum._

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **3a** | **Escala fora de montagem** | Recusa a ação. |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :--- | :--- |
| **RN-13** | Regra de Negócio | Fluxo: RASCUNHO > EM_COLETA > EM_MONTAGEM > AGUARDANDO_APROVACAO > PUBLICADA. |
| **RN-64** | Regra de Negócio | Montagem tem alcance por pastoral; envio exige escalas.enviar_aprovacao global. Publicação exige outra permissão. |

---

Quem possui as permissões necessárias pode montar e publicar diretamente (UC 5.4), sem separação obrigatória de pessoas.
