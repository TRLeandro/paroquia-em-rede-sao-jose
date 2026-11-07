# Casos de Uso Expandido

> **Modelo-alvo aprovado em 05/11/2026; implementado nesta branch.** Autorização e alcance: [regras, seção 2](../../REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo). Demais condições de domínio permanecem, salvo transições explicitadas.

### [UC9.2] - [Editar Mensagens do WhatsApp]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC9.2 |
| **Autorização-alvo** | mensagens.consultar / mensagens.editar / mensagens.restaurar; dependências e alcance conforme catálogo |
| **Nome** | Editar Mensagens do WhatsApp |
| **Ator Principal** | Usuário autorizado para a ação (ou raiz) |
| **Atores Secundários / Interessados** | Nenhum |
| **Pré-condições** | 1. O ator possui mensagens.editar ou mensagens.restaurar e a consulta necessária. |
| **Pós-condições (Sucesso)** | 1. O texto escolhido passa a ser usado nos próximos envios. |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | Em Configurações, escolhe a mensagem. | Mostra o texto, as variáveis disponíveis e uma prévia. |
| **2** | Edita (inserindo variáveis como {nome}) e salva. | Valida e grava. |

---

#### Fluxos Alternativos e Extensões

| Identificador | Condição / Ponto de Extensão | Sequência de Ações |
| :---: | :--- | :--- |
| **2a** | **Restaurar padrão** | Volta ao texto padrão do sistema. |

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **2b** | **Variável desconhecida, texto vazio ou longo, ou sem {link} quando obrigatório** | Recusa com a mensagem do erro. |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :--- | :--- |
| **RN-68** | Regra de Negócio | Sem texto salvo, vale o padrão do sistema. |

---

A prévia usa dados fictícios.
