# Casos de Uso Expandido

> Atualizado em 04/11/2026 para refletir o sistema implementado. Referências: [diagrama de classes](../../diagramas/administrativo.plantuml) e [contratos](../../contracts/).

### [UC1.3] - [Editar Membros]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC1.3 |
| **Nome** | Editar Membros |
| **Ator Principal** | Administrador, Pároco ou Coordenador |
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
| **2b** | **Edição simultânea** | Recusa a gravação (bloqueio otimista) e pede para recarregar. |
| **2c** | **Coordenador de outra pastoral** | Recusa com 403. |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :--- | :--- |
| **RN-04** | Regra de Negócio | O Coordenador só edita membros da própria pastoral; Pároco e Admin editam de qualquer pastoral. |
| **RN-43** | Regra de Negócio | Não há histórico de alterações de perfil. |

---

As regras de telefone e responsável do UC 1.1 valem também na edição.
