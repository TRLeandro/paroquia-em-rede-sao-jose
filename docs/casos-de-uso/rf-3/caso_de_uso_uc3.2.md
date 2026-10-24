# Casos de Uso Expandido

### [UC3.2] - [Editar Calendário de Celebrações]

> Escopo da API mensal (#S2-BE-01): Coordenador, Pároco e Admin podem editar
> `ano`, `mes` e `descricao` do calendário somente em `RASCUNHO`. Os fluxos
> abaixo descrevem a edição de celebrações individuais, cujo contrato é separado.
> A homologação e a exclusão do calendário continuam exclusivas do Pároco/Admin.

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC3.2 |
| **Nome** | Editar Calendário de Celebrações |
| **Ator Principal** | Pároco e Coordenador |
| **Atores Secundários / Interessados** | Admin |
| **Pré-condições** | 1. O usuário deve estar autenticado no sistema.<br>2. O usuário deve ter perfil de Pároco ou Coordenador com permissão de acesso.<br>3. A celebração a ser editada deve estar previamente cadastrada (UC 3.1). |
| **Pós-condições (Sucesso)** | 1. Os dados atualizados são validados e persistidos no banco de dados.<br>2. É registrado um log de auditoria contendo autor, data/hora e campos modificados.<br>3. Caso a celebração já possua escala publicada, o sistema sinaliza a necessidade de revisão. |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | O Pároco ou Coordenador localiza a celebração na listagem do calendário e clica em "Editar". | O sistema carrega os dados atuais e exibe o formulário preenchido (data, horário, tipo, pastoral e quantidade de membros necessários). |
| **2** | O Ator altera as informações necessárias e clica em "Salvar Alterações". | O sistema valida a integridade e o formato dos dados inseridos. |
| **3** | — | O sistema persiste as informações atualizadas no banco de dados. |
| **4** | — | O sistema grava o log de auditoria com os dados da modificação. |
| **5** | — | O sistema exibe mensagem de sucesso: *"Celebração atualizada com sucesso!"* e redireciona para a listagem do calendário. |

---

#### Fluxos Alternativos e Extensões

| Identificador | Condição / Ponto de Extensão | Sequência de Ações |
| :---: | :--- | :--- |
| **2a** | **Alteração da Quantidade de Membros Após Escala Publicada** | 1. O Ator altera a quantidade de membros necessários de uma celebração que já possui escala publicada.<br>2. O sistema exibe alerta: *"Esta celebração já possui escala publicada. A alteração pode exigir realocação de membros."*<br>3. Continua no passo 3 do Fluxo Principal, caso o Ator confirme. |
| ***a** | **Cancelamento da Operação**<br>*(Pode ocorrer a qualquer momento)* | 1. O Ator clica em "Cancelar".<br>2. O sistema descarta todas as alterações não salvas.<br>3. O sistema retorna à tela anterior sem gravar alterações.<br>4. O caso de uso é encerrado. |

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **2b** | **Novo horário conflita com outra celebração**<br>*(passo 2)* | 1. O sistema identifica conflito de data/horário com outra celebração já cadastrada.<br>2. O sistema exibe mensagem de erro destacando o conflito.<br>3. O sistema permanece no formulário para correção. |
| **3a** | **Falha de comunicação com o banco de dados**<br>*(passo 3)* | 1. O sistema registra o log de erro.<br>2. O sistema exibe: *"Erro interno ao salvar alterações. Tente novamente mais tarde."*<br>3. O caso de uso termina em falha sem persistir dados. |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :---: | :--- |
| **RN-21** | Regra de Negócio | Alterações em celebrações com escala já publicada devem gerar alerta explícito para revisão manual pelo Coordenador ou Pároco. |
| **RNF-1.3** | Requisito Não Funcional | Toda alteração no calendário deve ser registrada em log de auditoria contendo autor, data/hora e campos modificados. |

---

A edição de uma celebração já vinculada a uma escala publicada não desfaz automaticamente as alocações existentes, cabendo ao Coordenador ou Pároco revisar manualmente os membros escalados.
