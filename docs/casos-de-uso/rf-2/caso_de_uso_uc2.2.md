# Casos de Uso Expandido

### [UC2.2] - [Rebaixar Perfil]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC2.2 |
| **Nome** | Rebaixar Perfil |
| **Ator Principal** | Pároco |
| **Atores Secundários / Interessados** | Admin, Coordenador e Membro |
| **Pré-condições** | 1. O usuário deve estar autenticado no sistema com perfil de Pároco.<br>2. O usuário a ser rebaixado deve estar cadastrado com perfil "Coordenador". |
| **Pós-condições (Sucesso)** | 1. O perfil do usuário é atualizado para "Membro".<br>2. O usuário perde o acesso às funcionalidades administrativas de gestão da pastoral.<br>3. O histórico de coordenação anterior é preservado para fins de relatório. |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | O Pároco localiza o Coordenador na lista de membros e clica em "Rebaixar a Membro". | O sistema exibe um modal de confirmação, solicitando o motivo do rebaixamento (opcional). |
| **2** | O Pároco confirma o rebaixamento. | O sistema valida a permissão e atualiza o perfil do usuário para "Membro" no banco de dados. |
| **3** | — | O sistema revoga as permissões administrativas da pastoral e registra o log de auditoria. |
| **4** | — | O sistema enfileira o disparo assíncrono de mensagem de notificação via WhatsApp ao usuário rebaixado. |
| **5** | — | O sistema exibe mensagem de sucesso: *"Coordenador rebaixado a Membro com sucesso!"* e atualiza a listagem. |

---

#### Fluxos Alternativos e Extensões

| Identificador | Condição / Ponto de Extensão | Sequência de Ações |
| :---: | :--- | :--- |
| **1a** | **Rebaixamento automático por substituição (UC 2.1)** | 1. O Pároco promove um novo Coordenador para uma pastoral que já possui um responsável ativo (UC 2.1, extensão 2a).<br>2. O sistema executa este caso de uso automaticamente para o Coordenador atual, continuando no passo 2 do Fluxo Principal. |
| ***a** | **Cancelamento da Operação**<br>*(Pode ocorrer a qualquer momento)* | 1. O Pároco clica em "Cancelar" no modal de confirmação.<br>2. O sistema fecha o modal sem alterar o perfil do usuário.<br>3. O caso de uso é encerrado. |

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **2a** | **Coordenador possui responsabilidades pendentes na escala do mês corrente**<br>*(passo 2)* | 1. O sistema identifica que a pastoral ficará sem Coordenador ativo.<br>2. O sistema exibe alerta: *"Esta pastoral ficará sem Coordenador até que um novo seja promovido. Deseja continuar?"*<br>3. Se o Pároco confirmar, o rebaixamento prossegue; caso contrário, a operação é cancelada. |
| **2b** | **Falha de comunicação com o banco de dados**<br>*(passo 2)* | 1. O sistema registra o log de erro.<br>2. O sistema exibe: *"Erro interno ao rebaixar o Coordenador. Tente novamente mais tarde."*<br>3. O caso de uso termina em falha sem persistir dados. |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :---: | :--- |
| **RN-16** | Regra de Negócio | O histórico de usuários que já exerceram o perfil de Coordenador de uma pastoral deve ser mantido para fins de relatório e auditoria. |
| **RN-17** | Regra de Negócio | Enquanto uma pastoral não possuir Coordenador ativo, o processo de geração da Escala Mensal para essa pastoral permanece suspenso até nova promoção (UC 2.1). |
| **RNF-2.1** | Requisito Não Funcional | A notificação de rebaixamento deve ser enviada ao membro via integração assíncrona com o WhatsApp. |

---

O rebaixamento de perfil não implica desativação do usuário (UC 1.5): o membro permanece ativo no sistema, apenas perdendo as permissões administrativas de Coordenador.
