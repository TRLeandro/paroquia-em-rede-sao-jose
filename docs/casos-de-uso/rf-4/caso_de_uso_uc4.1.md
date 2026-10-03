# Casos de Uso Expandido

### [UC4.1] - [Cadastrar Missas Automaticamente]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC4.1 |
| **Nome** | Cadastrar Missas Automaticamente |
| **Ator Principal** | Sistema |
| **Atores Secundários / Interessados** | Pároco e Admin |
| **Pré-condições** | 1. O Calendário de Celebrações do mês deve estar aprovado pelo Pároco (UC 3.1).<br>2. Deve existir um padrão de horários de missas previamente configurado para a paróquia. |
| **Pós-condições (Sucesso)** | 1. O sistema cadastra automaticamente uma missa para cada celebração do calendário aprovado, seguindo o padrão de horários da paróquia.<br>2. Cada missa criada herda data, pastoral e quantidade de membros necessários da celebração de origem.<br>3. As missas geradas ficam disponíveis com status "Aberta" para o processo de Escala Mensal. |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | O Pároco aprova o Calendário de Celebrações do mês (UC 3.1). | O sistema identifica a aprovação e inicia o processo de geração automática de missas. |
| **2** | — | O sistema consulta o padrão de horários de missas configurado para a paróquia. |
| **3** | — | O sistema gera uma missa para cada celebração do calendário, aplicando o horário correspondente ao padrão. |
| **4** | — | O sistema persiste as missas geradas com status "Aberta" e notifica Pároco e Admin da conclusão do processo. |

---

#### Fluxos Alternativos e Extensões

| Identificador | Condição / Ponto de Extensão | Sequência de Ações |
| :---: | :--- | :--- |
| **3a** | **Celebração sem Padrão de Horário Definido** | 1. O sistema identifica uma celebração sem correspondência no padrão de horários.<br>2. O sistema sinaliza a pendência para cadastro manual pelo Pároco ou Admin (UC 4.2), sem interromper a geração das demais missas. |
| **3b** | **Padrão de Horários Atualizado Antes da Geração** | 1. O Admin altera o padrão de horários de missas antes da data de disparo.<br>2. O sistema aplica o padrão vigente mais recente no momento do processamento. |

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **1a** | **Celebração aprovada sem quantidade de membros definida**<br>*(passo 1)* | 1. O sistema gera a missa correspondente sinalizada como "Pendência de Configuração".<br>2. O sistema notifica o Admin para revisão manual, sem bloquear a geração das demais missas. |
| **4a** | **Falha de comunicação com o banco de dados**<br>*(passo 4)* | 1. O sistema registra o log de erro e interrompe o processamento.<br>2. O sistema notifica o Admin para que o processo seja reiniciado manualmente. |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :---: | :--- |
| **RN-25** | Regra de Negócio | A geração automática de missas só pode ocorrer após a aprovação formal do Calendário de Celebrações pelo Pároco (UC 3.1). |
| **RN-26** | Regra de Negócio | O padrão de horários de missas da paróquia é um parâmetro configurável pelo Admin, aplicado a todas as celebrações no momento da geração automática. |

---

A geração automática elimina a necessidade de cadastro manual repetitivo, restando ao Pároco e aos Admins apenas o cadastro de missas fora do padrão ou de última hora (UC 4.2).
