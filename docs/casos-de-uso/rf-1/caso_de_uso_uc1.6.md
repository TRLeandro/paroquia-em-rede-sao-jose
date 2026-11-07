# Casos de Uso Expandido

> **Modelo-alvo aprovado em 05/11/2026; implementado nesta branch.** Autorização e alcance: [regras, seção 2](../../REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo). Demais condições de domínio permanecem, salvo transições explicitadas.

### [UC1.6] - [Enviar Aviso a Membro]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC1.6 |
| **Autorização-alvo** | membros.enviar_aviso; dependências e alcance conforme catálogo |
| **Nome** | Enviar Aviso a Membro |
| **Ator Principal** | Usuário autorizado para a ação (ou raiz) |
| **Atores Secundários / Interessados** | Membro ou Responsável |
| **Pré-condições** | 1. O ator tem acesso ao membro.<br>2. O membro ou responsável tem telefone utilizável. A API não exige atividade, aprovação ou aceite para este aviso. |
| **Pós-condições (Sucesso)** | 1. O gateway aceita a mensagem e a API retorna o resultado do envio. |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | No perfil, clica em Enviar aviso. | Abre o campo de mensagem. |
| **2** | Escreve e envia. | Envia ao gateway na própria requisição e mostra o resultado em aviso flutuante. O texto não é persistido. |

---

#### Fluxos Alternativos e Extensões

_Nenhum._

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **2a** | **WhatsApp desconectado** | A API retorna 502 whatsapp_indisponivel; o ator pode tentar novamente. A vigilância de conexão é uma rotina independente (UC 9.4). |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :--- | :--- |
| **RN-11** | Regra de Negócio | Para menores de 18 anos, o aviso vai ao telefone do responsável legal. |
| **RNF-2.1** | Requisito Não Funcional | O aviso individual é síncrono; a resposta informa sucesso no gateway ou falha. Isso não comprova entrega ao destinatário. |

---

Enviar aviso exige membros.enviar_aviso na pastoral do destinatário.
