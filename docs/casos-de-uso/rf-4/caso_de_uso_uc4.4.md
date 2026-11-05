# Casos de Uso Expandido

> Atualizado em 04/11/2026 para refletir o sistema implementado. Referências: [diagrama de classes](../../diagramas/administrativo.plantuml) e [contratos](../../contracts/).

### [UC4.4] - [Visualizar Missa]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC4.4 |
| **Nome** | Visualizar Missa |
| **Ator Principal** | Pároco ou Administrador |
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
| **RN-30** | Regra de Negócio | A área de Missas é exclusiva de Pároco e Admin; membros não acessam missas no sistema. |

---

Membros recebem a escala em PDF (UC 5.4).
