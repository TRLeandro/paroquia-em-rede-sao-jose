# Casos de Uso Expandido

### [UC7.2] - [Receber Notificações]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC7.2 |
| **Nome** | Receber Notificações |
| **Ator Principal** | Membro e Responsável |
| **Atores Secundários / Interessados** | Sistema Paróquia em Rede, Coordenador e Pároco |
| **Pré-condições** | 1. O Membro ou Responsável deve possuir o aplicativo WhatsApp instalado e ativo no número de telefone cadastrado.<br>2. O Sistema Paróquia em Rede deve ter gerado e enviado a notificação correspondente (UC 7.1). |
| **Pós-condições (Sucesso)** | 1. A notificação é entregue no chat privado do WhatsApp do Membro ou Responsável.<br>2. O usuário visualiza o comunicado e pode interagir (acessar o formulário de disponibilidade ou confirmar ciência da convocação).<br>3. O webhook da API do WhatsApp registra a entrega/leitura e atualiza os status correspondentes no painel administrativo da paróquia. |

---

#### Fluxo Principal (Caminho Feliz - Recebimento de Convocação e Confirmação de Ciência)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | O Membro ou Responsável recebe no privado do WhatsApp a notificação de convocação para uma missa da escala homologada. | A mensagem exibe: Nome do membro, Celebração, Data, Horário, Local/Comunidade, Função e botão/link de "Confirmar Ciência". |
| **2** | O Membro ou Responsável lê as informações da celebração no aplicativo WhatsApp. | — |
| **3** | O Membro ou Responsável clica no botão ou link "Confirmar Ciência". | O sistema recebe o clique via webhook da API de mensageria ou endpoint dedicado. |
| **4** | — | O sistema atualiza o status da convocação no banco de dados para *"Ciência Confirmada"*, registrando o carimbo de data e hora. |
| **5** | — | O sistema responde imediatamente no WhatsApp com uma mensagem de confirmação: *"Ciência confirmada com sucesso! Contamos com a sua dedicação litúrgica."* |
| **6** | — | O painel do Coordenador e do Pároco passa a exibir o indicador de ciência confirmada ao lado do nome do membro na escala. |

---

#### Fluxos Alternativos e Extensões

| Identificador | Condição / Ponto de Extensão | Sequência de Ações |
| :---: | :--- | :--- |
| **1a** | **Recebimento de Magic Link para Coleta de Disponibilidade (UC 6.1)** | 1. O usuário recebe a mensagem informando o período de envio de disponibilidades com o Magic Link seguro.<br>2. O usuário clica no link.<br>3. O navegador web do smartphone abre diretamente o grid do calendário sem requerer login ou senha.<br>4. O usuário preenche os dias de disponibilidade e submete o formulário.<br>5. O caso de uso é encerrado. |
| **1b** | **Recebimento de Lembrete Pré-Celebração (24 Horas)** | 1. O usuário recebe o lembrete 24h antes da missa para a qual está escalado (com orientações de horário de chegada e paramentos).<br>2. O usuário visualiza o aviso informativo.<br>3. Nenhuma confirmação adicional é exigida. |
| **3a** | **Confirmação Realizada pelo Responsável Legal (Membro Menor de Idade)** | 1. O Responsável Legal recebe a notificação no seu WhatsApp representando o coroinha.<br>2. O Responsável clica em "Confirmar Ciência" pelo menor.<br>3. O sistema registra a confirmação associada ao responsável legal cadastrado. |

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **1c** | **Link de Disponibilidade Expirado (Passo 1a)**<br>*(Acesso após 5 dias)* | 1. O usuário tenta acessar o Magic Link após o prazo de 5 dias corridos da sua geração.<br>2. O sistema valida que o token expirou (RNF 1.2).<br>3. O sistema exibe mensagem: *"O período de coleta de disponibilidades para esta escala já encerrou. Procure o coordenador da sua pastoral."*<br>4. O envio de disponibilidade é bloqueado. |
| **1d** | **Falha temporária de conectividade do usuário**<br>*(passo 1)* | 1. O aparelho celular do usuário está desconectado da internet ou desligado.<br>2. A mensagem permanece retida nos servidores do WhatsApp até que o dispositivo estabeleça conexão e receba a notificação. |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :---: | :--- |
| **RN-16** | Regra de Negócio | A confirmação de ciência recebida via WhatsApp atualiza em tempo real os status da escala litúrgica no painel administrativo, permitindo à coordenação agir preventivamente em casos de falta de confirmação. |
| **RN-17** | Regra de Negócio | A declaração de disponibilidade recebida por notificação não equivale a uma convocação confirmada; a convocação oficial só ocorre após a homologação da escala pelo Pároco. |
| **RNF-1.4** | Requisito Não Funcional | O acesso por links recebidos em notificações não concede privilégios administrativos; o acesso é estritamente restrito à tela pública de disponibilidade ou registro de ciência. |
| **RNF-3.1** | Requisito Não Funcional | As interfaces acessadas via notificações (formulário de calendário de missas e tela de ciência) devem ser Mobile-First, leves e de carregamento rápido (até 3 segundos em redes 3G/4G). |

---

O canal de recebimento prioritário é o WhatsApp privado do membro ou do seu responsável legal, sem necessidade de aplicativos adicionais ou criação de senhas de acesso.

