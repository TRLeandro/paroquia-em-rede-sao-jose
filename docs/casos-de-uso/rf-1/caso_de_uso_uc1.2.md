# Casos de Uso Expandido

### [UC1.2] - [Aprovar Cadastro de Usuários]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC1.2 |
| **Nome** | Aprovar Cadastro de Usuários |
| **Ator Principal** | Pároco e Admin |
| **Atores Secundários / Interessados** | Coordenador, Membro e Responsável |
| **Pré-condições** | 1. O usuário deve estar autenticado no sistema com perfil de Pároco ou Admin.<br>2. Deve existir solicitação de cadastro com status "Pendente" realizada previamente (UC 1.1). |
| **Pós-condições (Sucesso)** | 1. O status do cadastro é atualizado para "Aprovado" (Ativo).<br>2. O membro fica habilitado para participar da coleta de disponibilidades e ser alocado em escalas.<br>3. O sistema dispara mensagem de boas-vindas e validação de contato via WhatsApp. |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | O Pároco ou Admin acessa o menu de Gestão de Membros e seleciona a aba "Cadastros Pendentes". | O sistema exibe a listagem de solicitações pendentes, informando nome, data de nascimento, telefone, responsável (se menor) e pastoral de destino. |
| **2** | O Pároco ou Admin clica em "Aprovar" no registro do membro desejado. | O sistema exibe modal de confirmação da aprovação pastoral. |
| **3** | O Pároco ou Admin confirma a aprovação. | O sistema valida a permissão e atualiza o status do membro para "Aprovado" no banco de dados. |
| **4** | — | O sistema enfileira o disparo assíncrono de mensagem de boas-vindas via API do WhatsApp para o membro (ou responsável). |
| **5** | — | O sistema exibe mensagem de sucesso: *"Cadastro aprovado com sucesso!"* e remove o registro da lista de pendências. |

---

#### Fluxos Alternativos e Extensões

| Identificador | Condição / Ponto de Extensão | Sequência de Ações |
| :---: | :--- | :--- |
| **2a** | **Recusa / Rejeição de Cadastro** | 1. O Pároco ou Admin clica em "Recusar".<br>2. O sistema exibe campo para preenchimento obrigatório da justificativa da recusa.<br>3. O Pároco ou Admin insere o motivo e confirma.<br>4. O sistema atualiza o status para "Recusado", grava a justificativa no log e notifica a coordenação.<br>5. O caso de uso é encerrado. |
| **2b** | **Aprovação em Lote** | 1. O Pároco ou Admin seleciona múltiplos cadastros pendentes via caixa de seleção.<br>2. O Pároco ou Admin clica em "Aprovar Selecionados".<br>3. Continua no passo 3 do Fluxo Principal para cada registro selecionado. |
| ***a** | **Cancelamento da Operação**<br>*(Pode ocorrer a qualquer momento)* | 1. O Pároco ou Admin clica em "Cancelar".<br>2. O sistema fecha a confirmação sem alterar o status do cadastro.<br>3. O caso de uso é encerrado. |

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **3a** | **Falha de comunicação com o banco de dados**<br>*(passo 3)* | 1. O sistema registra o log de erro.<br>2. O sistema exibe: *"Erro interno ao aprovar cadastro. Tente novamente mais tarde."*<br>3. O caso de uso termina em falha sem persistir dados. |
| **4a** | **Falha de envio na API do WhatsApp**<br>*(passo 4)* | 1. O sistema registra falha de comunicação com a API de mensageria.<br>2. O cadastro permanece aprovado, mas o contato é sinalizado como *"Falha na validação de WhatsApp"* para verificação da coordenação.<br>3. O sistema aplica política de retentativas automáticas na fila assíncrona. |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :---: | :--- |
| **RN-02** | Regra de Negócio | Apenas o Pároco e o Administrador possuem permissão para homologar/aprovar cadastros de membros. |
| **RN-03** | Regra de Negócio | Membros com status "Pendente" não podem receber Magic Links de disponibilidade nem serem alocados em missas/escalas. |
| **RNF-1.3** | Requisito Não Funcional | A visualização dos dados para aprovação deve proteger informações sensíveis em conformidade com a LGPD e registrar log de quem realizou a validação.<br> |
| **RNF-2.1** | Requisito Não Funcional | A mensagem de boas-vindas e validação de contato deve ser enviada via integração assíncrona com o WhatsApp. |

---