# Casos de Uso Expandido

> **Modelo-alvo aprovado em 05/11/2026; implementado nesta branch.** Autorização e alcance: [regras, seção 2](../../REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo). Demais condições de domínio permanecem, salvo transições explicitadas.

### [UC1.5] - [Desativar, Desligar e Reativar Membros]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC1.5 |
| **Autorização-alvo** | membros.desativar / membros.reativar; dependências e alcance conforme catálogo |
| **Nome** | Desativar, Desligar e Reativar Membros |
| **Ator Principal** | Usuário autorizado para a ação (ou raiz) |
| **Atores Secundários / Interessados** | Membro |
| **Pré-condições** | 1. O membro está aprovado. |
| **Pós-condições (Sucesso)** | 1. Temporário: o membro fica inativo e mantém os dados e registros de escalação.<br>2. Desligar: fica inativo e a anonimização fica agendada para 90 dias depois.<br>3. Reativar: volta a ativo ou cancela o desligamento agendado. |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | No perfil do membro, clica em Desativar. | Oferece Desativar temporariamente ou Desligar. |
| **2** | Escolhe a opção e confirma. | Grava e, ao desligar, agenda a anonimização (anonimizar_em). |
| **3** | (sistema) | A rotina anonimizar_vencidos anonimiza os desligados com prazo vencido (a cada minuto). |

---

#### Fluxos Alternativos e Extensões

| Identificador | Condição / Ponto de Extensão | Sequência de Ações |
| :---: | :--- | :--- |
| **1a** | **Reativar** | Usuário com membros.reativar no alcance clica em Reativar no perfil; o membro volta a ativo e o agendamento é cancelado. |

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **2a** | **Membro já anonimizado** | Recusa: dados anonimizados não podem ser restaurados nem reativados. |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :--- | :--- |
| **RN-08** | Regra de Negócio | A desativação é lógica; a participação passada em missas não é apagada. |
| **RN-09** | Regra de Negócio | Membro inativo não recebe os envios automáticos nem novas escalações. Desativar não apaga as escalações existentes. |
| **RN-10** | Regra de Negócio | Desativar/desligar exige membros.desativar; reativar exige membros.reativar na pastoral. A conta de login é independente. |
| **RN-45** | Regra de Negócio | Desligar agenda a anonimização para até 90 dias após o fim do vínculo (termo LGPD). |

---

A revogação do consentimento, que anonimiza na hora, é o UC 1.8.
