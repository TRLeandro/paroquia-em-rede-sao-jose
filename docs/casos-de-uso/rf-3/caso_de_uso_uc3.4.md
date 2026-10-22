# Casos de Uso Expandido

### [UC3.4] - [Excluir Calendário de Celebrações]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC3.4 |
| **Nome** | Excluir Calendário de Celebrações |
| **Ator Principal** | Pároco ou Administrador |
| **Atores Secundários / Interessados** | Coordenador e Admin |
| **Pré-condições** | 1. O usuário deve estar autenticado no sistema com perfil de Pároco ou Administrador.<br>2. A celebração a ser excluída deve estar previamente cadastrada (UC 3.1). |
| **Pós-condições (Sucesso)** | 1. A celebração é removida (ou cancelada) do calendário do mês.<br>2. O histórico de celebrações passadas permanece intacto para fins de relatório. |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | O Pároco localiza a celebração na listagem do calendário e clica em "Excluir". | O sistema verifica se existe escala publicada vinculada à celebração. |
| **2** | — | O sistema exibe modal de confirmação, alertando sobre os impactos da exclusão. |
| **3** | O Pároco confirma a exclusão. | O sistema remove a celebração do calendário e registra a justificativa no log de auditoria. |
| **4** | — | O sistema exibe mensagem de sucesso: *"Celebração excluída com sucesso!"* e atualiza a listagem. |

---

#### Fluxos Alternativos e Extensões

| Identificador | Condição / Ponto de Extensão | Sequência de Ações |
| :---: | :--- | :--- |
| ***a** | **Cancelamento da Operação**<br>*(Pode ocorrer a qualquer momento)* | 1. O Pároco clica em "Cancelar" no modal de confirmação.<br>2. O sistema fecha a janela sem alterar o calendário.<br>3. O caso de uso é encerrado. |

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **1a** | **Celebração possui escala publicada com membros alocados**<br>*(passo 1)* | 1. O sistema identifica que a celebração já possui escala publicada.<br>2. O sistema bloqueia a exclusão direta e oferece a opção "Cancelar Celebração", que preserva o histórico e desvincula os membros alocados.<br>3. Se o Pároco optar pelo cancelamento, o sistema segue a partir do passo 2 do Fluxo Principal com o status "Cancelada" em vez de exclusão definitiva. |
| **3a** | **Falha de comunicação com o banco de dados**<br>*(passo 3)* | 1. O sistema registra o log de erro.<br>2. O sistema exibe: *"Erro interno ao excluir a celebração. Tente novamente mais tarde."*<br>3. O caso de uso termina em falha sem persistir dados. |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :---: | :--- |
| **RN-23** | Regra de Negócio | Celebrações com escala publicada não podem ser diretamente excluídas; devem ser canceladas, preservando o histórico para fins de relatório. |
| **RN-24** | Regra de Negócio | Apenas o Pároco e o Administrador possuem permissão para excluir ou cancelar celebrações do calendário. |

---

A exclusão de celebrações do calendário deve ser registrada com data, hora, usuário responsável pela ação e justificativa informada, para fins de controle e histórico da paróquia.
