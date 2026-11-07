# Casos de Uso Expandido

> **Modelo-alvo aprovado em 05/11/2026; implementado nesta branch.** Autorização e alcance: [regras, seção 2](../../REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo). Demais condições de domínio permanecem, salvo transições explicitadas.

### [UC3.2] - [Homologar o Calendário do Mês]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC3.2 |
| **Autorização-alvo** | calendario.homologar; dependências e alcance conforme catálogo |
| **Nome** | Homologar o Calendário do Mês |
| **Ator Principal** | Usuário autorizado para a ação (ou raiz) |
| **Atores Secundários / Interessados** | Usuários de montagem, Membros |
| **Pré-condições** | 1. O mês está EM_ELABORACAO e tem ao menos uma missa. |
| **Pós-condições (Sucesso)** | 1. O calendário fica HOMOLOGADO e passa a valer para a disponibilidade e as escalas.<br>2. Missas não podem mais ser criadas, editadas ou geradas (só a missa de última hora). |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | Clica em Homologar calendário. | Pede confirmação. |
| **2** | Confirma. | Grava HOMOLOGADO e mostra aviso de sucesso. |

---

#### Fluxos Alternativos e Extensões

_Nenhum._

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **1a** | **Mês sem missas** | O botão fica desabilitado; a API responde 400 sem_missas. |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :--- | :--- |
| **RN-25** | Regra de Negócio | Primeiro um usuário com as permissões gera/cria missas; depois a homologação exige calendario.homologar. |
| **RN-52** | Regra de Negócio | Não há reabertura que preserve as missas. Excluir as missas do mês (UC 3.4) reinicia o calendário em EM_ELABORACAO e a escala em RASCUNHO. |

---

Homologar não gera missas automaticamente.
