# Casos de Uso Expandido

> Atualizado em 04/11/2026 para refletir o sistema implementado. Referências: [diagrama de classes](../../diagramas/administrativo.plantuml) e [contratos](../../contracts/).

### [UC1.6] - [Enviar Aviso a Membro]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC1.6 |
| **Nome** | Enviar Aviso a Membro |
| **Ator Principal** | Administrador, Pároco ou Coordenador |
| **Atores Secundários / Interessados** | Membro ou Responsável |
| **Pré-condições** | 1. O membro está ativo e tem telefone utilizável. |
| **Pós-condições (Sucesso)** | 1. A mensagem é enfileirada para envio pelo WhatsApp. |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | No perfil, clica em Enviar aviso. | Abre o campo de mensagem. |
| **2** | Escreve e envia. | Enfileira o envio após a gravação e mostra o resultado em aviso flutuante. |

---

#### Fluxos Alternativos e Extensões

_Nenhum._

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **2a** | **WhatsApp desconectado** | O envio falha; os Admins são avisados por e-mail pela rotina de vigilância (UC 9.4). |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :--- | :--- |
| **RN-11** | Regra de Negócio | Para menores de 18 anos, o aviso vai ao telefone do responsável legal. |
| **RNF-2.1** | Requisito Não Funcional | O envio é assíncrono (Celery), sem travar a tela. |

---

O Coordenador só envia avisos a membros da própria pastoral.
