# Casos de Uso Expandido

> **Modelo-alvo aprovado em 05/11/2026; implementado nesta branch.** Autorização e alcance: [regras, seção 2](../../REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo). Demais condições de domínio permanecem, salvo transições explicitadas.

### [UC5.4] - [Publicar a Escala]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC5.4 |
| **Autorização-alvo** | escalas.publicar; dependências e alcance conforme catálogo |
| **Nome** | Publicar a Escala |
| **Ator Principal** | Usuário autorizado para a ação (ou raiz) |
| **Atores Secundários / Interessados** | Membros escalados |
| **Pré-condições** | 1. Escala EM_MONTAGEM ou AGUARDANDO_APROVACAO. |
| **Pós-condições (Sucesso)** | 1. A escala fica PUBLICADA.<br>2. Cada escalado recebe pelo WhatsApp o PDF individual com as suas missas.<br>3. Os lembretes da véspera passam a valer. |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | Em Escalas, clica em Aprovar e publicar. | Pede confirmação. |
| **2** | Confirma. | Publica e enfileira os envios do PDF. |

---

#### Fluxos Alternativos e Extensões

| Identificador | Condição / Ponto de Extensão | Sequência de Ações |
| :---: | :--- | :--- |
| **1a** | **Publicador também possui permissões de montagem** | Pode escalar e remover membros enquanto a escala está EM_MONTAGEM. Em AGUARDANDO_APROVACAO, essas operações são bloqueadas; excluir a escala (UC 5.6) permite refazê-la. |

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **2a** | **Publicação repetida** | Recusa e não reenvia. |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :--- | :--- |
| **RN-02** | Regra de Negócio | Publicar exige escalas.publicar global. Ter permissão de montagem não concede publicação. |
| **RN-17** | Regra de Negócio | A publicação encerra a montagem e formaliza as convocações. |

---

Não há tela pública de escalas: a escala vai individualmente em PDF aos membros
ativos, aprovados e com aceite. O envio depende do gateway e não comprova recebimento.
