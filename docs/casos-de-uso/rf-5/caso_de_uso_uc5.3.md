# Casos de Uso Expandido

> Atualizado em 04/11/2026 para refletir o sistema implementado. Referências: [diagrama de classes](../../diagramas/administrativo.plantuml) e [contratos](../../contracts/).

### [UC5.3] - [Montar e Enviar a Escala ao Pároco]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC5.3 |
| **Nome** | Montar e Enviar a Escala ao Pároco |
| **Ator Principal** | Coordenador |
| **Atores Secundários / Interessados** | Pároco |
| **Pré-condições** | 1. Escala EM_MONTAGEM. |
| **Pós-condições (Sucesso)** | 1. A escala passa para AGUARDANDO_PAROCO. |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | Revisa cada missa (clicando nela): escalados, disponíveis e outros membros. | Mostra ocupação e listas. |
| **2** | Escala ou remove membros e define a função de cada um (UC 6.3). | Grava as alterações. |
| **3** | Clica em Enviar ao pároco e confirma. | Muda o status e avisa o Pároco no sino. |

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
| **RN-13** | Regra de Negócio | Fluxo: RASCUNHO > EM_COLETA > EM_MONTAGEM > AGUARDANDO_PAROCO > PUBLICADA. |
| **RN-64** | Regra de Negócio | O Coordenador monta e envia; não publica. |

---

Pároco e Admin podem montar e publicar direto, sem esperar o envio (UC 5.4).
