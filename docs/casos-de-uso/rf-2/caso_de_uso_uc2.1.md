# Casos de Uso Expandido

### [UC2.1] - [Promover Perfil]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC2.1 |
| **Nome** | Promover Perfil |
| **Ator Principal** | Pároco |
| **Atores Secundários / Interessados** | Admin, Coordenador e Membro |
| **Pré-condições** | 1. O usuário deve estar autenticado no sistema com perfil de Pároco.<br>2. O membro a ser promovido deve estar cadastrado com status "Ativo" e perfil "Membro" (UC 1.1).<br>3. O membro deve ser maior de 18 anos. |
| **Pós-condições (Sucesso)** | 1. O perfil do usuário é atualizado para "Coordenador", vinculado a uma pastoral específica (Coroinhas ou Acólitos).<br>2. O usuário promovido passa a ter acesso às funcionalidades de gestão de sua pastoral (RF1, RF3 e RF4).<br>3. O sistema notifica o usuário promovido via WhatsApp. |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | O Pároco localiza o membro na lista de membros e clica em "Promover a Coordenador". | O sistema exibe um modal solicitando a pastoral de destino (Coroinhas ou Acólitos). |
| **2** | O Pároco seleciona a pastoral e clica em "Confirmar Promoção". | O sistema valida se a pastoral já possui um Coordenador ativo. |
| **3** | — | O sistema atualiza o perfil do usuário para "Coordenador" no banco de dados e registra o log de auditoria. |
| **4** | — | O sistema enfileira o disparo assíncrono de mensagem de notificação via WhatsApp ao usuário promovido. |
| **5** | — | O sistema exibe mensagem de sucesso: *"Membro promovido a Coordenador com sucesso!"* e atualiza a listagem. |

---

#### Fluxos Alternativos e Extensões

| Identificador | Condição / Ponto de Extensão | Sequência de Ações |
| :---: | :--- | :--- |
| **2a** | **Pastoral já possui Coordenador ativo** | 1. O sistema alerta que já existe um Coordenador para a pastoral selecionada.<br>2. O sistema pergunta se o Pároco deseja substituí-lo.<br>3. Caso confirmado, o sistema rebaixa automaticamente o Coordenador atual (UC 2.2) e continua no passo 3 do Fluxo Principal para o novo Coordenador. |
| ***a** | **Cancelamento da Operação**<br>*(Pode ocorrer a qualquer momento)* | 1. O Pároco clica em "Cancelar".<br>2. O sistema fecha o modal sem alterar o perfil do membro.<br>3. O caso de uso é encerrado. |

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **2b** | **Membro selecionado é menor de idade**<br>*(passo 2)* | 1. O sistema identifica que o membro possui idade inferior a 18 anos.<br>2. O sistema bloqueia a promoção e exibe: *"Membros menores de idade não podem ser promovidos a Coordenador."*<br>3. O caso de uso é encerrado sem alterações. |
| **3a** | **Falha de comunicação com o banco de dados**<br>*(passo 3)* | 1. O sistema registra o log de erro.<br>2. O sistema exibe: *"Erro interno ao promover o membro. Tente novamente mais tarde."*<br>3. O caso de uso termina em falha sem persistir dados. |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :---: | :--- |
| **RN-13** | Regra de Negócio | Apenas o Pároco possui permissão para promover um membro a Coordenador. |
| **RN-14** | Regra de Negócio | Um membro menor de 18 anos não pode ser promovido ao perfil de Coordenador. |
| **RN-15** | Regra de Negócio | Cada pastoral (Coroinhas ou Acólitos) possui apenas um Coordenador ativo por vez; a promoção de um novo Coordenador implica o rebaixamento automático do anterior. |
| **RNF-2.1** | Requisito Não Funcional | A notificação de promoção deve ser enviada ao membro via integração assíncrona com o WhatsApp. |

---

A promoção de um membro a Coordenador é um ato de confiança pastoral e deve permanecer registrada no histórico do sistema, mesmo que o usuário venha a ser rebaixado posteriormente (UC 2.2).
