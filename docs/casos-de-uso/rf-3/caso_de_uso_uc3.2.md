# Casos de Uso Expandido

> Atualizado em 05/11/2026 para refletir o sistema implementado. Referências: [diagrama de classes](../../diagramas/administrativo.plantuml) e [contratos](../../contracts/).

### [UC3.2] - [Homologar o Calendário do Mês]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC3.2 |
| **Nome** | Homologar o Calendário do Mês |
| **Ator Principal** | Pároco ou Administrador |
| **Atores Secundários / Interessados** | Coordenadores, Membros |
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
| **RN-25** | Regra de Negócio | Primeiro o pároco gera ou cria as missas; depois homologa. |
| **RN-52** | Regra de Negócio | Não há reabertura que preserve as missas. Excluir as missas do mês (UC 3.4) reinicia o calendário em EM_ELABORACAO e a escala em RASCUNHO. |

---

Homologar não gera missas automaticamente.
