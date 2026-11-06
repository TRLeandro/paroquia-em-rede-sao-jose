# Casos de Uso Expandido

> Atualizado em 04/11/2026 para refletir o sistema implementado. Referências: [diagrama de classes](../../diagramas/administrativo.plantuml) e [contratos](../../contracts/).

### [UC8.2] - [Acompanhar Notificações]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC8.2 |
| **Nome** | Acompanhar Notificações |
| **Ator Principal** | Pároco, Administrador ou Coordenador |
| **Atores Secundários / Interessados** | Nenhum |
| **Pré-condições** | 1. O ator está autenticado. |
| **Pós-condições (Sucesso)** | 1. O ator vê e abre as pendências que pedem ação. |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | Clica no sino da barra lateral. | Lista as pendências do perfil (ex.: cadastros a homologar, escala aguardando o pároco, WhatsApp desconectado). |
| **2** | Clica numa pendência. | Abre a tela que resolve a pendência. |

---

#### Fluxos Alternativos e Extensões

_Nenhum._

---

#### Fluxos de Exceção

_Nenhum._

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :--- | :--- |
| **RN-66** | Regra de Negócio | Avisos pendentes ficam num lugar só (o sino), não em faixas espalhadas pelas telas. |

---

Avisos de sucesso e erro das ações aparecem como pop-up flutuante.
