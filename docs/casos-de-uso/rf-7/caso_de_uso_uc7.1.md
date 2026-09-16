# Casos de Uso Expandido

### [UC7.1] - [Enviar Notificações]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC7.1 |
| **Nome** | Enviar Notificações |
| **Ator Principal** | Sistema (Automático), Pároco, Coordenador e Admin |
| **Atores Secundários / Interessados** | Membro e Responsável (Destinatários finais via WhatsApp) |
| **Pré-condições** | 1. O serviço de integração com a API de mensageria (WhatsApp) deve estar ativo e conectado.<br>2. Para disparos automáticos de disponibilidade: calendário litúrgico mensal aprovado e período de coleta aberto.<br>3. Para convocações: escala mensal homologada pelo Pároco (status *"publicada"*).<br>4. Para lembretes pré-celebração (24h): celebração ativa programada para o dia seguinte com escala válida.<br>5. Os membros ou responsáveis destinatários devem possuir número de telefone celular cadastrado e válido. |
| **Pós-condições (Sucesso)** | 1. As mensagens são formatadas com parâmetros personalizados (nomes, datas, horários, Magic Links seguros ou botões de confirmação de ciência).<br>2. As mensagens são enfileiradas na fila assíncrona (Celery/Redis) e despachadas para entrega via WhatsApp.<br>3. O sistema registra o log de envio de cada notificação contendo identificador, destinatário, carimbo de data/hora e tipo de mensagem. |

---

#### Fluxo Principal (Caminho Feliz - Disparos Automáticos do Sistema)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | O gatilho programado do Sistema (rotina agendada ou evento de homologação da escala) inicia o processo de envio. | O sistema recupera a lista de membros escalados ou voluntários ativos da respectiva pastoral. |
| **2** | — | O sistema verifica a integridade de cada registro (se a celebração e a escalação do membro permanecem ativas e válidas). |
| **3** | — | O sistema identifica os destinatários (membro e/ou responsável legal cadastrado, no caso de menores de idade). |
| **4** | — | O sistema monta o payload da mensagem aplicando o modelo apropriado (Coleta de Disponibilidade com Magic Link, Convocação de Escala com botão de confirmação, ou Lembrete de 24h). |
| **5** | — | O sistema enfileira os disparos na fila assíncrona de mensageria (Celery/Redis). |
| **6** | — | O serviço de mensageria processa a fila e transmite as requisições para a API do WhatsApp. |
| **7** | — | O sistema atualiza o status da notificação para *"Enviada"* no banco de dados e grava o log de auditoria. |

---

#### Fluxos Alternativos e Extensões

| Identificador | Condição / Ponto de Extensão | Sequência de Ações |
| :---: | :--- | :--- |
| **1a** | **Disparo Manual pelo Pároco / Admin (Missa de Última Hora - UC 4.6)** | 1. O Pároco ou Admin convoca membros para uma missa cadastrada esporadicamente.<br>2. O Pároco confirma o disparo manual de convocações.<br>3. Continua no passo 2 do Fluxo Principal. |
| **1b** | **Reenvio Manual de Magic Link pelo Coordenador** | 1. O Coordenador solicita o reenvio do link de disponibilidade a um membro específico via painel de membros.<br>2. O sistema revalida o token do membro e segue para o passo 5 do Fluxo Principal. |
| **3a** | **Destinatário Menor de 18 Anos** | 1. O sistema identifica que o membro é menor de idade.<br>2. O sistema direciona o envio obrigatoriamente para o telefone do responsável legal cadastrado (ou envia para ambos).<br>3. Continua no passo 4 do Fluxo Principal. |
| **4a** | **Lembrete de Encerramento de Prazo de Disponibilidade** | 1. O sistema identifica membros que ainda não responderam ao formulário faltando 24h/48h para o fim do prazo de 5 dias.<br>2. O sistema gera mensagem de aviso de pendência contendo o Magic Link ativo.<br>3. Continua no passo 5 do Fluxo Principal. |
| ***a** | **Cancelamento de Envio por Invalidação da Missa ou Escalação** | 1. O sistema detecta que a celebração foi cancelada ou que o membro foi desativado/removido da escala antes do disparo.<br>2. O sistema aborta o envio da respectiva mensagem e registra a ocorrência no log.<br>3. O caso de uso é encerrado para este item. |

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **2a** | **Número de telefone inválido ou ausente**<br>*(passo 2)* | 1. O sistema detecta que o cadastro do membro ou responsável não possui número de telefone celular com DDD válido.<br>2. O sistema cancela o envio para este membro e marca o registro como *"Falha: Telefone Inválido"*/pendência cadastral no painel da coordenação. |
| **6a** | **Instabilidade temporária ou indisponibilidade da API do WhatsApp**<br>*(passo 6)* | 1. A API do WhatsApp retorna erro de comunicação ou timeout.<br>2. O sistema mantém as mensagens na fila assíncrona e aciona política de retentativas automáticas (*exponential backoff*).<br>3. Caso persista a falha, o Administrador é alertado sobre a instabilidade no gateway de mensageria. |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :---: | :--- |
| **RN-13** | Regra de Negócio | Antes de disparar qualquer aviso de 24h ou convocação, o sistema deve validar se a celebração e a escalação do membro permanecem ativas no banco de dados. |
| **RN-14** | Regra de Negócio | Os links de coleta de disponibilidade (*Magic Links*) devem conter tokens criptográficos seguros, sem expor IDs sequenciais, permitindo acesso direto sem senha e expirando impreterivelmente após 5 dias corridos da geração. |
| **RN-15** | Regra de Negócio | Para membros menores de 18 anos, todas as notificações devem ser enviadas obrigatoriamente para o telefone do responsável legal cadastrado. |
| **RNF-1.1** | Requisito Não Funcional | Acesso de membros e responsáveis via token seguro assinado (Magic Link), sem exigir criação de conta, login ou senha convencional. |
| **RNF-2.1** | Requisito Não Funcional | A integração com a API de mensageria (WhatsApp) deve operar por filas assíncronas (Celery/Redis) com tratamento de contingência e retentativas automáticas. |

---

Todos os disparos de notificações (automáticos ou manuais) devem registrar log com data, hora, tipo de aviso, destinatário e identificador da mensagem para garantir a rastreabilidade das convocações da paróquia.

