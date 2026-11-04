# Casos de Uso Expandido

> Atualizado em 04/11/2026 para refletir o sistema implementado. Referências: [diagrama de classes](../../diagramas/administrativo.plantuml) e [contratos](../../contracts/).

### [UC3.1] - [Abrir o Calendário do Mês]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC3.1 |
| **Nome** | Abrir o Calendário do Mês |
| **Ator Principal** | Pároco ou Administrador |
| **Atores Secundários / Interessados** | Nenhum |
| **Pré-condições** | 1. Não existe registro para o mês e ano. |
| **Pós-condições (Sucesso)** | 1. Existe o mês (EscalaMes) em EM_ELABORACAO, com escala em RASCUNHO. |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | Em Missas, navega até o mês e cria a primeira missa ou gera as missas do mês. | Cria o registro do mês automaticamente. |

---

#### Fluxos Alternativos e Extensões

_Nenhum._

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **1a** | **Mês já existe** | Usa o registro existente (a API responde 409 mes_existente a uma criação repetida). |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :--- | :--- |
| **RN-50** | Regra de Negócio | Um único calendário por mês e ano, compartilhado por todas as pastorais. |
| **RN-51** | Regra de Negócio | Só Pároco e Admin criam e alteram o calendário. O Coordenador não vê a área de Missas. |

---

Não existe submissão do calendário pelo Coordenador.
