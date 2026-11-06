# Casos de Uso Expandido

> Atualizado em 05/11/2026 para refletir o sistema implementado. Referências: [diagrama de classes](../../diagramas/administrativo.plantuml) e [contratos](../../contracts/).

### [UC5.4] - [Publicar a Escala]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC5.4 |
| **Nome** | Publicar a Escala |
| **Ator Principal** | Pároco ou Administrador |
| **Atores Secundários / Interessados** | Membros escalados |
| **Pré-condições** | 1. Escala EM_MONTAGEM ou AGUARDANDO_PAROCO. |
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
| **1a** | **Pároco também ajusta** | Pode escalar e remover membros enquanto a escala está EM_MONTAGEM. Em AGUARDANDO_PAROCO, essas operações são bloqueadas; excluir a escala (UC 5.6) permite refazê-la. |

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **2a** | **Publicação repetida** | Recusa e não reenvia. |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :--- | :--- |
| **RN-02** | Regra de Negócio | Só Pároco e Admin publicam. |
| **RN-17** | Regra de Negócio | A publicação encerra a montagem e formaliza as convocações. |

---

Não há tela pública de escalas: a escala vai individualmente em PDF aos membros
ativos, aprovados e com aceite. O envio depende do gateway e não comprova recebimento.
