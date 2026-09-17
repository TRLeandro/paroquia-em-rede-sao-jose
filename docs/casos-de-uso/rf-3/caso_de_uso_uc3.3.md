# Casos de Uso Expandido

### [UC3.3] - [Visualizar Calendário de Celebrações]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC3.3 |
| **Nome** | Visualizar Calendário de Celebrações |
| **Ator Principal** | Pároco, Coordenador e Admin |
| **Atores Secundários / Interessados** | Membro e Responsável |
| **Pré-condições** | 1. O usuário deve estar autenticado no sistema. |
| **Pós-condições (Sucesso)** | 1. O sistema apresenta a listagem de celebrações do mês, com dados completos para Pároco, Coordenador e Admin.<br>2. Membros e Responsáveis visualizam apenas as celebrações vinculadas à pastoral do respectivo membro. |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | O Ator acessa o menu "Calendário de Celebrações". | O sistema exibe a listagem de celebrações do mês, organizada por data, com tipo, horário, pastoral e status de vagas (preenchidas/pendentes). |
| **2** | — | O sistema aplica o filtro de visibilidade conforme o perfil do Ator (visão completa para Pároco/Coordenador/Admin; visão restrita à pastoral vinculada para Membro/Responsável). |

---

#### Fluxos Alternativos e Extensões

| Identificador | Condição / Ponto de Extensão | Sequência de Ações |
| :---: | :--- | :--- |
| **1a** | **Filtragem por Mês, Pastoral ou Tipo de Celebração** | 1. O Ator seleciona filtros de mês, pastoral ou tipo de celebração.<br>2. O sistema atualiza a listagem com os registros correspondentes. |
| **1b** | **Extensão: Editar Calendário de Celebrações (UC 3.2)** | 1. O Ator (Pároco ou Coordenador) clica em "Editar" na celebração desejada.<br>2. O sistema executa o caso de uso estendido UC 3.2. |
| **1c** | **Extensão: Excluir Calendário de Celebrações (UC 3.4)** | 1. O Pároco clica em "Excluir" na celebração desejada.<br>2. O sistema executa o caso de uso estendido UC 3.4. |

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **1d** | **Falha no carregamento dos dados**<br>*(passo 1)* | 1. O sistema detecta indisponibilidade no banco de dados.<br>2. O sistema exibe: *"Não foi possível carregar o calendário de celebrações. Tente novamente mais tarde."*<br>3. O caso de uso é encerrado em falha. |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :---: | :--- |
| **RN-22** | Regra de Negócio | Membros e Responsáveis visualizam apenas as celebrações vinculadas à pastoral à qual o membro pertence. |
| **RNF-3.2** | Requisito Não Funcional | A interface do calendário deve ser ergonômica e responsiva, com indicação clara de vagas preenchidas e pendentes por celebração. |

---

O calendário funciona como painel central de referência para Pároco, Coordenadores e membros, sendo o ponto de partida para as extensões de edição e exclusão de celebrações.
