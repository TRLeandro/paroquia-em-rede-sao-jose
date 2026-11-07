# Casos de Uso Expandido

> **Modelo-alvo aprovado em 05/11/2026; implementado nesta branch.** Autorização e alcance: [regras, seção 2](../../REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo). Demais condições de domínio permanecem, salvo transições explicitadas.

### [UC4.6] - [Convocar para Missa de Última Hora]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC4.6 |
| **Autorização-alvo** | convocacoes.criar; dependências e alcance conforme catálogo |
| **Nome** | Convocar para Missa de Última Hora |
| **Ator Principal** | Usuário autorizado para a ação (ou raiz) |
| **Atores Secundários / Interessados** | Membros convocados |
| **Pré-condições** | 1. Calendário do mês HOMOLOGADO. |
| **Pós-condições (Sucesso)** | 1. A missa é criada fora do calendário e os escolhidos ficam escalados (convocação direta).<br>2. Cada convocado recebe pelo WhatsApp o link de ciência. |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | Em Nova missa, escolhe Missa de última hora. | Abre o pop-up maior com os dados da missa, vagas separadas por pastoral e a lista de membros. |
| **2** | Preenche a missa, filtra (Todos, Coroinhas, Acólitos), busca e seleciona os membros. | Mostra os selecionados por pastoral. |
| **3** | Clica em Criar missa. | Cria a missa e as escalações na mesma transação e envia o link de ciência. |
| **4** | Abre a missa depois. | Mostra quem já confirmou ciência e quando. |

---

#### Fluxos Alternativos e Extensões

| Identificador | Condição / Ponto de Extensão | Sequência de Ações |
| :---: | :--- | :--- |
| **4a** | **Convocado não pode servir** | Simplesmente não confirma (não há botão de recusa). |

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **3a** | **Calendário não homologado** | Recusa: homologue o calendário antes de convocar. |
| **3b** | **Membro de pastoral sem vaga ou sem termo aceito** | Recusa a convocação. |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :--- | :--- |
| **RN-34** | Regra de Negócio | Exige convocacoes.criar global, sem dispensar as validações de aptidão. |
| **RN-60** | Regra de Negócio | A ciência é registrada como disponibilidade da missa; existe só na última hora. |
| **RN-61** | Regra de Negócio | O link de ciência expira no início da missa. |
| **RNF-2.1** | Requisito Não Funcional | O envio é assíncrono, sem travar a tela. |

---

Missas de última hora não entram no formulário de coleta.
