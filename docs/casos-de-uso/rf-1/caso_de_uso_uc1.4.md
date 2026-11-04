# Casos de Uso Expandido

> Atualizado em 04/11/2026 para refletir o sistema implementado. Referências: [diagrama de classes](../../diagramas/administrativo.plantuml) e [contratos](../../contracts/).

### [UC1.4] - [Visualizar Membros]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC1.4 |
| **Nome** | Visualizar Membros |
| **Ator Principal** | Administrador, Pároco ou Coordenador |
| **Atores Secundários / Interessados** | Nenhum |
| **Pré-condições** | 1. O ator está autenticado. |
| **Pós-condições (Sucesso)** | 1. O ator vê a lista e o perfil dos membros do seu escopo. |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | Abre Membros. | Lista Membro, Idade, Pastoral e Situação, com abas por situação. |
| **2** | Filtra por pastoral (Pároco e Admin) ou busca por nome. | Atualiza a lista. |
| **3** | Clica numa linha. | Abre o perfil com dados, responsável, funções exercidas e as ações permitidas ao perfil. |

---

#### Fluxos Alternativos e Extensões

| Identificador | Condição / Ponto de Extensão | Sequência de Ações |
| :---: | :--- | :--- |
| **2a** | **Coordenador** | Vê só a própria pastoral, sem filtro. |

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **1a** | **Falha ao carregar** | Mostra o erro com opção de tentar de novo, sem exibir lista vazia. |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :--- | :--- |
| **RN-06** | Regra de Negócio | Coordenador vê só a própria pastoral; Pároco e Admin veem todas. |
| **RN-07** | Regra de Negócio | Menores exibem o vínculo e o telefone do responsável legal. |
| **RN-44** | Regra de Negócio | A lista não tem ícones de ação; editar, aviso e desativar ficam no perfil e só aparecem para quem pode usar. |

---

A coluna é Pastoral, não Função.
