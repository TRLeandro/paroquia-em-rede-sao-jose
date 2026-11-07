# Casos de Uso Expandido

> **Modelo-alvo aprovado em 05/11/2026; implementado nesta branch.** Autorização e alcance: [regras, seção 2](../../REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo). Demais condições de domínio permanecem, salvo transições explicitadas.

### [UC9.4] - [Acompanhar e Reconectar o WhatsApp]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC9.4 |
| **Autorização-alvo** | whatsapp.consultar / whatsapp.reconectar; dependências e alcance conforme catálogo |
| **Nome** | Acompanhar e Reconectar o WhatsApp |
| **Ator Principal** | Usuário autorizado para a ação (ou raiz) |
| **Atores Secundários / Interessados** | Usuários com a permissão de aprovação/publicação |
| **Pré-condições** | 1. Instância da Evolution API configurada. |
| **Pós-condições (Sucesso)** | 1. O WhatsApp do sistema volta a enviar mensagens. |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | (sistema) | A cada 5 minutos confere a conexão e, se cair, avisa por e-mail contas ativas com whatsapp.reconectar e mostra a pendência no sino. |
| **2** | Clica em Reconectar. | Mostra o QR Code para parear o celular do sistema. |
| **3** | Escaneia o QR Code no celular. | Confirma a conexão. |

---

#### Fluxos Alternativos e Extensões

| Identificador | Condição / Ponto de Extensão | Sequência de Ações |
| :---: | :--- | :--- |
| **1a** | **Somente consulta** | Com whatsapp.consultar, vê estado; sem whatsapp.reconectar, não recebe QR Code nem reconecta. |

---

#### Fluxos de Exceção

_Nenhum._

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :--- | :--- |
| **RN-72** | Regra de Negócio | O número do sistema é um chip dedicado; reconectar exige whatsapp.reconectar, sem pastoral. |

---

Sem conexão, os envios falham até a reconexão.

Destinatários do alerta: contas ativas com whatsapp.reconectar, incluindo raiz ativa por seu acesso total. Ter apenas whatsapp.consultar não dá recebimento do e-mail. Revalidar condição no envio, sem depender do nome de modelo.
