# Casos de Uso Expandido

### [UC1.5] - [Desativar Usuários]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC1.5 |
| **Nome** | Desativar Usuários |
| **Ator Principal** | Pároco, Admin e Coordenador |
| **Atores Secundários / Interessados** | Membro e Responsável |
| **Pré-condições** | 1. O usuário deve estar autenticado no sistema.<br>2. O usuário deve ter perfil com permissão (Pároco, Admin ou Coordenador da respectiva pastoral).<br>3. O usuário/membro a ser desativado deve estar cadastrado com status "Ativo". |
| **Pós-condições (Sucesso)** | 1. O status do usuário é alterado para "Inativo" no banco de dados (exclusão lógica / soft delete).<br>2. O membro deixa de ser incluído em novas coletas de disponibilidade e escalas.<br>3. O histórico de participações passadas permanece intacto para fins de relatórios. |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | O Ator localiza o membro ativo na lista de membros (ou tela de edição) e clica no botão "Desativar". | O sistema exibe um modal de confirmação de inativação, alertando sobre os impactos no agendamento e solicitando o motivo. |
| **2** | O Ator seleciona ou preenche o motivo da desativação (ex: "Desistência voluntária", "Mudança de paróquia", "Limite de idade") e clica em "Confirmar Desativação". | O sistema verifica se o membro possui escalas futuras em aberto. |
| **3** | — | O sistema atualiza o status do membro para "Inativo" no banco de dados e registra a justificativa no log de auditoria. |
| **4** | — | O sistema exibe mensagem de sucesso: *"Membro desativado com sucesso!"* e atualiza a listagem de membros. |

---

#### Fluxos Alternativos e Extensões

| Identificador | Condição / Ponto de Extensão | Sequência de Ações |
| :---: | :--- | :--- |
| **1a** | **Desativação acionada a partir de Editar Usuários (UC 1.3)** | 1. O Ator clica em "Desativar Membro" no formulário de edição.<br>2. Continua no passo 1 do Fluxo Principal (exibindo modal de confirmação). |
| **2a** | **Reativação de Membro Inativo** | 1. O Ator filtra a lista por "Inativos" e clica em "Reativar" no registro do membro.<br>2. O sistema exibe modal de confirmação.<br>3. O Ator confirma a reativação.<br>4. O sistema altera o status para "pendente", exijindo aprovação do pároco e atualiza a lista. |
| ***a** | **Cancelamento da Operação**<br>*(Pode ocorrer a qualquer momento)* | 1. O Ator clica em "Cancelar" no modal de confirmação.<br>2. O sistema fecha a janela sem alterar o status do membro.<br>3. O caso de uso é encerrado. |

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **2b** | **Membro vinculado a escalas futuras já publicadas**<br>*(passo 2)* | 1. O sistema identifica que o membro está alocado em missas com data posterior à atual.<br>2. O sistema exibe alerta específico: *"O membro está alocado em missas futuras. Deseja desativá-lo e liberar as vagas na escala?"*<br>3. Se o Ator confirmar, o sistema desativa o membro e desvincula-o das missas futuras; se recusar, a operação é cancelada. |
| **3a** | **Falha de comunicação com o banco de dados**<br>*(passo 3)* | 1. O sistema registra o log de erro.<br>2. O sistema exibe: *"Erro interno ao desativar membro. Tente novamente mais tarde."*<br>3. Nenhuma alteração é persistida. |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :--- :--- | :--- |
| **RN-08** | Regra de Negócio | A exclusão de membros deve ser estritamente lógica (soft delete). Registros passados de participação em missas e relatórios não podem ser apagados. |
| **RN-09** | Regra de Negócio | Membros com status "Inativo" não devem receber Magic Links para preenchimento de disponibilidade nem notificações de 24h via WhatsApp. |
| **RN-10** | Regra de Negócio | O Coordenador só pode desativar membros vinculados à sua própria pastoral. Pároco e Admin podem desativar membros de qualquer pastoral. |

---

A inativação de um membro deve ser registrada com data, hora, usuário responsável pela ação e justificativa informada para fins de controle e histórico da paróquia.

