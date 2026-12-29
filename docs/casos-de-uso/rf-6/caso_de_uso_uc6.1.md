# Casos de Uso Expandido

> **Fluxo da implementação local.** Autorização e alcance: [regras, seção 2](../../REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo). Demais condições de domínio permanecem, salvo transições explicitadas.

### [UC6.1] - [Enviar Disponibilidade]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC6.1 |
| **Autorização** | Link público assinado; dependências e alcance conforme catálogo |
| **Nome** | Enviar Disponibilidade |
| **Ator Principal** | Membro ou Responsável |
| **Atores Secundários / Interessados** | Nenhum |
| **Pré-condições** | 1. Escala EM_COLETA e prazo não encerrado.<br>2. O membro recebeu o link /d/:token. |
| **Pós-condições (Sucesso)** | 1. A seleção de missas do membro fica gravada. |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | Abre o link recebido no WhatsApp. | Mostra o prazo e as missas do mês da pastoral do membro, agrupadas por semana. |
| **2** | Marca as missas em que pode servir (pela lista semanal ou clicando nos dias do calendário: direto para 1 missa, ou pelo seletor de horários inline quando há 2 ou mais missas no dia) e clica em Salvar. | Grava a seleção (substitui a anterior). |

---

#### Fluxos Alternativos e Extensões

| Identificador | Condição / Ponto de Extensão | Sequência de Ações |
| :---: | :--- | :--- |
| **2a** | **Não pode servir em nenhuma** | Salva a seleção vazia. |

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **1a** | **Link inválido ou prazo encerrado** | Mostra a mensagem correspondente. |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :--- | :--- |
| **RN-11** | Regra de Negócio | O horário de cada resposta fica gravado e serve de desempate (FIFO) na alocação. |
| **RN-23** | Regra de Negócio | O acesso não exige senha: o link assinado é a credencial. |
| **RNF-1.4** | Requisito Não Funcional | O link dá acesso só ao formulário, sem rotas administrativas. |
| **RNF-3.1** | Requisito Não Funcional | Formulário mobile-first, com linhas de toque de 60px. |

---

Missas de última hora não aparecem no formulário.
