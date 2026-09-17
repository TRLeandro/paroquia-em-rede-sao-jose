# Casos de Uso Expandido

### [UC4.5] - [Excluir Missas]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC4.5 |
| **Nome** | Excluir Missas |
| **Ator Principal** | Pároco, Coordenador e Admin |
| **Atores Secundários / Interessados** | Membro e Responsável |
| **Pré-condições** | 1. O usuário deve estar autenticado no sistema.<br>2. O usuário deve ter perfil com permissão (Pároco, Admin ou Coordenador da respectiva pastoral).<br>3. A missa a ser excluída deve estar cadastrada com data/horário futuro. |
| **Pós-condições (Sucesso)** | 1. A missa é cancelada/removida do calendário operacional.<br>2. Os membros previamente alocados são desvinculados e notificados via WhatsApp.<br>3. O histórico de participações passadas permanece intacto para fins de relatórios. |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | O Ator localiza a missa na listagem e clica em "Excluir"/"Cancelar Missa". | O sistema verifica se há membros alocados na escala da missa. |
| **2** | — | O sistema exibe modal de confirmação, alertando sobre a quantidade de membros afetados. |
| **3** | O Ator confirma a exclusão. | O sistema atualiza o status da missa para "Cancelada" e desvincula os membros alocados. |
| **4** | — | O sistema enfileira o disparo assíncrono de notificação via WhatsApp aos membros afetados e registra o log de auditoria. |
| **5** | — | O sistema exibe mensagem de sucesso: *"Missa cancelada com sucesso!"* e atualiza a listagem. |

---

#### Fluxos Alternativos e Extensões

| Identificador | Condição / Ponto de Extensão | Sequência de Ações |
| :---: | :--- | :--- |
| ***a** | **Cancelamento da Operação**<br>*(Pode ocorrer a qualquer momento)* | 1. O Ator clica em "Cancelar" no modal de confirmação.<br>2. O sistema fecha a janela sem alterar o status da missa.<br>3. O caso de uso é encerrado. |

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **1a** | **Missa já realizada (data/hora no passado)**<br>*(passo 1)* | 1. O sistema identifica que a data da missa já passou.<br>2. O sistema bloqueia a exclusão, permitindo apenas o arquivamento para histórico.<br>3. O caso de uso é encerrado sem alterações. |
| **3a** | **Falha de comunicação com o banco de dados**<br>*(passo 3)* | 1. O sistema registra o log de erro.<br>2. O sistema exibe: *"Erro interno ao cancelar a missa. Tente novamente mais tarde."*<br>3. Nenhuma alteração é persistida. |
| **4a** | **Falha no disparo da notificação via WhatsApp**<br>*(passo 4)* | 1. O sistema registra falha de comunicação com a API de mensageria.<br>2. A mensagem permanece na fila assíncrona com mecanismo de retentativas automáticas.<br>3. O cancelamento da missa é mantido, independentemente do envio da notificação. |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :---: | :--- |
| **RN-32** | Regra de Negócio | O Coordenador só pode excluir/cancelar missas vinculadas à sua própria pastoral. Pároco e Admin podem excluir missas de qualquer pastoral. |
| **RN-33** | Regra de Negócio | Missas já realizadas não podem ser excluídas, apenas mantidas no histórico. |
| **RNF-2.1** | Requisito Não Funcional | A notificação de cancelamento aos membros afetados deve ser enviada via integração assíncrona com o WhatsApp. |

---

O cancelamento de uma missa deve ser registrado com data, hora, usuário responsável pela ação e justificativa informada, para fins de controle e histórico da paróquia.
