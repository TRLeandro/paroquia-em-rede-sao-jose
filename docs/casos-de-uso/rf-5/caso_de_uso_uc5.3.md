# Casos de Uso Expandido

### [UC5.3] - [Status de Escalas]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC5.3 |
| **Nome** | Status de Escalas |
| **Ator Principal** | Sistema, Membro e Admin |
| **Atores Secundários / Interessados** | Coordenador, Pároco e Responsável |
| **Pré-condições** | 1. A escala mensal deve ter sido criada no sistema (UC 5.1).<br>2. Para ações dos membros/responsáveis: o usuário deve possuir link seguro com token válido (UC 6.1).<br>3. Para ações administrativas: o usuário deve estar autenticado com perfil autorizado. |
| **Pós-condições (Sucesso)** | 1. O estado da escala é alterado no banco de dados em conformidade com o ciclo de vida (*rascunho* $\rightarrow$ *em_coleta* $\rightarrow$ *previa_gerada* $\rightarrow$ *em_homologacao* $\rightarrow$ *publicada* $\rightarrow$ *arquivada*).<br>2. As regras de permissão de preenchimento, bloqueio de formulários e imutabilidade da grade são aplicadas com base no status atual.<br>3. Notificações e gatilhos de sistema correspondentes a cada mudança de estado são acionados. |

---

#### Fluxo Principal (Caminho Feliz - Transição pelo Ciclo de Vida da Escala)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | O Coordenador ou Admin cria a escala (UC 5.1). | O sistema define o status como *"rascunho"* (ou *"em_coleta"*), liberando o formulário público via Magic Link para que Membros e Responsáveis preencham disponibilidades. |
| **2** | Membros e Responsáveis acessam o formulário enquanto o status for *"em_coleta"*. | O sistema aceita envios e edições de disponibilidade normalmente. |
| **3** | O prazo de 5 dias expira ou o Coordenador/Admin encerra a fase de coleta (UC 5.2). | O Sistema transita automaticamente o status para *"previa_gerada"*, revoga a edição de disponibilidades e bloqueia o formulário público. |
| **4** | O Coordenador revisa as alocações e clica em "Submeter para Homologação do Pároco". | O sistema valida a completude das celebrações e transita o status para *"em_homologacao"*, notificando o Pároco. |
| **5** | O Pároco analisa a escala e realiza a homologação oficial (UC 5.4). | O sistema atualiza o status para *"publicada"*. |
| **6** | — | Com o status *"publicada"*, o sistema:<br>1. Bloqueia definitivamente a edição das missas regulares cadastradas na escala;<br>2. Inicia o disparo das mensagens de convocação individual via WhatsApp;<br>3. Libera a visualização pública oficial da escala e dos dias de serviço dos membros. |
| **7** | Ao término do mês civil correspondente, o agendador do Sistema atualiza a escala. | O sistema transita a escala para o status *"arquivada"*, consolidando o histórico definitivo de participações. |

---

#### Fluxos Alternativos e Extensões

| Identificador | Condição / Ponto de Extensão | Sequência de Ações |
| :---: | :--- | :--- |
| **2a** | **Tentativa de Acesso do Membro com Escala em Status "Publicada" ou "Prévia Gerada"** | 1. O Membro clica no Magic Link após o encerramento da fase de coleta.<br>2. O sistema detecta que o status não é mais *"em_coleta"*; exibe aviso amigável: *"O período de envio de disponibilidades desta escala já foi encerrado. A escala definitiva já se encontra publicada para consulta."*<br>3. O sistema redireciona para a visualização da escala publicada (UC 5.5). |
| **4a** | **Retorno para Ajustes Solicitado pelo Pároco** | 1. O Pároco rejeita a prévia enviada para homologação com apontamento de correções.<br>2. O sistema retrocede o status de *"em_homologacao"* para *"previa_gerada"*.<br>3. O sistema notifica a coordenação com a justificativa para que sejam feitos ajustes manuais. |
| **6a** | **Inclusão de Missa Esporádica em Escala Publicada (Missa de Última Hora)** | 1. O Pároco cadastra uma missa de última hora fora do calendário regular (UC 4.2 / UC 4.6).<br>2. O sistema anexa a celebração à escala publicada sem alterar as celebrações regulares já fixadas.<br>3. O Pároco convoca servidores diretamente para essa missa específica. |

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **3a** | **Tentativa de submissão de disponibilidade fora de prazo**<br>*(passo 2)* | 1. A requisição HTTP de envio de disponibilidade chega ao servidor após a transição do status para *"previa_gerada"*; o sistema recusa a persistência dos dados.<br>2. O sistema retorna mensagem: *"Período de coleta expirado. Suas respostas não puderam ser gravadas."* |
| **5a** | **Tentativa de homologação sem validação prévia da coordenação**<br>*(passo 5)* | 1. Um usuário tenta forçar a publicação de uma escala que ainda se encontra em *"rascunho"* ou *"em_coleta"*.<br>2. O sistema impede a transição inválida de estados e exibe: *"A escala deve passar pela fase de prévia e validação antes da publicação definitiva."* |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :--- : | :--- |
| **RN-13** | Regra de Negócio | A máquina de estados da escala segue rigorosamente o fluxo: *Rascunho / Em Coleta* $\rightarrow$ *Prévia Gerada* $\rightarrow$ *Em Homologação* $\rightarrow$ *Publicada* $\rightarrow$ *Arquivada*. |
| **RN-14** | Regra de Negócio | Enquanto a escala estiver em *"rascunho"* ou *"em_coleta"*, o formulário público via Magic Link permanece editável pelo voluntário. Ao mudar de status, o formulário é bloqueado de forma irrevogável. |
| **RN-15** | Regra de Negócio | Uma vez com status *"publicada"*, as missas regulares e membros alocados não podem ser alterados em massa, garantindo a previsibilidade litúrgica. Apenas missas esporádicas de última hora podem ser criadas pelo Pároco. |
| **RNF-1.4** | Requisito Não Funcional | O sistema deve assegurar que requisições públicas de envio de formulário sejam validadas contra o status atual da escala no backend, independentemente do estado da interface cliente. |

---

O gerenciamento consistente de status assegura que cada fase do planejamento paroquial tenha papéis, permissões e restrições bem definidos, evitando conflitos operacionais e dados desatualizados.
