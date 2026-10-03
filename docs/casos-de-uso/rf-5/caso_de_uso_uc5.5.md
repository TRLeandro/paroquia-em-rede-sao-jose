# Casos de Uso Expandido

### [UC5.5] - [Visualizar Escalas]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC5.5 |
| **Nome** | Visualizar Escalas |
| **Ator Principal** | Admin, Pároco, Coordenador, Membro e Responsável |
| **Atores Secundários / Interessados** | Comunidade Paroquial |
| **Pré-condições** | 1. Para visualização administrativa (Pároco/Coord/Admin): usuário autenticado no sistema com perfil de acesso.<br>2. Para visualização pública (Membro/Responsável): a escala deve estar no status *"publicada"* (UC 5.4) OU o usuário deve acessar via Magic Link individual com dados personalizados. |
| **Pós-condições (Sucesso)** | 1. O sistema renderiza a escala mensal com as celebrações, horários e membros alocados.<br>2. Para membros e responsáveis, o sistema destaca visualmente os dias e horários em que o próprio membro está escalado para servir.<br>3. O sistema disponibiliza botões para download da versão em PDF ou confirmação de ciência de convocação. |

---

#### Fluxo Principal (Caminho Feliz - Visualização por Membro ou Responsável via Mobile Web)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | O Membro ou Responsável clica no link recebido na mensagem do WhatsApp ou acessa o portal público da paróquia. | O sistema valida o token de identificação (se houver) e identifica o membro voluntário. |
| **2** | O sistema carrega a escala do mês corrente publicada para a pastoral (Coroinhas ou Acólitos). | O sistema renderiza o calendário mensal interativo em layout adaptado para dispositivos móveis (*Mobile-First*). |
| **3** | O sistema exibe um painel de destaque no topo ("Suas Celebrações"): | O sistema lista de forma resumida as datas, horários, locais e funções onde o voluntário foi escalado no mês. |
| **4** | O Ator navega pelo grid das semanas e celebrações para consultar a equipe completa de cada missa. | O sistema exibe os nomes dos demais voluntários escalados em cada celebração. |
| **5** | O Ator clica em "Baixar Escala Completa em PDF" (opcional). | O sistema fornece o arquivo PDF diagramado oficialmente para impressão ou salvamento no dispositivo. |

---

#### Fluxo Principal Alternativo (Visão Administrativa - Pároco, Coordenador ou Admin)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | O Pároco, Coordenador ou Admin faz login no sistema e navega até "Escalas" > "Visualizar Escalas". | O sistema lista as escalas cadastradas com filtros por pastoral, mês/ano e status (*rascunho*, *prévia*, *homologação*, *publicada*, *arquivada*). |
| **2** | O Ator clica sobre a escala desejada. | O sistema exibe a tabela/grade completa com todas as celebrações do mês. |
| **3** | O Ator aplica filtros de busca (por membro, por dia da semana ou por celebração com desfalque). | O sistema filtra a exibição em tempo real na tela. |
| **4** | O Ator visualiza estatísticas rápidas de ocupação de vagas e assiduidade da escala. | O sistema exibe os contadores de servidores escalados vs. vagas totais. |

---

#### Fluxos Alternativos e Extensões

| Identificador | Condição / Ponto de Extensão | Sequência de Ações |
| :---: | :--- | :--- |
| **2a** | **Consulta a Escalas Anteriores (Histórico)** | 1. O Ator seleciona na listagem um mês anterior já arquivado.<br>2. O sistema exibe a escala histórica correspondente com marca d'água de *"Arquivada"* em modo apenas-leitura. |
| **3a** | **Confirmação de Ciência Diretamente na Tela de Visualização** | 1. O Membro ou Responsável visualiza a missa para a qual foi escalado.<br>2. Clica no botão "Confirmar Ciência de Presença".<br>3. O sistema registra a confirmação no banco de dados e exibe selo verde de *"Ciência Confirmada"*. |
| **5a** | **Compartilhamento Rápido via WhatsApp** | 1. O Coordenador clica no botão "Compartilhar Link da Escala".<br>2. O sistema gera mensagem pré-formatada com o link público e abre o aplicativo do WhatsApp. |

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **2b** | **Tentativa de acesso a escala não publicada por usuário comum**<br>*(passo 2)* | 1. O Membro tenta acessar o link de uma escala que ainda está em fase de elaboração (*rascunho* ou *prévia*).<br>2. O sistema bloqueia a exibição e informa: *"A escala deste período ainda não foi homologada pelo Pároco. Aguarde a publicação oficial."*<br>3. O caso de uso é encerrado. |
| **5b** | **Arquivo PDF indisponível ou em processamento**<br>*(passo 5)* | 1. O arquivo PDF da escala ainda não terminou de ser renderizado em segundo plano.<br>2. O sistema exibe mensagem: *"O documento PDF está sendo gerado. Por favor, aguarde alguns instantes e tente novamente."* |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :--- : | :--- |
| **RN-05** | Regra de Negócio | Escalas com status *"rascunho"*, *"previa_gerada"* e *"em_homologacao"* só podem ser visualizadas por Administradores, Pároco e Coordenadores da respectiva pastoral. |
| **RN-06** | Regra de Negócio | Membros e responsáveis só podem visualizar escalas oficiais com status *"publicada"* ou histórico arquivado. |
| **RNF-1.3** | Requisito Não Funcional | A exibição pública da escala deve omitir telefones, documentos e dados sensíveis dos menores de idade, apresentando unicamente o nome de identificação litúrgica do membro. |
| **RNF-3.1** | Requisito Não Funcional | A interface pública de visualização da escala deve ser totalmente responsiva (*Mobile-First*), legível em telas pequenas de smartphones sem barra de rolagem horizontal desordenada. |

---

A visualização transparente e acessível da escala garante que servidores, famílias e lideranças comunitárias tenham clareza sobre suas escalas litúrgicas e compromissos com o altar.
