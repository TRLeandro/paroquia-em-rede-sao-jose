# Casos de Uso Expandido

### [UC5.4] - [Homologar Escala]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC5.4 |
| **Nome** | Homologar Escala |
| **Ator Principal** | Pároco, Admin e Coordenador |
| **Atores Secundários / Interessados** | Membro e Responsável |
| **Pré-condições** | 1. O usuário deve estar autenticado no sistema com perfil de Pároco, Admin ou Coordenador.<br>2. A escala deve ter passado pelo processo de geração de prévia (UC 5.2) e estar revisada pelo Coordenador (status *"previa_gerada"* ou *"em_homologacao"*).<br>3. Todas as celebrações devem ter servidores alocados ou possuir justificativa registrada para missas com desfalque. |
| **Pós-condições (Sucesso)** | 1. O status da escala é formalmente atualizado para *"publicada"* no banco de dados.<br>2. A escala é congelada e torna-se a versão oficial para o mês.<br>3. O sistema enfileira o disparo automático de mensagens de convocação individual via WhatsApp para todos os membros escalados (ou responsáveis legais) (UC 7.1).<br>4. O sistema gera a versão oficial em PDF para impressão e afixação no mural da igreja (UC 8.1). |

---

#### Fluxo Principal (Caminho Feliz - Validação pela Coordenação e Homologação Pastoral)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | O Coordenador acessa a Escala Prévia da sua pastoral, analisa a alocação por missa e, estando de acordo, clica no botão "Validar e Submeter ao Pároco". | O sistema atualiza o status da escala para *"em_homologacao"* e exibe confirmação: *"Escala enviada para homologação do Pároco."* |
| **2** | O Pároco (ou Admin) acessa o menu de Escalas e abre a escala com pendência de homologação. | O sistema exibe a visão gerencial completa do mês, detalhando para cada celebração: dia, hora, tipo de missa, cor litúrgica, voluntários escalados e indicadores de equilíbrio de participação. |
| **3** | O Pároco revisa as alocações propostas e clica no botão "Homologar e Publicar Escala". | O sistema exibe modal de confirmação com resumo: total de missas, total de voluntários escalados e aviso de que a publicação iniciará os disparos de convocações via WhatsApp. |
| **4** | O Pároco confirma a homologação. | O sistema valida a permissão, atualiza o status da escala para *"publicada"* e registra o log de auditoria com data/hora e identificador do Pároco. |
| **5** | — | O sistema enfileira na rotina assíncrona o lote de disparos das convocações individuais com o resumo das missas de cada voluntário. |
| **6** | — | O sistema exibe mensagem de sucesso: *"Escala homologada e publicada com sucesso! As mensagens de convocação estão sendo enviadas aos voluntários."* |

---

#### Fluxos Alternativos e Extensões

| Identificador | Condição / Ponto de Extensão | Sequência de Ações |
| :---: | :--- | :--- |
| **3a** | **Ajuste Direto pelo Pároco antes de Homologar** | 1. Durante a revisão, o Pároco decide substituir ou adicionar um membro a uma celebração solene.<br>2. O Pároco aciona a ação de escalar/desescalar (UC 6.3).<br>3. O sistema atualiza a alocação imediatamente.<br>4. O Pároco procede com a homologação (continua no passo 4 do Fluxo Principal). |
| **3b** | **Devolução da Escala para Ajustes da Coordenação** | 1. O Pároco identifica inconsistências ou deseja ampla reavaliação dos servidores.<br>2. O Pároco clica em "Solicitar Ajustes" e insere observações pastorais.<br>3. O sistema altera o status da escala de volta para *"previa_gerada"* e notifica o Coordenador com o parecer.<br>4. O caso de uso é encerrado sem publicação. |
| **3c** | **Homologação Direta pelo Administrador** | 1. Em caráter emergencial ou de suporte técnico, o Admin executa a homologação pastoral em nome do Pároco.<br>2. O sistema grava no log de auditoria a autoria técnica do Admin.<br>3. Continua no passo 4 do Fluxo Principal. |

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **4a** | **Falha de persistência no momento da homologação**<br>*(passo 4)* | 1. Ocorre instabilidade no banco de dados durante a transação.<br>2. O sistema executa rollback, impede a alteração de status e cancela o enfileiramento de mensagens.<br>3. O sistema alerta: *"Erro interno ao homologar escala. A escala não foi publicada. Tente novamente."* |
| **5a** | **Falha de enfileiramento de convocações via WhatsApp**<br>*(passo 5)* | 1. A escala é salva como *"publicada"*, mas o serviço de fila de mensagens reporta erro temporário.<br>2. O sistema sinaliza no painel: *"Escala publicada, mas houve instabilidade na fila de WhatsApp. As convocações serão reenviadas automaticamente."*<br>3. O sistema agenda retentativas automáticas na fila assíncrona. |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :--- : | :--- |
| **RN-02** | Regra de Negócio | Apenas o Pároco e o Administrador possuem autoridade institucional para homologar formalmente a escala definitiva e alterar seu status para *"publicada"*. |
| **RN-16** | Regra de Negócio | A homologação pastoral em duas etapas (Coordenador $\rightarrow$ Pároco) é mandatória para assegurar tanto a viabilidade operacional quanto a aprovação litúrgica. |
| **RN-17** | Regra de Negócio | A mudança de status para *"publicada"* bloqueia de imediato o preenchimento de disponibilidades e formaliza as convocações dos membros. |
| **RNF-2.1** | Requisito Não Funcional | A comunicação de convocações deve ocorrer via integração assíncrona com a API de WhatsApp, garantindo que o tempo de resposta do salvamento da homologação não sofra latência externa. |

---

A homologação da escala sela o processo de planejamento litúrgico mensal com o consentimento do Pároco, assegurando que o Santuário tenha celebrações com assistência organizada e servidores formalmente convocados.
