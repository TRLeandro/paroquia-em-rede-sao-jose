# Casos de Uso Expandido

> Atualizado em 04/11/2026 para refletir o sistema implementado. Referências: [diagrama de classes](../../diagramas/administrativo.plantuml) e [contratos](../../contracts/).

### [UC9.2] - [Editar Mensagens do WhatsApp]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC9.2 |
| **Nome** | Editar Mensagens do WhatsApp |
| **Ator Principal** | Administrador |
| **Atores Secundários / Interessados** | Nenhum |
| **Pré-condições** | 1. O ator é Administrador. |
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
