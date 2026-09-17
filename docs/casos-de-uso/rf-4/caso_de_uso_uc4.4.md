# Casos de Uso Expandido

### [UC4.4] - [Visualizar Missas]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC4.4 |
| **Nome** | Visualizar Missas |
| **Ator Principal** | Pároco, Coordenador, Admin, Membro e Responsável |
| **Atores Secundários / Interessados** | — |
| **Pré-condições** | 1. O usuário deve estar autenticado no sistema. |
| **Pós-condições (Sucesso)** | 1. O sistema apresenta a listagem de missas com status "Publicada" para todos os usuários.<br>2. Pároco, Coordenador e Admin visualizam adicionalmente as missas com status "Aberta" (ainda em elaboração). |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | O Ator acessa o menu "Missas". | O sistema exibe a listagem de missas publicadas, com data, horário, pastoral e status de vagas (preenchidas/pendentes). |
| **2** | — | O sistema aplica o filtro de visibilidade conforme o perfil do Ator: Pároco, Coordenador e Admin também visualizam as missas "Abertas"; Membro e Responsável veem apenas as missas publicadas de sua pastoral, com indicação de "Escalado" ou "Disponível". |

---

#### Fluxos Alternativos e Extensões

| Identificador | Condição / Ponto de Extensão | Sequência de Ações |
| :---: | :--- | :--- |
| **1a** | **Filtragem por Data, Pastoral ou Status**<br>*(apenas para Pároco, Coordenador e Admin)* | 1. O Ator seleciona filtros de data, pastoral ou status (Aberta, Publicada, Cancelada).<br>2. O sistema atualiza a listagem com os registros correspondentes. |
| **1b** | **Extensão: Editar Missas (UC 4.3)** | 1. O Pároco ou Admin clica em "Editar" na missa desejada.<br>2. O sistema executa o caso de uso estendido UC 4.3. |
| **1c** | **Extensão: Excluir Missas (UC 4.5)** | 1. O Ator (Pároco, Coordenador ou Admin) clica em "Excluir" na missa desejada.<br>2. O sistema executa o caso de uso estendido UC 4.5. |
| **1d** | **Extensão: Convocar para Missa de Última Hora (UC 4.6)** | 1. O Pároco clica em "Convocar Última Hora" em uma missa cadastrada manualmente com vaga em aberto.<br>2. O sistema executa o caso de uso estendido UC 4.6. |

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **1e** | **Falha no carregamento dos dados**<br>*(passo 1)* | 1. O sistema detecta indisponibilidade no banco de dados.<br>2. O sistema exibe: *"Não foi possível carregar a lista de missas. Tente novamente mais tarde."*<br>3. O caso de uso é encerrado em falha. |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :---: | :--- |
| **RN-30** | Regra de Negócio | Somente missas com status "Publicada" são visíveis a todos os usuários; missas com status "Aberta" (em elaboração) são visíveis apenas a Pároco, Coordenador e Admin. |
| **RN-31** | Regra de Negócio | Membros e Responsáveis visualizam apenas as missas publicadas da pastoral à qual o membro pertence. |
| **RNF-3.2** | Requisito Não Funcional | A interface da listagem deve ser ergonômica e responsiva, com indicação clara de vagas preenchidas e pendentes por missa. |

---

A listagem de missas é o ponto central de operação do dia a dia da paróquia, sendo a partir dela que Pároco, Coordenadores e Admin acionam edição, exclusão e convocações de última hora.
