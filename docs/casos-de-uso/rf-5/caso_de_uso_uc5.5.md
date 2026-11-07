# Casos de Uso Expandido

> **Modelo-alvo aprovado em 05/11/2026; implementado nesta branch.** Autorização e alcance: [regras, seção 2](../../REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo). Demais condições de domínio permanecem, salvo transições explicitadas.

### [UC5.5] - [Visualizar a Escala e Baixar o PDF]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC5.5 |
| **Autorização-alvo** | escalas.consultar / escalas.exportar_pdf; dependências e alcance conforme catálogo |
| **Nome** | Visualizar a Escala e Baixar o PDF |
| **Ator Principal** | Usuário autorizado para a ação (ou raiz) |
| **Atores Secundários / Interessados** | Nenhum |
| **Pré-condições** | 1. O ator está autenticado. |
| **Pós-condições (Sucesso)** | 1. O ator vê a escala do mês e pode baixar o PDF. |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | Abre Escalas. | Mostra a grade do mês com a ocupação de cada missa e o status da escala. |
| **2** | Escolhe uma pastoral autorizada para consultar/exportar, pelo seletor. | Filtra a escala. |
| **3** | Clica em Baixar PDF. | Gera o PDF no formato da escala impressa: dia, dia da semana, horário, grupo (nomes) e nome da missa, com o fundo na cor litúrgica. |

---

#### Fluxos Alternativos e Extensões

| Identificador | Condição / Ponto de Extensão | Sequência de Ações |
| :---: | :--- | :--- |
| **2a** | **Alcance restrito** | Consulta e PDF respeitam suas concessões por pastoral. |

---

#### Fluxos de Exceção

_Nenhum._

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :--- | :--- |
| **RN-05** | Regra de Negócio | Consulta exige escalas.consultar; PDF exige escalas.exportar_pdf, cada qual com alcance válido. |
| **RNF-1.3** | Requisito Não Funcional | O PDF mostra só nomes, sem telefones ou dados sensíveis. |

---

Membros recebem só o próprio PDF pelo WhatsApp.
