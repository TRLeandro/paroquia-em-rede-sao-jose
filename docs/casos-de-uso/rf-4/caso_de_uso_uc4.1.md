# Casos de Uso Expandido

> **Modelo-alvo aprovado em 05/11/2026; implementado nesta branch.** Autorização e alcance: [regras, seção 2](../../REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo). Demais condições de domínio permanecem, salvo transições explicitadas.

### [UC4.1] - [Gerar as Missas do Mês]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC4.1 |
| **Autorização-alvo** | missas.gerar / horarios.consultar; dependências e alcance conforme catálogo |
| **Nome** | Gerar as Missas do Mês |
| **Ator Principal** | Usuário autorizado para a ação (ou raiz) |
| **Atores Secundários / Interessados** | Sistema |
| **Pré-condições** | 1. Calendário do mês em EM_ELABORACAO.<br>2. Existem horários semanais cadastrados. |
| **Pós-condições (Sucesso)** | 1. É criada uma missa para cada ocorrência dos horários semanais no mês.<br>2. Cada missa recebe as vagas por pastoral do horário e, se houver calendário litúrgico importado, o nome e a cor da celebração padrão do dia. |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | Em Nova missa, escolhe Gerar missas do mês. | Abre o pop-up com os horários semanais (dia, horário, título e vagas por pastoral). |
| **2** | Ajusta os horários, se precisar (novo, editar, remover). | Grava os horários. |
| **3** | Clica em Gerar missas do mês e confirma. | Cria as missas e informa quantas foram criadas e quais horários já existentes foram mantidos. |

---

#### Fluxos Alternativos e Extensões

| Identificador | Condição / Ponto de Extensão | Sequência de Ações |
| :---: | :--- | :--- |
| **3a** | **Dia com celebração litúrgica** | Nome e cor vêm da celebração padrão; em solenidade o tipo vira SOLENE. |
| **3b** | **Missa já existe no mesmo instante** | Mantém a existente sem alterar. |

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **3c** | **Calendário homologado** | Recusa com 409 calendario_homologado. |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :--- | :--- |
| **RN-26** | Regra de Negócio | Os horários semanais são a grade fixa da paróquia e só valem para as próximas gerações. |
| **RN-55** | Regra de Negócio | Dia da semana: 0 = domingo a 6 = sábado. |

---

A geração pode ser repetida sem duplicar missas.
