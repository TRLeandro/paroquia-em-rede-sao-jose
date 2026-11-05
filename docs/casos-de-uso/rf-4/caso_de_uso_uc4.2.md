# Casos de Uso Expandido

> Atualizado em 04/11/2026 para refletir o sistema implementado. Referências: [diagrama de classes](../../diagramas/administrativo.plantuml) e [contratos](../../contracts/).

### [UC4.2] - [Cadastrar Missa Avulsa]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC4.2 |
| **Nome** | Cadastrar Missa Avulsa |
| **Ator Principal** | Pároco ou Administrador |
| **Atores Secundários / Interessados** | Nenhum |
| **Pré-condições** | 1. Calendário do mês em EM_ELABORACAO. |
| **Pós-condições (Sucesso)** | 1. A missa é criada com dia, horário, título, cor, categoria e vagas por pastoral. |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | Clica num dia da grade ou em Nova missa > Missa avulsa. | Abre o pop-up com o dia preenchido e a celebração padrão do dia já escolhida. |
| **2** | Escolhe a celebração do dia ou Personalizada, o horário (hora e minutos), a categoria e as vagas. | Com celebração escolhida, título e cor ficam travados com os valores dela; Personalizada libera os dois. |
| **3** | Clica em Salvar. | Grava a missa e atualiza a grade. |

---

#### Fluxos Alternativos e Extensões

| Identificador | Condição / Ponto de Extensão | Sequência de Ações |
| :---: | :--- | :--- |
| **2a** | **Dia sem calendário litúrgico importado** | Não mostra a lista de celebrações; título e cor são livres. |

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **3a** | **Dados inválidos** | Mostra os erros depois de salvar (título obrigatório, vagas inteiras a partir de zero). |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :--- | :--- |
| **RN-27** | Regra de Negócio | Só Pároco e Admin cadastram missas. |
| **RN-56** | Regra de Negócio | Categoria: Missa Semanal (COMUM), Missa Dominical ou Vigília Dominical aos sábados (DOMINICAL), Solenidade (SOLENE). |
| **RN-57** | Regra de Negócio | Vagas 0 significam que a pastoral não participa da missa. |

---

Depois de homologado o calendário, missas novas só entram como missa de última hora (UC 4.6).
