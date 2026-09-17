# Casos de Uso Expandido

### [UC5.1] - [Cadastrar Escalas]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC5.1 |
| **Nome** | Cadastrar Escalas |
| **Ator Principal** | Coordenador e Admin |
| **Atores Secundários / Interessados** | Pároco, Membro e Responsável |
| **Pré-condições** | 1. O usuário deve estar autenticado no sistema com perfil de Coordenador ou Admin.<br>2. O Calendário de Celebrações do mês de referência deve estar aprovado e homologado pelo Pároco (UC 3.1 / UC 3.2).<br>3. As missas do mês devem estar cadastradas no sistema (UC 4.1).<br>4. Não deve existir escala já cadastrada para a mesma pastoral e mesmo mês/ano que esteja ativa ou em andamento. |
| **Pós-condições (Sucesso)** | 1. O ciclo da escala mensal é criado com o status inicial *"rascunho"* (ou *"em_coleta"*).<br>2. O sistema vincula as missas e requisitos de vagas para a pastoral correspondente (Coroinhas ou Acólitos).<br>3. O sistema habilita o disparo dos Magic Links para coleta de disponibilidade (UC 7.1 / UC 6.1). |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | O Coordenador ou Admin acessa o módulo de Gestão de Escalas e clica na opção "Nova Escala Mensal". | O sistema apresenta o formulário de inicialização do ciclo de escala, listando os calendários/meses disponíveis com celebrações aprovadas. |
| **2** | O Ator seleciona a pastoral de atuação (Coroinhas ou Acólitos), o mês/ano de referência e define o prazo de coleta de disponibilidades (padrão de 5 dias corridos). | O sistema carrega previamente as celebrações do período e a quantidade parametrizada de servidores necessários por tipo de missa. |
| **3** | O Ator revisa os parâmetros das celebrações vinculadas e clica no botão "Iniciar Ciclo de Escala". | O sistema valida se todas as missas do mês possuem parâmetros de vagas definidos e se não há duplicação de escala para o período. |
| **4** | — | O sistema persiste a escala com status *"rascunho"*, associa as missas selecionadas e gera a chave de identificação do ciclo mensal. |
| **5** | — | O sistema dispara o gatilho para geração dos tokens de acesso seguro (*Magic Links*) dos membros ativos da pastoral e agenda o prazo de expiração de 5 dias. |
| **6** | — | O sistema exibe a mensagem: *"Escala do mês cadastrada com sucesso! O período de coleta de disponibilidades foi iniciado."* e redireciona para a tela de monitoramento da escala. |

---

#### Fluxos Alternativos e Extensões

| Identificador | Condição / Ponto de Extensão | Sequência de Ações |
| :---: | :--- | :--- |
| **2a** | **Ajuste de Quantidade de Servidores por Celebração** | 1. No passo 2, o Ator identifica que uma celebração solene (ex: Festa da Padroeira) demanda quantidade extraordinária de servidores.<br>2. O Ator altera manualmente a quantidade de vagas para aquela missa específica.<br>3. Continua no passo 3 do Fluxo Principal. |
| **3a** | **Cadastro de Escala sem Disparo Imediato de Coleta** | 1. O Ator opta por salvar a escala como rascunho sem iniciar imediatamente o envio de notificações aos membros.<br>2. O sistema grava a escala em modo preliminar pendente de abertura.<br>3. O Ator poderá disparar a coleta posteriormente de forma manual. |
| ***a** | **Cancelamento da Operação**<br>*(Pode ocorrer a qualquer momento)* | 1. O Ator clica em "Cancelar".<br>2. O sistema descarta os parâmetros selecionados e não cria o ciclo de escala.<br>3. O sistema retorna à listagem principal de escalas. |

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **2b** | **Calendário do mês não homologado pelo Pároco**<br>*(passo 2)* | 1. O sistema verifica que as celebrações do mês ainda estão pendentes de homologação pastoral.<br>2. O sistema bloqueia a criação da escala e exibe: *"Não é possível criar a escala. O Calendário de Celebrações deste mês ainda não foi aprovado pelo Pároco."*<br>3. O fluxo é abortado. |
| **3b** | **Escala já existente para o mês e pastoral**<br>*(passo 3)* | 1. O sistema detecta conflito de duplicidade de escala para a mesma pastoral no mesmo mês.<br>2. O sistema emite a mensagem de erro: *"Já existe uma escala cadastrada para esta pastoral no mês selecionado."*<br>3. O sistema sugere a edição da escala já existente ou cancelamento. |
| **4a** | **Falha de persistência no banco de dados**<br>*(passo 4)* | 1. O sistema detecta indisponibilidade ou falha de transação com o banco de dados.<br>2. O sistema executa rollback da transação e registra o log de erro.<br>3. O sistema exibe: *"Erro interno ao cadastrar escala. Tente novamente mais tarde."* |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :--- : | :--- |
| **RN-07** | Regra de Negócio | O Coordenador só pode criar escalas para a pastoral da qual é responsável designado. O Admin possui permissão global para ambas as pastorais. |
| **RN-08** | Regra de Negócio | Uma escala só pode ser criada vinculada a um Calendário de Celebrações com status aprovado pelo Pároco. |
| **RN-09** | Regra de Negócio | Cada pastoral possui sua própria escala independente por mês, mesmo compartilhando o mesmo calendário litúrgico de missas do Santuário. |
| **RNF-1.2** | Requisito Não Funcional | A criação da escala deve definir a data limite de expiração da coleta de disponibilidade para exatamente 5 dias corridos a partir do envio. |
| **RNF-4.2** | Requisito Não Funcional | A transação de criação da escala e vinculação das missas deve ser atômica (ACID). |

---

A criação da escala é a primeira etapa do ciclo operacional mensal, conectando o planejamento litúrgico do Santuário ao processo de alocação equilibrada de servidores voluntários.
