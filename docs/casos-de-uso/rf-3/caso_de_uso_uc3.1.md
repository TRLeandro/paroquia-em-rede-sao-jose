# Casos de Uso Expandido

> **Modelo-alvo aprovado em 05/11/2026; implementado nesta branch.** Autorização e alcance: [regras, seção 2](../../REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo). Demais condições de domínio permanecem, salvo transições explicitadas.

### [UC3.1] - [Abrir o Calendário do Mês]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC3.1 |
| **Autorização-alvo** | calendario.consultar / calendario.criar; dependências e alcance conforme catálogo |
| **Nome** | Abrir o Calendário do Mês |
| **Ator Principal** | Usuário autorizado para a ação (ou raiz) |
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
| **RN-51** | Regra de Negócio | Criar mês exige calendario.criar; as demais ações de calendário/missas têm permissões próprias globais. |

---

A homologação depende da permissão própria, sem nome de grupo obrigatório.
