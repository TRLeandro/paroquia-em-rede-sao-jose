# Casos de Uso Expandido

> Atualizado em 04/11/2026 para refletir o sistema implementado. Referências: [diagrama de classes](../../diagramas/administrativo.plantuml) e [contratos](../../contracts/).

### [UC2.1] - [Promover a Coordenador]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC2.1 |
| **Nome** | Promover a Coordenador |
| **Ator Principal** | Pároco ou Administrador |
| **Atores Secundários / Interessados** | Pessoa promovida |
| **Pré-condições** | 1. A pessoa está ativa e não é Pároco nem Administrador. |
| **Pós-condições (Sucesso)** | 1. A pessoa ganha o perfil COORDENADOR e a pastoral.<br>2. Sem login, a conta é criada e ela recebe por e-mail o link para definir a senha. |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | Em Membros, abre o pop-up Perfis de acesso. | Lista as pessoas e quem já coordena. |
| **2** | Clica em Promover. | Abre a escolha da pastoral. |
| **3** | Escolhe a pastoral (e informa o e-mail, se a pessoa não tiver conta) e confirma. | Grava e envia o link de definição de senha quando a conta é nova. |

---

#### Fluxos Alternativos e Extensões

| Identificador | Condição / Ponto de Extensão | Sequência de Ações |
| :---: | :--- | :--- |
| **3a** | **Pessoa já tem conta** | Acrescenta COORDENADOR e preserva os outros perfis. |

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **3b** | **Pároco, Administrador ou pessoa inativa** | Recusa com 400. |
| **3c** | **Alterar o próprio perfil** | Recusa com 403. |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :--- | :--- |
| **RN-13** | Regra de Negócio | Só Pároco ou Admin promovem. O Administrador e o Pároco não podem ser promovidos a Coordenador. |
| **RN-14** | Regra de Negócio | Menores de 18 anos podem ser promovidos. |
| **RN-15** | Regra de Negócio | Uma pessoa coordena no máximo uma pastoral; uma pastoral pode ter vários coordenadores. |

---

Pároco e Administrador são criados pelo comando criar_administrador, não pela promoção.
