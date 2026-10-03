# Casos de Uso Expandido

### [UC4.3] - [Editar Missas]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC4.3 |
| **Nome** | Editar Missas |
| **Ator Principal** | Pároco e Admin |
| **Atores Secundários / Interessados** | Coordenador |
| **Pré-condições** | 1. O usuário deve estar autenticado no sistema com perfil de Pároco ou Admin.<br>2. A missa a ser editada deve estar previamente cadastrada, seja automaticamente (UC 4.1) ou manualmente (UC 4.2). |
| **Pós-condições (Sucesso)** | 1. Os dados atualizados são validados e persistidos no banco de dados.<br>2. É registrado um log de auditoria contendo autor, data/hora e campos modificados.<br>3. Caso a missa já possua escala publicada, o sistema sinaliza a necessidade de revisão dos membros alocados. |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | O Pároco ou Admin localiza a missa na listagem e clica em "Editar". | O sistema carrega os dados atuais e exibe o formulário preenchido (data, horário, tipo, pastoral e quantidade de membros necessários). |
| **2** | O Ator altera as informações necessárias e clica em "Salvar Alterações". | O sistema valida a integridade e o formato dos dados inseridos. |
| **3** | — | O sistema persiste as informações atualizadas no banco de dados. |
| **4** | — | O sistema grava o log de auditoria com os dados da modificação. |
| **5** | — | O sistema exibe mensagem de sucesso: *"Missa atualizada com sucesso!"* e redireciona para a listagem. |

---

#### Fluxos Alternativos e Extensões

| Identificador | Condição / Ponto de Extensão | Sequência de Ações |
| :---: | :--- | :--- |
| **2a** | **Alteração da Quantidade de Membros Após Escala Publicada** | 1. O Ator altera a quantidade de membros necessários de uma missa que já possui escala publicada.<br>2. O sistema exibe alerta sobre a necessidade de realocação e a obrigatoriedade de notificar os membros já escalados.<br>3. Continua no passo 3 do Fluxo Principal, caso o Ator confirme. |
| ***a** | **Cancelamento da Operação**<br>*(Pode ocorrer a qualquer momento)* | 1. O Ator clica em "Cancelar".<br>2. O sistema descarta todas as alterações não salvas.<br>3. O sistema retorna à tela anterior sem gravar alterações.<br>4. O caso de uso é encerrado. |

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **2b** | **Novo horário conflita com outra missa já cadastrada**<br>*(passo 2)* | 1. O sistema identifica conflito de data/horário com outra missa da mesma pastoral.<br>2. O sistema exibe mensagem de erro destacando o conflito.<br>3. O sistema permanece no formulário para correção. |
| **3a** | **Falha de comunicação com o banco de dados**<br>*(passo 3)* | 1. O sistema registra o log de erro.<br>2. O sistema exibe: *"Erro interno ao salvar alterações. Tente novamente mais tarde."*<br>3. O caso de uso termina em falha sem persistir dados. |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :---: | :--- |
| **RN-29** | Regra de Negócio | Missas com escala já publicada só podem ter data ou horário alterados mediante confirmação explícita do Ator, por gerar necessidade de notificar os membros já alocados. |
| **RNF-2.1** | Requisito Não Funcional | Qualquer notificação decorrente de alteração em missa publicada deve ser enviada de forma assíncrona via WhatsApp. |

---

A edição se aplica tanto às missas geradas automaticamente (UC 4.1) quanto às cadastradas manualmente (UC 4.2), sem alterar a celebração de origem no calendário (UC 3.2).
