# Casos de Uso Expandido

### [UC3.1] - [Criar Calendário de Celebrações]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC3.1 |
| **Nome** | Criar Calendário de Celebrações |
| **Ator Principal** | Pároco e Coordenador |
| **Atores Secundários / Interessados** | Admin |
| **Pré-condições** | 1. O usuário deve estar autenticado no sistema.<br>2. O usuário deve ter perfil de Pároco ou Coordenador com permissão de acesso.<br>3. A data da celebração a ser cadastrada não pode ser retroativa. |
| **Pós-condições (Sucesso)** | 1. A celebração é registrada no calendário do mês com data, horário, tipo e quantidade de membros necessários.<br>2. O calendário aprovado fica disponível para o disparo automático do processo de Escala Mensal. |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | O Pároco ou Coordenador acessa o menu "Calendário de Celebrações" e clica em "Nova Celebração". | O sistema exibe o formulário de cadastro com os campos: data, horário, tipo de celebração, pastoral responsável e quantidade de membros necessários. |
| **2** | O Ator preenche os campos requeridos e clica em "Salvar". | O sistema valida os dados inseridos, incluindo a ausência de conflitos de horário. |
| **3** | — | O sistema persiste a celebração no banco de dados. |
| **4** | — | O sistema exibe mensagem de sucesso e redireciona para a listagem do calendário do mês. |

---

#### Fluxos Alternativos e Extensões

| Identificador | Condição / Ponto de Extensão | Sequência de Ações |
| :---: | :--- | :--- |
| **1a** | **Geração em Lote de Celebrações Recorrentes** | 1. O Ator seleciona a opção "Repetir Semanalmente" e informa a data final da recorrência.<br>2. O sistema gera automaticamente uma celebração para cada semana no intervalo informado, replicando tipo, pastoral e quantidade de membros.<br>3. Continua no passo 3 do Fluxo Principal para cada celebração gerada. |
| **1b** | **Duplicar Calendário do Mês Anterior** | 1. O Ator seleciona a opção "Duplicar Mês Anterior".<br>2. O sistema copia as celebrações do mês anterior como base, permitindo ajustes de data antes de salvar.<br>3. Continua no passo 2 do Fluxo Principal. |
| ***a** | **Cancelamento da Operação**<br>*(Pode ocorrer a qualquer momento)* | 1. O Ator clica em "Cancelar".<br>2. O sistema descarta os dados preenchidos e retorna à tela do calendário sem gravar alterações.<br>3. O caso de uso é encerrado. |

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **2a** | **Conflito de data e horário**<br>*(passo 2)* | 1. O sistema identifica que já existe celebração cadastrada na mesma data e horário para a pastoral.<br>2. O sistema exibe mensagem de erro impedindo a duplicidade.<br>3. O sistema permanece na mesma tela para correção. |
| **2b** | **Quantidade de membros inválida**<br>*(passo 2)* | 1. O sistema identifica valor igual ou menor que zero no campo de quantidade de membros.<br>2. O sistema exibe: *"Informe uma quantidade de membros válida (maior que zero)."*<br>3. O sistema permanece no formulário para correção. |
| **3a** | **Falha de comunicação com o banco de dados**<br>*(passo 3)* | 1. O sistema registra o log de erro.<br>2. O sistema exibe: *"Erro interno ao salvar a celebração. Tente novamente mais tarde."*<br>3. O caso de uso termina em falha sem persistir dados. |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :---: | :--- |
| **RN-18** | Regra de Negócio | A quantidade de membros necessários para cada celebração deve ser um valor maior que zero, definido pela pastoral responsável. |
| **RN-19** | Regra de Negócio | O calendário do mês deve ser disponibilizado com uma antecedência mínima configurável (parâmetro a definir com a paróquia, aproximadamente 20 dias antes do início do mês) para viabilizar a coleta de disponibilidade e o sorteio da Escala Mensal. |
| **RN-20** | Regra de Negócio | Não é permitido cadastrar celebrações com data anterior à data atual. |

---

O calendário aprovado é a base de dados consumida automaticamente pelo processo de geração da Escala Mensal, sendo cada celebração vinculada à sua respectiva quantidade de membros necessários.
