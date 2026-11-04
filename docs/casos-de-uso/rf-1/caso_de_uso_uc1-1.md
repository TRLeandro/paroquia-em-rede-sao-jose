# Casos de Uso Expandido

> Atualizado em 04/11/2026 para refletir o sistema implementado. Referências: [diagrama de classes](../../diagramas/administrativo.plantuml) e [contratos](../../contracts/).

### [UC1.1] - [Cadastrar Membros]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC1.1 |
| **Nome** | Cadastrar Membros |
| **Ator Principal** | Administrador, Pároco ou Coordenador |
| **Atores Secundários / Interessados** | Membro, Responsável legal |
| **Pré-condições** | 1. O ator está autenticado (login com código por e-mail).<br>2. A pastoral do membro existe. |
| **Pós-condições (Sucesso)** | 1. O membro é gravado como ativo.<br>2. Cadastro do Coordenador nasce PENDENTE e vai para a homologação (UC 1.2); cadastro do Pároco ou Admin já nasce APROVADO.<br>3. Membro aprovado recebe pelo WhatsApp o link do termo LGPD (UC 1.7). |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | Em Membros, clica em "Cadastrar membro". | Abre o formulário (o Coordenador só vê a própria pastoral). |
| **2** | Informa nome, data de nascimento, telefone e pastoral; se menor de 18 anos, os dados do responsável (nome, nascimento e telefone). | Mostra os campos do responsável quando a data indica menor de idade. |
| **3** | Clica em Salvar. | Valida os dados (erros só aparecem depois de salvar) e grava o membro. |
| **4** | (sistema) | Define a situação conforme o perfil do ator e, se aprovado, agenda o envio do link LGPD. |

---

#### Fluxos Alternativos e Extensões

| Identificador | Condição / Ponto de Extensão | Sequência de Ações |
| :---: | :--- | :--- |
| **3a** | **Cadastro feito pelo Coordenador** | O membro fica PENDENTE e aparece na fila de homologação do Pároco e no sino de notificações. |
| **3b** | **Responsável já cadastrado** | O responsável existente continua vinculado e seus dados são preservados. |

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **3c** | **Dados inválidos** | Mostra o erro junto do campo e não grava (ex.: menor sem responsável, adulto sem telefone). |
| **3d** | **Coordenador informa outra pastoral** | Recusa com 403: o Coordenador só cadastra na própria pastoral. |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :--- | :--- |
| **RN-01** | Regra de Negócio | O telefone do membro e dos responsáveis pode se repetir entre cadastros. |
| **RN-40** | Regra de Negócio | Adulto exige o próprio telefone; menor exige o telefone do responsável e o do membro é opcional. |
| **RN-41** | Regra de Negócio | Cadastro do Coordenador vai para homologação; do Pároco ou Admin entra aprovado. |
| **RNF-1.3** | Requisito Não Funcional | Dados pessoais visíveis só a Admin, Pároco e Coordenador da pastoral do membro. |

---

O cadastro não coleta consentimento LGPD: o próprio membro (ou responsável) aceita depois, pelo link.
