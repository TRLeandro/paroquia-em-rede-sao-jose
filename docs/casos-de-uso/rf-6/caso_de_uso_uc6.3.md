# Casos de Uso Expandido

> **Modelo-alvo aprovado em 05/11/2026; implementado nesta branch.** Autorização e alcance: [regras, seção 2](../../REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo). Demais condições de domínio permanecem, salvo transições explicitadas.

### [UC6.3] - [Escalar Manualmente e Definir Função]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC6.3 |
| **Autorização-alvo** | escalas.adicionar / escalas.remover / escalas.definir_funcao; dependências e alcance conforme catálogo |
| **Nome** | Escalar Manualmente e Definir Função |
| **Ator Principal** | Usuário autorizado para a ação (ou raiz) |
| **Atores Secundários / Interessados** | Membro |
| **Pré-condições** | 1. Para adicionar ou remover: escala EM_MONTAGEM.<br>2. Para definir função de membro já escalado: não há restrição pelo status da escala. |
| **Pós-condições (Sucesso)** | 1. O membro fica escalado (ou removido) na missa, com a função escolhida. |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | Clica numa missa em Escalas. | Mostra escalados, disponíveis e outros membros. |
| **2** | Escala um membro (mesmo sem disponibilidade) ou remove um escalado. | Grava e atualiza a ocupação. |
| **3** | Escolhe a função do escalado (ex.: Turíbulo). | Grava a função da escalação. |

---

#### Fluxos Alternativos e Extensões

| Identificador | Condição / Ponto de Extensão | Sequência de Ações |
| :---: | :--- | :--- |
| **2a** | **Passar das vagas** | Permitido (escalar à força). |

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **2b** | **Membro inativo, não aprovado ou sem termo LGPD** | Recusa. |
| **3a** | **Função de outra pastoral** | Recusa com 400. |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :--- | :--- |
| **RN-25** | Regra de Negócio | Adicionar, remover e definir função são permissões distintas, verificadas na pastoral do membro. |
| **RN-26** | Regra de Negócio | Escalações manuais contam no rodízio dos meses seguintes. |
| **RNF-4.2** | Requisito Não Funcional | Repetir a escalação não duplica o membro na missa. |

---

As funções são cadastradas com funcoes.cadastrar no alcance da pastoral (UC 9.1).
