# Casos de Uso Expandido

### [UC6.4] - [Editar Disponibilidades]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC6.4 |
| **Nome** | Editar Disponibilidades |
| **Ator Principal** | Membro e Responsável |
| **Atores Secundários / Interessados** | Coordenador e Admin |
| **Pré-condições** | 1. O membro ou responsável deve ter submetido uma resposta prévia de disponibilidade (UC 6.1).<br>2. O período de coleta de disponibilidades (5 dias corridos) deve estar vigente.<br>3. A escala do mês deve permanecer no status *"rascunho"* ou *"em_coleta"*; a escala não pode ter transitado para *"previa_gerada"* ou *"publicada"*. |
| **Pós-condições (Sucesso)** | 1. As respostas de disponibilidade do membro são atualizadas no banco de dados com as novas celebrações selecionadas.<br>2. O carimbo de data e hora (*timestamp*) de atualização é registrado.<br>3. O sistema exibe mensagem de confirmação da retificação para o usuário. |

---

#### Fluxo Principal (Caminho Feliz - Edição pelo Voluntário via Magic Link)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | O Membro ou Responsável acessa novamente o *Magic Link* recebido no WhatsApp dentro do prazo de 5 dias corridos. | O sistema valida o token de acesso e reconhece que o usuário já respondeu previamente ao formulário. |
| **2** | — | O sistema renderiza o formulário com o *grid* do calendário mensal, mantendo previamente marcadas as celebrações selecionadas no envio anterior. |
| **3** | O Ator modifica suas escolhas, desmarcando missas em que não poderá mais servir ou marcando novas celebrações em que se tornou disponível. | O sistema atualiza os contadores na tela e reflete as alterações visualmente em tempo real. |
| **4** | O Ator clica no botão "Salvar Alterações de Disponibilidade". | O sistema valida a integridade das opções marcadas. |
| **5** | — | O sistema substitui as vinculações anteriores pelas novas opções selecionadas no banco de dados e atualiza o carimbo de data/hora da resposta. |
| **6** | — | O sistema emite mensagem de confirmação: *"Suas disponibilidades foram atualizadas com sucesso! Você pode alterá-las novamente até o encerramento do prazo de coleta."* |

---

#### Fluxos Alternativos e Extensões

| Identificador | Condição / Ponto de Extensão | Sequência de Ações |
| :---: | :--- | :--- |
| **3a** | **Alteração para Indisponibilidade Total** | 1. O Ator havia marcado celebrações, mas surge um imprevisto para todo o mês.<br>2. O Ator clica em "Limpar Seleção" e ativa a opção "Não poderei mais servir este mês".<br>3. Continua no passo 4 do Fluxo Principal, removendo o membro das missas daquele período. |
| **4a** | **Edição Assistida pela Coordenação (Suporte Operacional)** | 1. O membro entra em contato com o Coordenador informando impossibilidade de usar o smartphone.<br>2. O Coordenador, autenticado no painel, abre a ficha de disponibilidade do membro e realiza o ajuste manual solicitado a pedido do voluntário.<br>3. O sistema grava o log indicando que a edição foi realizada pelo Coordenador sob solicitação. |
| ***a** | **Descarte das Alterações**<br>*(Pode ocorrer a qualquer momento)* | 1. O Ator fecha o navegador ou clica em "Descartar Alterações".<br>2. O sistema mantém as respostas da última submissão válida sem alterações.<br>3. O caso de uso é finalizado. |

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **1a** | **Tentativa de edição com prazo expirado (após 5 dias)**<br>*(passo 1)* | 1. O Ator tenta acessar o Magic Link após o encerramento dos 5 dias de coleta.<br>2. O sistema detecta a expiração e exibe tela informativa: *"O prazo para envio e alteração de disponibilidades deste mês encerrou. Entre em contato com a coordenação caso precise de ajustes emergenciais."*<br>3. O sistema impede qualquer modificação nos registros. |
| **1b** | **Tentativa de edição com escala em status "Prévia Gerada" ou "Publicada"**<br>*(passo 1)* | 1. O Ator tenta enviar alterações no momento em que a coordenação já fechou a prévia ou a escala já foi homologada pelo Pároco.<br>2. O sistema rejeita o salvamento e exibe: *"A escala deste mês já se encontra fechada para elaboração/publicação. As disponibilidades não podem mais ser alteradas."* |
| **5a** | **Falha de persistência durante a atualização**<br>*(passo 5)* | 1. Ocorre instabilidade no banco de dados durante a regravação dos dados.<br>2. O sistema reverte a transação, preservando as opções enviadas na submissão original sem perda de dados.<br>3. O sistema exibe: *"Erro temporário ao atualizar. Suas respostas anteriores continuam salvas. Tente salvar novamente."* |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :--- : | :--- |
| **RN-27** | Regra de Negócio | O membro pode editar sua resposta quantas vezes forem necessárias dentro da janela estrita de 5 dias corridos a partir do início da coleta. |
| **RN-28** | Regra de Negócio | Para fins de desempate (*FIFO*), o carimbo cronológico considerado pelo algoritmo de alocação automática será o da última alteração confirmada pelo usuário. |
| **RNF-1.1** | Requisito Não Funcional | O Magic Link deve manter a mesma chave de acesso reutilizável e segura durante toda a vigência da janela de 5 dias para o mesmo membro. |
| **RNF-1.2** | Requisito Não Funcional | A expiração do link após o prazo de 5 dias deve ser fiscalizada e bloqueada de forma determinística pelo backend. |

---

A flexibilidade de edição durante a janela de coleta dá tranquilidade às famílias para ajustar imprevistos de agenda sem sobrecarregar os coordenadores com trocas manuais constantes.
