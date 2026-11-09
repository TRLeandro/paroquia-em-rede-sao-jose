# Casos de Uso Expandido

> **Fluxo da implementação local.** Autorização e alcance: [regras, seção 2](../../REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo). Demais condições de domínio permanecem, salvo transições explicitadas.

### [UC1.3] - [Editar Membros]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC1.3 |
| **Autorização** | membros.editar; dependências e alcance conforme catálogo |
| **Nome** | Editar Membros |
| **Ator Principal** | Usuário autorizado para a ação (ou raiz) |
| **Atores Secundários / Interessados** | Membro |
| **Pré-condições** | 1. O membro existe e não foi anonimizado. |
| **Pós-condições (Sucesso)** | 1. Os dados do membro ficam atualizados. |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | Abre o perfil do membro (clicando na linha da lista) e clica em Editar. | Abre o formulário preenchido. |
| **2** | Altera os dados e clica em Salvar. | Valida e grava. |

---

#### Fluxos Alternativos e Extensões

| Identificador | Condição / Ponto de Extensão | Sequência de Ações |
| :---: | :--- | :--- |
| **2a** | **Membro passa a ser adulto** | O responsável continua visível e preservado. |

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **2b** | **Colisão entre leitura e gravação no servidor** | Retorna 409 pelo bloqueio otimista. Formulários antigos no navegador não têm proteção completa por versão do cliente; ver seção 12 das regras. |
| **2c** | **Pastoral fora do alcance de edição** | Recusa com 403. |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :--- | :--- |
| **RN-04** | Regra de Negócio | Exigir membros.editar nas pastorais de origem e destino, além da consulta necessária. |
| **RN-43** | Regra de Negócio | Não há histórico de alterações de perfil. |

---

As regras de telefone e responsável do UC 1.1 valem também na edição.
