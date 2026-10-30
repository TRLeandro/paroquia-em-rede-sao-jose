# Casos de Uso Expandido

### [UC2.1] - [Promover Perfil]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC2.1 |
| **Nome** | Promover Perfil |
| **Ator Principal** | Pároco ou Administrador |
| **Atores Secundários / Interessados** | Coordenador e Membro |
| **Pré-condições** | 1. O usuário deve estar autenticado no sistema com perfil de Pároco ou Administrador.<br>2. A pessoa a ser promovida deve estar cadastrada e ativa (UC 1.1). |
| **Pós-condições (Sucesso)** | 1. A pessoa passa a ter o perfil "Coordenador", vinculado a uma pastoral específica (Coroinhas ou Acólitos). Se ainda não tinha acesso ao sistema, é criado o login dela com o e-mail informado.<br>2. A pessoa promovida passa a ter acesso às funcionalidades de gestão de sua pastoral (RF1, RF3 e RF4).<br>3. O sistema notifica a pessoa promovida via WhatsApp e, se o login acabou de ser criado, envia por e-mail o link para ela criar a senha. |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | O Pároco (ou o Administrador) localiza a pessoa na tela de Perfis de acesso e clica em "Promover a Coordenador". | O sistema exibe um modal solicitando a pastoral de destino (Coroinhas ou Acólitos) e, se a pessoa ainda não tiver acesso ao sistema, o e-mail dela. |
| **2** | O Pároco (ou o Administrador) seleciona a pastoral e clica em "Confirmar Promoção". | O sistema valida se a pessoa já coordena alguma pastoral e se ela não é Administrador. |
| **3** | — | O sistema acrescenta o perfil "Coordenador" e a pastoral no banco de dados. Se a pessoa não tinha login, o sistema o cria sem senha e envia por e-mail o link para ela criar a senha. |
| **4** | — | O sistema enfileira o disparo assíncrono de mensagem de notificação via WhatsApp ao usuário promovido. |
| **5** | — | O sistema exibe mensagem de sucesso: *"Membro promovido a Coordenador com sucesso!"* e atualiza a listagem. |

---

#### Fluxos Alternativos e Extensões

| Identificador | Condição / Ponto de Extensão | Sequência de Ações |
| :---: | :--- | :--- |
| ***a** | **Cancelamento da Operação**<br>*(Pode ocorrer a qualquer momento)* | 1. O Pároco (ou o Administrador) clica em "Cancelar".<br>2. O sistema fecha o modal sem alterar o perfil do membro.<br>3. O caso de uso é encerrado. |

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **2a** | **Pessoa já coordena uma pastoral**<br>*(passo 2)* | 1. O sistema identifica que a pessoa já possui o perfil "Coordenador".<br>2. O sistema bloqueia a promoção e exibe: *"Esta pessoa já coordena uma pastoral."*<br>3. O caso de uso é encerrado sem alterações. |
| **2b** | **Pessoa é Administrador**<br>*(passo 2)* | 1. O sistema identifica que a pessoa possui o perfil "Administrador".<br>2. O sistema bloqueia a promoção e exibe: *"O Administrador não participa das pastorais e não pode ser Coordenador."*<br>3. O caso de uso é encerrado sem alterações. |
| **3a** | **Falha de comunicação com o banco de dados**<br>*(passo 3)* | 1. O sistema registra o log de erro.<br>2. O sistema exibe: *"Erro interno ao promover o membro. Tente novamente mais tarde."*<br>3. O caso de uso termina em falha sem persistir dados. |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :---: | :--- |
| **RN-13** | Regra de Negócio | Apenas o Pároco ou o Administrador possuem permissão para promover um membro a Coordenador. O Administrador não pode ser promovido a Coordenador, pois só opera o sistema e não participa das pastorais. |
| **RN-14** | Regra de Negócio | Menores de 18 anos podem ser promovidos ao perfil de Coordenador. |
| **RN-15** | Regra de Negócio | Uma pessoa coordena no máximo uma pastoral. Uma pastoral (Coroinhas ou Acólitos) pode ter mais de um Coordenador (ex.: um casal). |
| **RNF-2.1** | Requisito Não Funcional | A notificação de promoção deve ser enviada ao membro via integração assíncrona com o WhatsApp. |

---

A promoção de um membro a Coordenador é um ato de confiança pastoral. Não é guardado histórico das alterações de perfil: se a pessoa for rebaixada (UC 2.2), o login dela é apagado.
