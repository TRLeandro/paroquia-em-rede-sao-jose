# Casos de Uso Expandido

> **Modelo-alvo aprovado em 05/11/2026; implementado nesta branch.** Autorização e alcance: [regras, seção 2](../../REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo). Demais condições de domínio permanecem, salvo transições explicitadas.

### [UC5.1] - [Abrir a Coleta de Disponibilidade]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC5.1 |
| **Autorização-alvo** | coleta.abrir; dependências e alcance conforme catálogo |
| **Nome** | Abrir a Coleta de Disponibilidade |
| **Ator Principal** | Usuário autorizado para a ação (ou raiz) |
| **Atores Secundários / Interessados** | Membros |
| **Pré-condições** | 1. Calendário HOMOLOGADO e escala em RASCUNHO. |
| **Pós-condições (Sucesso)** | 1. A escala passa para EM_COLETA com o prazo (fim_coleta).<br>2. Cada membro apto recebe o link de disponibilidade. |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | Em Escalas, clica em Abrir coleta. | Pede o prazo (seletor de data e horário em duas listas). |
| **2** | Informa o prazo e confirma. | Grava o prazo e envia os links. |

---

#### Fluxos Alternativos e Extensões

_Nenhum._

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **2a** | **Prazo no passado** | Recusa e pede um prazo futuro. |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :--- | :--- |
| **RN-08** | Regra de Negócio | A coleta só abre com calendário homologado. |
| **RN-62** | Regra de Negócio | O prazo é livre, definido ao abrir a coleta (não há janela fixa de 5 dias). |
| **RN-09** | Regra de Negócio | A escala é única por mês, com todas as pastorais; ações de montagem respeitam seus alcances por pastoral. |

---

No fim do prazo, a rotina encerrar_coletas passa a escala para EM_MONTAGEM.
