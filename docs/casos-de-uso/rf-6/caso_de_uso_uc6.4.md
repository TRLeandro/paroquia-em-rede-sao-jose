# Casos de Uso Expandido

> Atualizado em 04/11/2026 para refletir o sistema implementado. Referências: [diagrama de classes](../../diagramas/administrativo.plantuml) e [contratos](../../contracts/).

### [UC6.4] - [Editar Disponibilidade]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC6.4 |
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
