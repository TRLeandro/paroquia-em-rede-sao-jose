# Casos de Uso Expandido

> Atualizado em 05/11/2026 para refletir o sistema implementado. Referências: [diagrama de classes](../../diagramas/administrativo.plantuml) e [contratos](../../contracts/).

### [UC6.3] - [Escalar Manualmente e Definir Função]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC6.3 |
| **Nome** | Escalar Manualmente e Definir Função |
| **Ator Principal** | Pároco, Administrador ou Coordenador |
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
| **RN-25** | Regra de Negócio | Coordenador só escala membros da própria pastoral. |
| **RN-26** | Regra de Negócio | Escalações manuais contam no rodízio dos meses seguintes. |
| **RNF-4.2** | Requisito Não Funcional | Repetir a escalação não duplica o membro na missa. |

---

As funções são cadastradas pelo Administrador por pastoral (UC 9.1).
