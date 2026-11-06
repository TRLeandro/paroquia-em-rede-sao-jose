# Casos de Uso Expandido

> Atualizado em 04/11/2026 para refletir o sistema implementado. Referências: [diagrama de classes](../../diagramas/administrativo.plantuml) e [contratos](../../contracts/).

### [UC2.2] - [Rebaixar Coordenador]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC2.2 |
| **Nome** | Rebaixar Coordenador |
| **Ator Principal** | Pároco ou Administrador |
| **Atores Secundários / Interessados** | Coordenador rebaixado |
| **Pré-condições** | 1. A pessoa tem o perfil COORDENADOR. |
| **Pós-condições (Sucesso)** | 1. O perfil COORDENADOR e a pastoral são retirados.<br>2. Se não restar perfil, a conta de acesso é apagada e o cadastro da Pessoa é mantido. |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | No pop-up Perfis de acesso, clica em Retirar coordenação. | Pede confirmação (confirmação extra se for o último coordenador da pastoral). |
| **2** | Confirma. | Grava a alteração. |

---

#### Fluxos Alternativos e Extensões

_Nenhum._

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **2a** | **Alterar o próprio perfil** | Recusa com 403. |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :--- | :--- |
| **RN-16** | Regra de Negócio | O rebaixamento não pede motivo nem envia notificação. |

---

Membro não tem login: por isso a conta é apagada quando o último perfil sai.
