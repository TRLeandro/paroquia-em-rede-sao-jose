# Casos de Uso Expandido

### [UC1.3] - [Editar Usuários]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC1.3 |
| **Nome** | Editar Usuários |
| **Ator Principal** | Admin e Coordenador |
| **Atores Secundários / Interessados** | Pároco, Membro e Responsável |
| **Pré-condições** | 1. O usuário deve estar autenticado no sistema.<br>2. O usuário deve ter perfil de Admin ou Coordenador com permissão de acesso.<br>3. O usuário/membro a ser editado deve estar previamente cadastrado no sistema. |
| **Pós-condições (Sucesso)** | 1. Os dados atualizados são validados e persistidos no banco de dados.<br>2. É registrado um log de auditoria contendo autor, data/hora e campos modificados.<br>3. As listagens e relatórios passam a refletir os novos dados imediatamente. |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | O Admin ou Coordenador localiza o usuário na lista de membros e clica no botão "Editar". | O sistema carrega os dados atuais do usuário e exibe o formulário de edição com os campos preenchidos ([Nome], [Data Nascimento], [Telefone], [Telefone dos Responsáveis], [Pastoral]). |
| **2** | O Admin ou Coordenador altera as informações necessárias e clica em "Salvar Alterações". | O sistema valida a integridade e formato dos dados inseridos. |
| **3** | — | O sistema persiste as informações atualizadas no banco de dados. |
| **4** | — | O sistema grava o log de auditoria com os dados da modificação. |
| **5** | — | O sistema exibe mensagem de sucesso: *"Dados do usuário atualizados com sucesso!"* e redireciona para a lista de membros. |

---

#### Fluxos Alternativos e Extensões

| Identificador | Condição / Ponto de Extensão | Sequência de Ações |
| :---: | :--- | :--- |
| **1a** | **Edição a partir da Visualização Individual (UC 1.4)** | 1. O Ator está visualizando o perfil detalhado do membro (UC 1.4).<br>2. O Ator clica em "Editar Perfil".<br>3. Continua no passo 1 do Fluxo Principal (carregando o formulário). |
| **2a** | **Alteração de Número de Contato (WhatsApp)** | 1. O Ator modifica o número de telefone do membro ou do responsável.<br>2. O sistema revalida o formato e sinaliza necessidade de novo disparo de validação.<br>3. Continua no passo 2 do Fluxo Principal. |
| **2b** | **Desativação a partir da Edição (UC 1.5)**<br>*(apenas Admin)* | 1. O Ator seleciona a opção "Desativar Membro" dentro do formulário de edição.<br>2. O sistema aciona a rotina de desativação (UC 1.5). |
| ***a** | **Cancelamento da Operação**<br>*(Pode ocorrer a qualquer momento)* | 1. O Admin ou Coordenador clica em "Cancelar".<br>2. O sistema descarta todas as alterações não salvas.<br>3. O sistema retorna para a tela anterior sem gravar alterações.<br>4. O caso de uso é encerrado. |

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **2c** | **Campos obrigatórios em branco ou inválidos**<br>*(passo 2)* | 1. O sistema identifica campos vazios ou formatos incorretos (ex: data de nascimento no futuro ou telefone com dígitos insuficientes).<br>2. O sistema exibe mensagens de validação destacando os campos com pendência.<br>3. O sistema permanece no formulário para correção. |
| **3a** | **Falha de comunicação com o banco de dados**<br>*(passo 3)* | 1. O sistema registra o log de erro.<br>2. O sistema exibe: *"Erro interno ao salvar alterações. Tente novamente mais tarde."*<br>3. O caso de uso termina em falha sem persistir dados. |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :---: | :--- |
| **RN-04** | Regra de Negócio | O Coordenador só possui permissão para editar dados de membros pertencentes à sua respectiva pastoral (Coroinhas ou Acólitos). O Admin pode editar usuários de qualquer pastoral. |
| **RN-05** | Regra de Negócio | A alteração de número de telefone reseta o status de confirmação do WhatsApp, exigindo nova mensagem de verificação. |
| **RNF-1.3** | Requisito Não Funcional | Os dados cadastrais atualizados devem ser criptografados em AES-256-GCM, com coluna de busca em HMAC-256 utilizando salt secreto do sistema. |

---

A edição de informações de membros menores de idade exige que os dados do responsável legal permaneçam sempre preenchidos e atualizados.

