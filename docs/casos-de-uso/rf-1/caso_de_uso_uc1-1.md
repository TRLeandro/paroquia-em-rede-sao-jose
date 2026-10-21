# Casos de Uso Expandido

### [UC1.1] - [Cadastrar Usuários]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC1.1 |
| **Nome** | Cadastrar Usuários |
| **Ator Principal** | Admin e Coordenador |
| **Atores Secundários / Interessados** | Pároco |
| **Pré-condições** | 1. O usuário deve estar autenticado no sistema.<br>2. O usuário deve ter perfil com permissão de acesso.<br>3. O usuário deve preencher corretamente o formulário de cadastro |
| **Pós-condições (Sucesso)** | 1. O sistema deve registrar o pedido de cadastro.<br>2. O sistema deve permitir que o pároco aprove o cadastro (UC 1.2) |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | O Admin ou Coordenador navega até o menu de Gestão de Membros e clica em Adicionar. | O sistema exibe o formulário de cadastro com os campos obrigatórios. |
| **2** | O Admin ou Coordenador preenche os campos requeridos ([Nome], [Data Nascimento], [Data de Envio para a pastora], [Pastoral que Pertence (coroinhas ou cerimoniários)], [Telefone]; se menor de 18 anos, os dados do responsável: [Nome], [Telefone] e [Data de Nascimento]), marca o aceite do termo de consentimento LGPD (o termo é um PDF único, aberto por link ao lado do checkbox) e clica em "Salvar". | O sistema valida os dados inseridos. |
| **3** | — | O sistema persiste as informações no banco de dados com status de aprovação "Pendente" e grava a data do consentimento LGPD no membro e, se houver, no responsável. |
| **4** | — | O sistema exibe mensagem de sucesso e redireciona para a tela de listagem. |

---

#### Fluxos Alternativos e Extensões

| Identificador | Condição / Ponto de Extensão | Sequência de Ações |
| :---: | :--- | :--- |
| **2a** | **Cadastro de Coordenadores** | 1. O Admin ou Coordenador seleciona a opção [Cadastrar Coordenador].<br>2. O sistema exibe campos adicionais específicos ([login], [senha]).<br>3. Continua no passo 2 do Fluxo Principal. |
| **2b** | **Cadastro de Pároco** | 1. O Admin seleciona a opção [Cadastrar Pároco].<br>2. O sistema exibe campos adicionais específicos ([login], [senha]).<br>3. Continua no passo 2 do Fluxo Principal. |
| ***a** | **Cancelamento da Operação**<br>*(Pode ocorrer a qualquer momento)* | 1. O Admin ou Coordenaodr clica em "Cancelar".<br>2. O sistema descarta os dados preenchidos.<br>3. O sistema retorna para a tela inicial sem gravar alterações.<br>4. O caso de uso é encerrado. |

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **2c** | **Campos obrigatórios em branco ou inválidos**<br>*(passo 2)* | 1. O sistema identifica inconsistências.<br>2. O sistema exibe mensagens de erro destacando os campos com pendência.<br>3. O sistema permanece na mesma tela para correção do formulário. |
| **2d** | **Termo de consentimento LGPD não aceito**<br>*(passo 2)* | 1. O sistema identifica que o aceite do termo não foi marcado.<br>2. O sistema exibe: *"O consentimento LGPD é obrigatório."*<br>3. O sistema permanece na mesma tela sem gravar o cadastro. |
| **3a** | **Falha de comunicação com o banco de dados**<br>*(passo 3)* | 1. O sistema registra o log de erro.<br>2. O sistema exibe: *"Erro interno ao salvar. Tente novamente mais tarde."*<br>3. O caso de uso termina em falha sem persistir dados. |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :---: | :--- |
| **RN-01** | Regra de Negócio | O telefone do membro e dos responsáveis pode ser registrado mais de uma vez |
| **RNF-1.3** | Requisito Não Funcional | Os dados salvos dos usuários devem ser criptografados em AES-256-GCM, com uma coluna adicional, para busca, criptografada em HMAC-256, utilizando um salt secreto do sistema |

---

Os dados sensíveis(nome completo, telefone pessoal e dos responsáveis) devem ser exibidos parcialmente na lista de membros, sendo apenas completamente expostos ao visualizar o perfil individualmente, registrando assim o log de quem acessou, em qual horário e qual cliente