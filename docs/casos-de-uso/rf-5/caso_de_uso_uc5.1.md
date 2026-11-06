# Casos de Uso Expandido

> Atualizado em 04/11/2026 para refletir o sistema implementado. Referências: [diagrama de classes](../../diagramas/administrativo.plantuml) e [contratos](../../contracts/).

### [UC5.1] - [Abrir a Coleta de Disponibilidade]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC5.1 |
| **Nome** | Abrir a Coleta de Disponibilidade |
| **Ator Principal** | Pároco ou Administrador |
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
| **RN-09** | Regra de Negócio | A escala é única por mês, com todas as pastorais; cada Coordenador monta a parte da própria pastoral. |

---

No fim do prazo, a rotina encerrar_coletas passa a escala para EM_MONTAGEM.
