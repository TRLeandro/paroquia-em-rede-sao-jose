# Casos de Uso Expandido

### [UC1.4] - [Visualizar Usuários]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC1.4 |
| **Nome** | Visualizar Usuários |
| **Ator Principal** | Pároco, Coordenador e Admin |
| **Atores Secundários / Interessados** | — |
| **Pré-condições** | 1. O usuário deve estar autenticado no sistema.<br>2. O usuário deve ter perfil de Pároco, Coordenador ou Admin com permissão de acesso. |
| **Pós-condições (Sucesso)** | 1. O sistema apresenta a listagem de membros organizada por pastoral com dados mascarados.<br>2. Ao acessar o perfil detalhado, os dados completos são descriptografados e um log de auditoria é gravado. |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | O Pároco, Coordenador ou Admin navega até o menu de Gestão de Membros. | O sistema exibe a interface com a lista de membros organizada em abas por pastoral (Coroinhas / Acólitos) e filtros por aprovação (Pendentes, Aprovados, Recusados) e por situação (Ativos, Inativos). |
| **2** | — | O sistema renderiza a listagem exibindo: Nome abreviado, Idade, Telefone parcialmente mascarado (ex: `(**) *****-1234`), Telefone do Responsável (se menor) e Status. |
| **3** | — | O sistema disponibiliza para cada membro as ações rápidas: Visualizar Perfil, Editar Dados, Desativar (apenas para Pároco e Admin) e Enviar Aviso. |
| **4** | O Ator clica na ação "Visualizar Perfil" de um membro específico. | O sistema registra no log de auditoria o acesso aos dados sensíveis (identificador do operador, data/hora, IP e membro acessado). |
| **5** | — | O sistema exibe a tela de perfil completo do membro com dados descriptografados, histórico de escalas e contatos completos. |

---

#### Fluxos Alternativos e Extensões

| Identificador | Condição / Ponto de Extensão | Sequência de Ações |
| :---: | :--- | :--- |
| **1a** | **Filtragem e Busca de Membros** | 1. O Ator insere um nome ou termo no campo de busca ou seleciona filtros por idade/status.<br>2. O sistema realiza consulta utilizando o hash cego (HMAC-256) e atualiza a listagem com os registros correspondentes. |
| **3a** | **Extensão: Editar Usuário (UC 1.3)** | 1. O Ator clica em "Editar Dados" na linha do membro.<br>2. O sistema executa o caso de uso estendido UC 1.3. |
| **3b** | **Extensão: Desativar Usuário (UC 1.5)** | 1. O Ator clica em "Desativar" na linha do membro.<br>2. O sistema executa o caso de uso estendido UC 1.5. |
| **3c** | **Extensão: Enviar Aviso a Membro (UC 1.6)** | 1. O Ator clica em "Enviar Aviso" na linha do membro.<br>2. O sistema executa o caso de uso estendido UC 1.6. |

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **1b** | **Falha no carregamento dos dados**<br>*(passo 1)* | 1. O sistema detecta indisponibilidade no banco de dados.<br>2. O sistema exibe: *"Não foi possível carregar a lista de membros. Tente novamente mais tarde."*<br>3. O caso de uso é encerrado em falha. |
| **4a** | **Falha no registro do log de auditoria**<br>*(passo 4)* | 1. O sistema falha ao registrar o acesso ao perfil do membro.<br>2. Por política de segurança (LGPD), a exibição completa dos dados é bloqueada e um alerta é emitido. |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :---: | :--- |
| **RN-06** | Regra de Negócio | O Coordenador visualiza prioritariamente os membros pertencentes à sua pastoral. O Pároco e o Admin possuem visão global unificada de todas as pastorais. |
| **RN-07** | Regra de Negócio | Os dados de membros menores de 18 anos devem obrigatoriamente exibir o vínculo e telefone do responsável legal. |
| **RNF-1.3** | Requisito Não Funcional | Acesso restrito a dados pessoais (LGPD). Dados sensíveis devem ser exibidos parcialmente na listagem e completamente apenas na visão de perfil individual com registro de log de auditoria. |
| **RNF-3.2** | Requisito Não Funcional | A interface da lista deve ser ergonômica e responsiva, com visualização clara das pastorais e botões de ação rápida bem dimensionados. |

---

Os dados sensíveis (nome completo, telefone pessoal e dos responsáveis) devem ser exibidos parcialmente na lista de membros, sendo apenas completamente expostos ao visualizar o perfil individualmente, registrando assim o log de quem acessou, em qual horário e qual cliente.

