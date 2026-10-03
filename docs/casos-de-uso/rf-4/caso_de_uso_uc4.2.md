# Casos de Uso Expandido

### [UC4.2] - [Cadastrar Missas Manualmente]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC4.2 |
| **Nome** | Cadastrar Missas Manualmente |
| **Ator Principal** | Pároco e Admin |
| **Atores Secundários / Interessados** | Coordenador |
| **Pré-condições** | 1. O usuário deve estar autenticado no sistema com perfil de Pároco ou Admin. |
| **Pós-condições (Sucesso)** | 1. A missa é registrada manualmente com data, horário, tipo, pastoral e quantidade de membros necessários.<br>2. Se cadastrada após a publicação da escala mensal, a missa é sinalizada como "de última hora", habilitando a Convocação de Última Hora (UC 4.6). |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | O Pároco ou Admin acessa "Gestão de Missas" e clica em "Cadastrar Missa Manualmente". | O sistema exibe o formulário de cadastro com os campos: data, horário, tipo de celebração, pastoral e quantidade de membros necessários. |
| **2** | O Ator preenche os campos requeridos e clica em "Salvar". | O sistema valida os dados inseridos, incluindo a ausência de conflitos de horário. |
| **3** | — | O sistema persiste a missa com status "Aberta". |
| **4** | — | O sistema exibe mensagem de sucesso e redireciona para a listagem de missas. |

---

#### Fluxos Alternativos e Extensões

| Identificador | Condição / Ponto de Extensão | Sequência de Ações |
| :---: | :--- | :--- |
| **3a** | **Cadastro Após Publicação da Escala Mensal (Missa de Última Hora)** | 1. O sistema identifica que a escala mensal do período já foi publicada.<br>2. O sistema marca a missa recém-cadastrada como "de última hora", exigindo alocação urgente de membros.<br>3. O sistema sugere ao Pároco o acionamento da Convocação de Última Hora (UC 4.6). |
| ***a** | **Cancelamento da Operação**<br>*(Pode ocorrer a qualquer momento)* | 1. O Ator clica em "Cancelar".<br>2. O sistema descarta os dados preenchidos e retorna à listagem sem gravar alterações.<br>3. O caso de uso é encerrado. |

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **2a** | **Conflito de data e horário**<br>*(passo 2)* | 1. O sistema identifica que já existe missa cadastrada na mesma data e horário para a pastoral.<br>2. O sistema exibe mensagem de erro impedindo a duplicidade.<br>3. O sistema permanece na mesma tela para correção. |
| **3b** | **Falha de comunicação com o banco de dados**<br>*(passo 3)* | 1. O sistema registra o log de erro.<br>2. O sistema exibe: *"Erro interno ao cadastrar a missa. Tente novamente mais tarde."*<br>3. O caso de uso termina em falha sem persistir dados. |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :---: | :--- |
| **RN-27** | Regra de Negócio | Apenas o Pároco e os Admins podem cadastrar missas manualmente. |
| **RN-28** | Regra de Negócio | Uma missa cadastrada manualmente após a publicação da escala mensal deve ser sinalizada como "missa de última hora", habilitando a Convocação de Última Hora (UC 4.6). |

---

O cadastro manual cobre os cenários que fogem ao padrão automático (UC 4.1), como celebrações extraordinárias ou necessidades emergenciais identificadas após a escala do mês já publicada.
