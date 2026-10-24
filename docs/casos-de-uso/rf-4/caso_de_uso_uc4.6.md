# Casos de Uso Expandido

### [UC4.6] - [Convocar para Missa de Última Hora]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC4.6 |
| **Nome** | Convocar para Missa de Última Hora |
| **Ator Principal** | Pároco ou Administrador |
| **Atores Secundários / Interessados** | Coordenador, Membro e Responsável |
| **Pré-condições** | 1. O usuário deve estar autenticado no sistema com perfil de Pároco ou Administrador.<br>2. A missa alvo deve ter sido cadastrada manualmente (UC 4.2), e não gerada automaticamente pelo sistema (UC 4.1).<br>3. O serviço de integração com a API de mensageria (WhatsApp) deve estar ativo. |
| **Pós-condições (Sucesso)** | 1. A convocação é disparada via WhatsApp aos membros ativos e disponíveis da pastoral da missa.<br>2. O primeiro membro a confirmar preenche a vaga em aberto.<br>3. O log da convocação é registrado no histórico de comunicações. |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | O Pároco acessa uma missa cadastrada manualmente com vaga em aberto e clica em "Convocar Última Hora". | O sistema identifica os membros ativos da pastoral que não estão alocados em outra missa no mesmo horário. |
| **2** | O Pároco confirma o envio da convocação. | O sistema valida se há ao menos um membro elegível para receber a convocação. |
| **3** | — | O sistema enfileira o disparo assíncrono da mensagem via WhatsApp, contendo um Magic Link de confirmação rápida, para os membros elegíveis. |
| **4** | — | O sistema registra a convocação no histórico e exibe: *"Convocação de última hora enviada com sucesso!"* |

---

#### Fluxos Alternativos e Extensões

| Identificador | Condição / Ponto de Extensão | Sequência de Ações |
| :---: | :--- | :--- |
| **3a** | **Confirmação de Presença por Ordem de Chegada** | 1. O primeiro membro a confirmar presença pelo Magic Link preenche automaticamente a vaga em aberto.<br>2. O sistema notifica os demais membros convocados de que a vaga já foi preenchida, encerrando a convocação. |
| ***a** | **Cancelamento da Convocação Antes do Envio** | 1. O Pároco clica em "Cancelar" antes de confirmar o envio.<br>2. O sistema descarta a convocação sem notificar nenhum membro.<br>3. O caso de uso é encerrado. |

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **1a** | **Missa não foi cadastrada manualmente**<br>*(passo 1)* | 1. O sistema identifica que a missa selecionada foi gerada automaticamente (UC 4.1).<br>2. O sistema bloqueia a ação e exibe: *"A convocação de última hora está disponível apenas para missas cadastradas manualmente."*<br>3. O caso de uso é encerrado sem envio de convocação. |
| **2a** | **Nenhum membro disponível encontrado**<br>*(passo 2)* | 1. O sistema identifica que não há membros ativos e disponíveis na pastoral.<br>2. O sistema informa o Pároco da indisponibilidade.<br>3. O caso de uso é encerrado sem envio de convocação. |
| **3b** | **Falha no disparo da API de mensageria**<br>*(passo 3)* | 1. O sistema detecta falha na entrega à API do WhatsApp.<br>2. A mensagem é mantida na fila assíncrona com mecanismo de retentativas automáticas.<br>3. O sistema sinaliza o status da convocação como *"Pendente de entrega"* no painel. |
| **4a** | **Nenhum membro confirma até o horário da missa**<br>*(passo 4)* | 1. O sistema identifica que o horário da missa foi atingido sem confirmação.<br>2. O sistema mantém a vaga como "Não preenchida" e notifica o Pároco. |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :---: | :--- |
| **RN-34** | Regra de Negócio | A convocação de última hora está disponível apenas para o Pároco e o Administrador e apenas para missas cadastradas manualmente (UC 4.2). |
| **RN-35** | Regra de Negócio | A confirmação de presença segue o critério de ordem de chegada: o primeiro membro a confirmar preenche a vaga. |
| **RNF-2.1** | Requisito Não Funcional | O disparo da convocação deve ser executado através de fila assíncrona (Celery/Redis), sem bloquear a experiência do usuário na interface web. |

---

A convocação de última hora funciona como mecanismo de contingência exclusivo do Pároco e do Administrador para missas cadastradas fora do padrão automático, garantindo o preenchimento das vagas diante de desistências ou imprevistos.
