# Casos de Uso Expandido

> **Modelo-alvo aprovado em 05/11/2026; implementado nesta branch.** Autorização e alcance: [regras, seção 2](../../REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo). Demais condições de domínio permanecem, salvo transições explicitadas.

### [UC8.2] - [Acompanhar Notificações]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC8.2 |
| **Autorização-alvo** | Permissão de cada pendência apresentada; dependências e alcance conforme catálogo |
| **Nome** | Acompanhar Notificações |
| **Ator Principal** | Usuário autorizado para a ação (ou raiz) |
| **Atores Secundários / Interessados** | Nenhum |
| **Pré-condições** | 1. O ator está autenticado. |
| **Pós-condições (Sucesso)** | 1. O ator vê e abre as pendências que pedem ação. |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | Clica no sino da barra lateral. | Lista as pendências das ações autorizadas (ex.: cadastros a homologar, escala aguardando aprovação, WhatsApp desconectado). |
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
