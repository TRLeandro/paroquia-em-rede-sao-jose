# Casos de Uso Expandido

### [UC6.1] - [Enviar Disponibilidades]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC6.1 |
| **Nome** | Enviar Disponibilidades |
| **Ator Principal** | Membro e Responsável |
| **Atores Secundários / Interessados** | Coordenador, Pároco e Admin |
| **Pré-condições** | 1. O membro deve estar previamente cadastrado e com status ativo no sistema (UC 1.1 / UC 1.2).<br>2. A escala do mês correspondente deve estar no status *"rascunho"* / *"em_coleta"* (UC 5.1).<br>3. O membro ou responsável legal deve receber e acessar o link seguro assinado (*Magic Link*) enviado no privado do WhatsApp dentro do prazo de 5 dias corridos. |
| **Pós-condições (Sucesso)** | 1. O sistema registra no banco de dados a lista de celebrações/missas em que o membro manifestou disponibilidade para servir.<br>2. É registrado o carimbo de data e hora (*timestamp*) exato da submissão para utilização no critério de desempate cronológico (*FIFO*).<br>3. O sistema emite mensagem de confirmação de envio para o voluntário na tela. |

---

#### Fluxo Principal (Caminho Feliz - Submissão via Mobile Web / Magic Link)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | O Membro ou Responsável clica no *Magic Link* recebido individualmente no WhatsApp. | O sistema valida a assinatura criptográfica e a validade temporal do token de acesso, identificando o voluntário sem exigir digitação de usuário ou senha. |
| **2** | — | O sistema renderiza o formulário responsivo com o *grid* do calendário mensal, contendo todas as celebrações e missas cadastradas para o período com seus respectivos dias, horários e locais. |
| **3** | O Ator visualiza as missas e marca as caixas de seleção (*checkboxes*) correspondentes às celebrações em que está disponível para servir. | A interface destaca visualmente os itens selecionados e exibe um contador com o total de missas marcadas. |
| **4** | O Ator clica no botão "Enviar Disponibilidade". | O sistema valida se pelo menos uma celebração foi selecionada ou se a declaração de indisponibilidade total foi formalizada. |
| **5** | — | O sistema persiste as disponibilidades vinculadas ao ID do membro, grava o carimbo de data/hora oficial do servidor (*timestamp*) e atualiza o status de resposta do membro para *"Respondido"*. |
| **6** | — | O sistema exibe tela de confirmação: *"Disponibilidade enviada com sucesso! Obrigado por sua dedicação ao altar. Você poderá editar suas respostas até o término do prazo de coleta."* |

---

#### Fluxos Alternativos e Extensões

| Identificador | Condição / Ponto de Extensão | Sequência de Ações |
| :---: | :--- | :--- |
| **3a** | **Declaração de Indisponibilidade Total no Mês** | 1. O Ator não poderá servir em nenhuma celebração no mês por motivo de viagem, estudo ou saúde.<br>2. O Ator clica na opção "Não poderei servir este mês" e preenche breve justificativa opcional.<br>3. Continua no passo 4 do Fluxo Principal, registrando o membro como ausente para o período. |
| **3b** | **Preenchimento por Pais / Responsáveis Legais (Membro Menor de Idade)** | 1. O Responsável clica no link enviado ao seu número de telefone.<br>2. O sistema exibe o nome do coroinha/filho e os dados da pastoral.<br>3. O Responsável seleciona as datas em que acompanhará o menor e confirma o envio.<br>4. Continua no passo 4 do Fluxo Principal. |

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **1a** | **Link com token inválido, expirado ou corrompido**<br>*(passo 1)* | 1. O token do Magic Link possui formato incorreto, assinatura digital inválida ou prazo superior a 5 dias.<br>2. O sistema impede o acesso ao formulário e exibe: *"Este link de acesso é inválido ou expirou. Caso necessite enviar sua disponibilidade, contate o coordenador da sua pastoral."*<br>3. O fluxo é abortado sem expor dados. |
| **1b** | **Escala já homologada ou fechada**<br>*(passo 1)* | 1. O token é válido, porém a escala já transicionou para status *"previa_gerada"* ou *"publicada"*; o sistema bloqueia o preenchimento.<br>2. O sistema exibe: *"O período de coleta de disponibilidades para esta escala já foi encerrado."* e disponibiliza link para visualização da escala publicada (UC 5.5). |
| **4a** | **Submissão com formulário em branco**<br>*(passo 4)* | 1. O Ator clica em enviar sem selecionar nenhuma missa e sem marcar a opção de indisponibilidade.<br>2. O sistema emite alerta em destaque: *"Selecione ao menos uma missa em que você pode servir ou indique a opção 'Não poderei servir este mês'."*<br>3. O sistema mantém o formulário aberto para seleção. |
| **5a** | **Falha de conectividade no envio**<br>*(passo 5)* | 1. Ocorre interrupção na conexão do dispositivo durante o envio dos dados.<br>2. O sistema preserva localmente as marcações na tela do navegador e exibe aviso: *"Falha ao conectar com o servidor. Verifique sua conexão e tente novamente."* |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :--- : | :--- |
| **RN-11** | Regra de Negócio | O carimbo de data e hora do envio (*timestamp*) deve ser armazenado com precisão de milissegundos para servir de critério de desempate (*FIFO*) na alocação de vagas. |
| **RN-23** | Regra de Negócio | O acesso ao formulário de disponibilidades não exige cadastro prévio de senha, utilizando autenticação via link seguro assinado (*Magic Link*). |
| **RNF-1.1** | Requisito Não Funcional | A autenticação por token (Magic Link) deve utilizar algoritmo criptográfico seguro (ex: HMAC-SHA256 ou JWT com chave secreta do sistema), contendo o ID do membro e a identificação do ciclo da escala. |
| **RNF-1.2** | Requisito Não Funcional | O Magic Link possui prazo de expiração estrito de 5 dias corridos a contar de sua emissão pelo sistema. |
| **RNF-1.4** | Requisito Não Funcional | A sessão pública gerada pelo Magic Link deve ser estritamente restrita ao formulário de disponibilidades, sem acesso a rotas administrativas. |
| **RNF-3.1** | Requisito Não Funcional | O formulário deve seguir princípios *Mobile-First*, com botões e caixas de seleção de tamanho mínimo adequado para toque (mínimo de 48x48px) e renderização ultrarrápida. |

---

O envio simplificado de disponibilidades via WhatsApp e Magic Link reduz drasticamente a fricção de comunicação com as famílias e voluntários, aumentando o engajamento e a pontualidade na coleta paroquial.
