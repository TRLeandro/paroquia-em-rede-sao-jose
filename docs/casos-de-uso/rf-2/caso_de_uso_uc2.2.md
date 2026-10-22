# Casos de Uso Expandido

### [UC2.2] - [Rebaixar Perfil]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC2.2 |
| **Nome** | Rebaixar Perfil |
| **Ator Principal** | Pároco ou Administrador |
| **Atores Secundários / Interessados** | Coordenador e Membro |
| **Pré-condições** | 1. O usuário deve estar autenticado no sistema com perfil de Pároco ou Administrador.<br>2. O usuário a ser rebaixado deve estar cadastrado com perfil "Coordenador". |
| **Pós-condições (Sucesso)** | 1. O perfil "Coordenador" e a pastoral são retirados do usuário. Se ele não tiver outro perfil, o login é apagado (membro não tem acesso ao sistema).<br>2. O usuário perde o acesso às funcionalidades administrativas de gestão da pastoral. |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | O Pároco (ou o Administrador) localiza o Coordenador na tela de Perfis de acesso e clica em "Rebaixar a Membro". | O sistema exibe um modal de confirmação, solicitando o motivo do rebaixamento (opcional). |
| **2** | O Pároco (ou o Administrador) confirma o rebaixamento. | O sistema valida a permissão e retira o perfil "Coordenador" e a pastoral no banco de dados. Se não restar nenhum perfil, apaga o login. |
| **3** | — | O sistema revoga as permissões administrativas da pastoral. |
| **4** | — | O sistema enfileira o disparo assíncrono de mensagem de notificação via WhatsApp ao usuário rebaixado. |
| **5** | — | O sistema exibe mensagem de sucesso: *"Coordenador rebaixado a Membro com sucesso!"* e atualiza a listagem. |

---

#### Fluxos Alternativos e Extensões

| Identificador | Condição / Ponto de Extensão | Sequência de Ações |
| :---: | :--- | :--- |
| ***a** | **Cancelamento da Operação**<br>*(Pode ocorrer a qualquer momento)* | 1. O Pároco (ou o Administrador) clica em "Cancelar" no modal de confirmação.<br>2. O sistema fecha o modal sem alterar o perfil do usuário.<br>3. O caso de uso é encerrado. |

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **2a** | **Coordenador possui responsabilidades pendentes na escala do mês corrente**<br>*(passo 2)* | 1. O sistema identifica que a pastoral ficará sem Coordenador ativo.<br>2. O sistema exibe alerta: *"Esta pastoral ficará sem Coordenador até que um novo seja promovido. Deseja continuar?"*<br>3. Se o Pároco (ou o Administrador) confirmar, o rebaixamento prossegue; caso contrário, a operação é cancelada. |
| **2b** | **Falha de comunicação com o banco de dados**<br>*(passo 2)* | 1. O sistema registra o log de erro.<br>2. O sistema exibe: *"Erro interno ao rebaixar o Coordenador. Tente novamente mais tarde."*<br>3. O caso de uso termina em falha sem persistir dados. |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :---: | :--- |
| **RN-17** | Regra de Negócio | Enquanto uma pastoral não possuir Coordenador ativo, o processo de geração da Escala Mensal para essa pastoral permanece suspenso até nova promoção (UC 2.1). |
| **RNF-2.1** | Requisito Não Funcional | A notificação de rebaixamento deve ser enviada ao membro via integração assíncrona com o WhatsApp. |

---

O rebaixamento de perfil não implica desativação da pessoa (UC 1.5): ela permanece ativa como membro, apenas perdendo o perfil de Coordenador e, se não tiver outro perfil, o acesso ao sistema.
