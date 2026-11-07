# Casos de Uso Expandido

> **Modelo-alvo aprovado em 05/11/2026; implementado nesta branch.** Autorização e alcance: [regras, seção 2](../../REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo). Demais condições de domínio permanecem, salvo transições explicitadas.

### [UC1.1] - [Cadastrar Membros]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC1.1 |
| **Autorização-alvo** | membros.cadastrar; dependências e alcance conforme catálogo |
| **Nome** | Cadastrar Membros |
| **Ator Principal** | Usuário autorizado para a ação (ou raiz) |
| **Atores Secundários / Interessados** | Membro, Responsável legal |
| **Pré-condições** | 1. O ator está autenticado (login com código por e-mail).<br>2. A pastoral do membro existe. |
| **Pós-condições (Sucesso)** | 1. O membro é gravado como ativo.<br>2. Cadastro nasce APROVADO se o autor pode homologar naquela pastoral; caso contrário, PENDENTE.<br>3. Membro aprovado recebe pelo WhatsApp o link do termo LGPD (UC 1.7). |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | Em Membros, clica em "Cadastrar membro". | Abre o formulário (a seleção respeita o alcance de membros.cadastrar). |
| **2** | Informa nome, data de nascimento, telefone e pastoral; se menor de 18 anos, os dados do responsável (nome, nascimento e telefone). | Mostra os campos do responsável quando a data indica menor de idade. |
| **3** | Clica em Salvar. | Valida os dados (erros só aparecem depois de salvar) e grava o membro. |
| **4** | (sistema) | Confere membros.homologar na pastoral: se permitido, grava APROVADO e agenda link LGPD; caso contrário, PENDENTE. |

---

#### Fluxos Alternativos e Extensões

| Identificador | Condição / Ponto de Extensão | Sequência de Ações |
| :---: | :--- | :--- |
| **3a** | **Cadastro pendente** | Aparece para usuários com membros.homologar no alcance. A aprovação automática depende de membros.homologar na pastoral do novo membro. |
| **3b** | **Responsável já cadastrado** | O responsável existente continua vinculado e seus dados são preservados. |

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **3c** | **Dados inválidos** | Mostra o erro junto do campo e não grava (ex.: menor sem responsável, adulto sem telefone). |
| **3d** | **Pastoral fora do alcance concedido** | Recusa com 403: a ação de cadastrar não foi concedida nessa pastoral. |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :--- | :--- |
| **RN-01** | Regra de Negócio | O telefone do membro e dos responsáveis pode se repetir entre cadastros. |
| **RN-40** | Regra de Negócio | Adulto exige o próprio telefone; menor exige o telefone do responsável e o do membro é opcional. |
| **RN-41** | Regra de Negócio | Cadastro aprovado automaticamente só quando o autor tem membros.homologar na pastoral; do contrário, pendente. |
| **RNF-1.3** | Requisito Não Funcional | Dados pessoais visíveis somente com membros.consultar no alcance da pastoral. |

---

O cadastro não coleta consentimento LGPD: o próprio membro (ou responsável) aceita depois, pelo link.
