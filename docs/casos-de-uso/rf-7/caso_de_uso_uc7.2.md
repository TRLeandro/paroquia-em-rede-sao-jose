# Casos de Uso Expandido

> **Modelo-alvo aprovado em 05/11/2026; implementado nesta branch.** Autorização e alcance: [regras, seção 2](../../REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo). Demais condições de domínio permanecem, salvo transições explicitadas.

### [UC7.2] - [Receber Notificação e Confirmar Ciência]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC7.2 |
| **Autorização-alvo** | Link público; acompanhamento: convocacoes.consultar_ciencias; dependências e alcance conforme catálogo |
| **Nome** | Receber Notificação e Confirmar Ciência |
| **Ator Principal** | Membro ou Responsável |
| **Atores Secundários / Interessados** | Nenhum |
| **Pré-condições** | 1. O membro recebeu uma notificação. |
| **Pós-condições (Sucesso)** | 1. Na última hora, a ciência fica registrada. |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | Recebe a mensagem no WhatsApp. | A convocação direta traz o link de ciência; a coleta e o aceite LGPD têm links próprios. PDF e lembrete comum não pedem ciência. |
| **2** | Na convocação de última hora, abre /c/:token e confirma. | Registra a ciência (idempotente). |

---

#### Fluxos Alternativos e Extensões

_Nenhum._

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **2a** | **Link expirado (missa já começou) ou escalação removida** | Mostra a mensagem correspondente. |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :--- | :--- |
| **RN-16** | Regra de Negócio | A ciência aparece com convocacoes.consultar_ciencias no alcance da pastoral do convocado. |
| **RNF-1.4** | Requisito Não Funcional | Os links não dão acesso administrativo. |

---

Missas comuns não pedem confirmação de ciência.
