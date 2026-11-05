# Casos de Uso Expandido

> Atualizado em 04/11/2026 para refletir o sistema implementado. Referências: [diagrama de classes](../../diagramas/administrativo.plantuml) e [contratos](../../contracts/).

### [UC9.1] - [Gerenciar Funções nas Missas]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC9.1 |
| **Nome** | Gerenciar Funções nas Missas |
| **Ator Principal** | Administrador |
| **Atores Secundários / Interessados** | Pároco, Coordenadores |
| **Pré-condições** | 1. O ator é Administrador. |
| **Pós-condições (Sucesso)** | 1. As funções de cada pastoral ficam disponíveis na montagem da escala. |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | Em Configurações, no painel Funções nas missas, digita o nome na pastoral e clica em Adicionar. | Grava a função. |
| **2** | Renomeia ou exclui uma função. | Grava; excluir pede confirmação e só limpa a função das escalações. |

---

#### Fluxos Alternativos e Extensões

_Nenhum._

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **1a** | **Nome repetido na pastoral** | Recusa com 400. |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :--- | :--- |
| **RN-67** | Regra de Negócio | Só o Administrador cadastra funções; todos os perfis administrativos consultam. |

---

O perfil do membro mostra quantas vezes ele serviu em cada função.
