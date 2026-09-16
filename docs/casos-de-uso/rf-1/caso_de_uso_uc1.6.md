# Casos de Uso Expandido

### [UC1.6] - [Enviar Aviso a Membro]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC1.6 |
| **Nome** | Enviar Aviso a Membro |
| **Ator Principal** | Admin e Coordenador |
| **Atores Secundários / Interessados** | Membro e Responsável |
| **Pré-condições** | 1. O usuário deve estar autenticado no sistema com perfil de Admin ou Coordenador.<br>2. O membro destinatário deve estar cadastrado e com número de telefone registrado.<br>3. O serviço de integração com a API de mensageria (WhatsApp) deve estar ativo. |
| **Pós-condições (Sucesso)** | 1. A mensagem de aviso é enfileirada e disparada para o WhatsApp do membro (ou do responsável legal, se menor).<br>2. O log do aviso enviado é registrado no histórico de comunicações com data/hora, remetente e status. |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | O Admin ou Coordenador localiza o membro na lista de membros (ou na tela de visualização individual) e clica em "Enviar Aviso". | O sistema abre o modal de envio de aviso individual, exibindo o nome do membro, o telefone de destino e o destinatário (membro ou responsável legal). |
| **2** | O Admin ou Coordenador escolhe um modelo de mensagem pré-definido ou digita um texto personalizado e clica em "Enviar". | O sistema valida se a mensagem possui conteúdo e se o número destinatário está preenchido. |
| **3** | — | O sistema enfileira o envio assíncrono da mensagem na fila do WhatsApp (Celery/Redis). |
| **4** | — | O sistema registra o disparo no histórico de avisos do membro. |
| **5** | — | O sistema exibe mensagem de sucesso: *"Aviso enfileirado para envio com sucesso!"* e fecha o modal. |

---

#### Fluxos Alternativos e Extensões

| Identificador | Condição / Ponto de Extensão | Sequência de Ações |
| :---: | :--- | :--- |
| **1a** | **Destinatário Menor de Idade (Envio para Responsável)** | 1. O sistema detecta que o membro possui idade inferior a 18 anos.<br>2. O sistema direciona o envio prioritariamente para o número do responsável legal ou disponibiliza opção para enviar para ambos.<br>3. Continua no passo 2 do Fluxo Principal. |
| **2a** | **Uso de Modelo de Aviso (Template)** | 1. O Ator seleciona um template (ex: *"Lembrete de Ensaio"*, *"Aviso Geral da Pastoral"*, *"Regularização Cadastral"*).<br>2. O sistema preenche automaticamente os dados variáveis (nome, data, pastoral).<br>3. Continua no passo 2 do Fluxo Principal. |
| ***a** | **Cancelamento da Operação**<br>*(Pode ocorrer a qualquer momento)* | 1. O Admin ou Coordenador clica em "Cancelar".<br>2. O sistema descarta o texto digitado e fecha o modal sem enviar a mensagem.<br>3. O caso de uso é encerrado. |

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **2b** | **Mensagem em branco**<br>*(passo 2)* | 1. O sistema detecta que o campo de texto está vazio.<br>2. O sistema exibe mensagem: *"Por favor, informe o conteúdo do aviso antes de enviar."*<br>3. O modal permanece aberto para digitação. |
| **2c** | **Número de telefone inválido ou ausente**<br>*(passo 2)* | 1. O sistema verifica que o membro (ou responsável) não possui telefone com DDD válido registrado.<br>2. O sistema exibe mensagem de erro e bloqueia o botão de envio, sugerindo a atualização do cadastro do usuário. |
| **3a** | **Indisponibilidade temporária da API de mensageria**<br>*(passo 3)* | 1. O sistema detecta falha na entrega à API do WhatsApp.<br>2. A mensagem é mantida na fila assíncrona com mecanismo de retentativas automáticas.<br>3. O sistema sinaliza o status como *"Pendente de entrega"* no painel. |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :---: | :--- |
| **RN-11** | Regra de Negócio | Em conformidade com a proteção de dados e tutela de menores, para membros menores de 18 anos os comunicados devem ser enviados obrigatoriamente ao responsável legal ou a ambos (membro e responsável). |
| **RN-12** | Regra de Negócio | Todos os disparos manuais de avisos devem registrar log de auditoria com identificador do emissor, data/hora, destinatário e cópia do texto enviado. |
| **RNF-2.1** | Requisito Não Funcional | A integração com a API de mensageria (WhatsApp) deve ser executada através de filas assíncronas para não bloquear a experiência do usuário na interface web. |

---

Apenas coordenadores da respectiva pastoral e administradores gerais do sistema possuem autorização para enviar avisos individuais diretamente aos membros ou seus responsáveis.

