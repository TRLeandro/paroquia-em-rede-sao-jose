# Casos de Uso Expandido

> **Modelo-alvo aprovado em 05/11/2026; implementado nesta branch.** Autorização e alcance: [regras, seção 2](../../REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo). Demais condições de domínio permanecem, salvo transições explicitadas.

### [UC8.1] - [Visualizar o Painel Geral]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC8.1 |
| **Autorização-alvo** | painel.consultar; dependências e alcance conforme catálogo |
| **Nome** | Visualizar o Painel Geral |
| **Ator Principal** | Usuário autorizado para a ação (ou raiz) |
| **Atores Secundários / Interessados** | Nenhum |
| **Pré-condições** | 1. O ator está autenticado. |
| **Pós-condições (Sucesso)** | 1. O ator vê a situação do mês. |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | Abre o Painel geral. | Mostra o ciclo da escala (5 etapas), próximas celebrações, membros por pastoral, respostas de disponibilidade, missas com vagas abertas e notificações. |

---

#### Fluxos Alternativos e Extensões

| Identificador | Condição / Ponto de Extensão | Sequência de Ações |
| :---: | :--- | :--- |
| **1a** | **Alcance restrito** | Vê somente agregações das pastorais concedidas em painel.consultar. |

---

#### Fluxos de Exceção

_Nenhum._

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :--- | :--- |
| **RN-65** | Regra de Negócio | Relatórios de assiduidade não fazem parte do sistema. |

---

Notificações e pendências ficam no sino da barra lateral.
