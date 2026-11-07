# Casos de Uso Expandido

> **Modelo-alvo aprovado em 05/11/2026; implementado nesta branch.** Autorização e alcance: [regras, seção 2](../../REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo). Demais condições de domínio permanecem, salvo transições explicitadas.

### [UC1.4] - [Visualizar Membros]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC1.4 |
| **Autorização-alvo** | membros.consultar; dependências e alcance conforme catálogo |
| **Nome** | Visualizar Membros |
| **Ator Principal** | Usuário autorizado para a ação (ou raiz) |
| **Atores Secundários / Interessados** | Nenhum |
| **Pré-condições** | 1. O ator está autenticado. |
| **Pós-condições (Sucesso)** | 1. O ator vê a lista e o perfil dos membros do seu escopo. |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | Abre Membros. | Lista Membro, Idade, Pastoral e Situação, com abas por situação. |
| **2** | Filtra pelas pastorais autorizadas em membros.consultar ou busca por nome. | Atualiza a lista. |
| **3** | Clica numa linha. | Abre o perfil com dados, responsável, funções exercidas e as ações permitidas à conta. |

---

#### Fluxos Alternativos e Extensões

| Identificador | Condição / Ponto de Extensão | Sequência de Ações |
| :---: | :--- | :--- |
| **2a** | **Alcance restrito** | Vê apenas as pastorais concedidas para consulta; filtros não ampliam acesso. |

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **1a** | **Falha ao carregar** | Mostra o erro com opção de tentar de novo, sem exibir lista vazia. |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :--- | :--- |
| **RN-06** | Regra de Negócio | A listagem e o detalhe respeitam membros.consultar; Todas explícito inclui futuras pastorais. |
| **RN-07** | Regra de Negócio | Menores exibem o vínculo e o telefone do responsável legal. |
| **RN-44** | Regra de Negócio | A lista não tem ícones de ação; editar, aviso e desativar ficam no perfil e só aparecem para quem pode usar. |

---

A coluna é Pastoral, não Função.
