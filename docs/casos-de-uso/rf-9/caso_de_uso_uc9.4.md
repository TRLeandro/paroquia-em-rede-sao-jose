# Casos de Uso Expandido

> Atualizado em 04/11/2026 para refletir o sistema implementado. Referências: [diagrama de classes](../../diagramas/administrativo.plantuml) e [contratos](../../contracts/).

### [UC9.4] - [Acompanhar e Reconectar o WhatsApp]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC9.4 |
| **Nome** | Acompanhar e Reconectar o WhatsApp |
| **Ator Principal** | Administrador |
| **Atores Secundários / Interessados** | Pároco |
| **Pré-condições** | 1. Instância da Evolution API configurada. |
| **Pós-condições (Sucesso)** | 1. O WhatsApp do sistema volta a enviar mensagens. |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | (sistema) | A cada 5 minutos confere a conexão e, se cair, avisa os Administradores por e-mail e mostra a pendência no sino. |
| **2** | Clica em Reconectar. | Mostra o QR Code para parear o celular do sistema. |
| **3** | Escaneia o QR Code no celular. | Confirma a conexão. |

---

#### Fluxos Alternativos e Extensões

| Identificador | Condição / Ponto de Extensão | Sequência de Ações |
| :---: | :--- | :--- |
| **1a** | **Pároco** | Vê a situação da conexão, mas não reconecta. |

---

#### Fluxos de Exceção

_Nenhum._

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :--- | :--- |
| **RN-72** | Regra de Negócio | O número do sistema é um chip dedicado; só o Administrador reconecta. |

---

Sem conexão, os envios falham até a reconexão.
