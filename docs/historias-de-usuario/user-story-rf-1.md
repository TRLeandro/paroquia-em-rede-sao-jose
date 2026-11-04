# User Story - Requisito Funcional 1: Gerenciar Usuários

> **Documento histórico.** Registra o planejamento original e não acompanha todas as decisões atuais (ex.: coleta com prazo livre em vez de 5 dias, sem relatórios de assiduidade, missa de última hora e perfis de acesso em pop-up, funções na escala, calendário litúrgico importado, hospedagem no Azure e Cloudflare). O comportamento vigente está no código, no [diagrama de classes](../diagramas/administrativo.plantuml), nos [contratos](../contracts/) e nas notas `backend/NOTAS-MVP.md` e `frontend/NOTAS-MVP.md`.

| Caso de Uso | Quem | O que | Por quê |
| --- | --- | --- | --- |
| UC-1.1 | Admin e Coordenador | Cadastrar membros e responsáveis legais | Para ter controle sobre os membros e pais das pastorais |
| UC-1.2 | Admin e Pároco | Aprovar o cadastro de novos membros | Para ter maior controle sobre a entrada de novos membros nas pastorais |
| UC-1.3 | Admin e Coordenador | Editar dados pessoais dos membros | Para corrigir informações incorretas ou desatualizadas |
| UC-1.4 | Admin, Pároco e Coordenador | Visualizar de forma individual e coletiva as informações dos membros | Para ter visão geral da quantidade de membros e análise do servir de cada um |
| UC-1.5 | Admin e Pároco | Desativar membros que não participam mais da pastoral | Para que não apareçam no calendário, mas ainda possua um registro do ex-membro |
| UC-1.6 | Admin e Coordenador | Enviar avisos ao usuário e/ou responsável | Para que recebam o formulário de coleta de disponibilidade e lembretes pré-missas |

## Critérios de Aceite

- **UC 1.1 - Cadastrar Usuários**<br>
[] Dado que estou logado com perfil Admin ou Coordenador, quando eu clicar no botão de cadastrar novo membro, então o sistema deve apresentar um modal do formulário de cadastro de membros<br>
[] Dado que estou preenchendo o formulário de cadastro, o sistema deve exibir os campos: nome, telefone, data de nascimento, data de envio para a pastoral, pastoral que pertence (coroinhas ou cerimoniários); se o membro for menor de 18 anos, também nome, telefone e data de nascimento do responsável<br>
[] Dado que o membro é maior de 18 anos, então o telefone dele é obrigatório; dado que é menor, então o telefone do responsável é obrigatório e o do membro é opcional<br>
[] Dado que o cadastro foi salvo, então o consentimento só é registrado quando o próprio membro (ou o responsável, se menor) aceitar o termo no primeiro Magic Link<br>
[] Dado que estou preenchendo o formulário de cadastro mas deixo um campo obrigatório em branco ou com campos inválidos, então o sistema deve validar o formulário e apresentar uma mensagem de erro indicando o campo pendente<br>
[] Dado que preenchi o formulário corretamente, então o sistema deve salvar os dados do novo membro na lista de membros<br>

---

- **UC 1.2 - Aprovar Cadastro de Novos Membros**<br>
[] Dado que estou logado como Admin ou Pároco, quando é realizado um novo cadastro de membro, então o sistema deve apresentar a lista de membros pendentes de aprovação<br>
[] Dado que o Admin ou Pároco clicar em aprovar, então o sistema deve passar a contabilizar o membro aprovado nas escalas futuras e enviar mensagem de boas-vindas ao membro<br>
[] Dado que o Admin ou Pároco clicar em recusar, então o sistema deve apresentar um modal de confirmação da recusa<br>
[] Dado que o Admin ou Pároco confirmar a recusa, então o sistema deve marcar o cadastro como recusado e notificar o coordenador da pastoral<br>

---

- **UC 1.3 - Editar Dados Pessoais dos Membros**<br>
[] Dado que estou logado como Admin ou Coordenador, quando eu clicar no botão de editar membro, então o sistema deve apresentar um modal do formulário de edição de membros<br>
[] Dado que estou preenchendo o formulário de edição, então o sistema deve exibir os mesmos campos do formulário de cadastro com os dados previamente preenchidos<br>
[] Dado que preenchi o formulário de edição corretamente, então o sistema deve salvar os dados do membro e atualizar a lista de membros<br>
[] Dado que preenchi o formulário de edição corretamente, quando ocorre um erro ao salvar os dados, então o sistema deve apresentar uma mensagem de erro e não salvar os dados<br>
[] Dado que preenchi o formulário de edição mas deixo um campo obrigatório em branco ou com campos inválidos, então o sistema deve validar o formulário e apresentar uma mensagem de erro indicando o campo pendente<br>

---

- **UC 1.4 - Visualizar Usuários**<br>
[] Dado que estou logado como Admin ou Pároco, quando eu clicar estiver na tela de "Gestão de membros", então o sistema deve apresentar a lista de membros organizada por pastoral
<br>
[] Dado que estou logado como Coordenador, quando eu estiver na tela de "Gestão de Membros", então o sistema deve exibir apenas os membros vinculados à pastoral que pertenço<br>
[] Dado que estou visualizando a lista de membros, então o sistema deve exibir os seguintes campos: nome abreviado, cargo(coroinha ou cerimoniário), idade, tempo de serviço, telefone parcialmente mascarado, telefone do responsável (se menor de idade), status, botões de ação<br>
[] Dado que estou visualizando a lista de membros, então o sistema deve disponibilizar para cada membro as seguintes ações: Visualizar Perfil, Editar Dados, Desativar (apenas Admin e Pároco) e Enviar Aviso<br>
[] Dado que estou visualizando a lista de membros e clico em visualizar perfil de um membro, então o sistema deve apresentar a tela de perfil completo do membro com dados descriptografados e histórico de escalas, registrando assim o log de quem acessou essas informações e em qual momento<br>
[] Dado que estou visualizando a lista de membros e clico em editar dados de um membro, então o sistema deve executar o caso de uso estendido UC 1.3<br>
[] Dado que estou visualizando a lista de membros e clico em desativar um membro, então o sistema deve executar o caso de uso estendido UC 1.5<br>
[] Dado que estou visualizando a lista de membros e clico em enviar aviso a um membro, então o sistema deve executar o caso de uso estendido UC 1.6<br>

---

- **UC 1.5 - Desativar Usuários**<br>
[] Dado que estou logado como Admin ou Pároco, quando eu clicar no botão de desativar de um membro, então o sistema deve apresentar um modal de confirmação da desativação<br>
[] Dado que estou no modal de confirmação, então o sistema deve exibir o nome do membro e o aviso sobre os impactos nas escalas<br>
[] Dado que preenchi o modal de confirmação corretamente, então o sistema deve salvar os dados do membro e atualizar a lista de membros<br>
[] Dado que preenchi o modal de confirmação corretamente, quando ocorre um erro ao salvar os dados, então o sistema deve apresentar uma mensagem de erro e não salvar os dados<br>

---

- **UC 1.6 - Enviar Aviso a Usuário e/ou Responsável**<br>
[] Dado que estou logado como Admin ou Coordenador, quando eu clicar no botão de enviar aviso de um membro, então o sistema deve apresentar um modal de confirmação com o motivo do aviso<br>
[] Dado que estou preenchendo o modal de confirmação, então o sistema deve exibir os campos: nome do membro, data de envio e motivo do aviso (pré-definido ou customizado)<br>
[] Dado que o sistema enviou o aviso com sucesso, então o sistema deve apresentar uma mensagem de sucesso e registrar o log dessa mensagem contendo quem enviou, qual mensagem, data de envio e para quem foi enviado<br>