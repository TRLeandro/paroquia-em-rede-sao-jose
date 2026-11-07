# Casos de Uso Expandido

> **Modelo-alvo aprovado em 05/11/2026; implementado nesta branch.** Autorização e alcance: [regras, seção 2](../../REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo). Demais condições de domínio permanecem, salvo transições explicitadas.

### [UC1.7] - [Aceitar o Termo LGPD]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC1.7 |
| **Autorização-alvo** | Aceite público ou da própria conta; reenvio: lgpd.reenviar; dependências e alcance conforme catálogo |
| **Nome** | Aceitar o Termo LGPD |
| **Ator Principal** | Membro ou Responsável por link; qualquer conta comum no primeiro acesso |
| **Atores Secundários / Interessados** | Gestor autorizado para a operação relacionada |
| **Pré-condições** | 1. Membro aprovado e ativo sem aceite; ou conta comum sem aceite no login. |
| **Pós-condições (Sucesso)** | 1. A data do aceite fica gravada em data_consentimento_lgpd.<br>2. O membro passa a poder entrar em escalas. |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | O membro (ou responsável, se menor) abre o link /l/:token recebido no WhatsApp. | Mostra o termo (PDF) e um único checkbox de aceite. |
| **2** | Marca o checkbox e confirma. | Grava a data do aceite. |
| **3** | Conta comum entra pela primeira vez sem aceite registrado. | Exige o aceite antes de liberar as telas. |

---

#### Fluxos Alternativos e Extensões

| Identificador | Condição / Ponto de Extensão | Sequência de Ações |
| :---: | :--- | :--- |
| **1a** | **Link não chegou** | Usuários com lgpd.reenviar na pastoral reenviam o link pelo perfil do membro; o comando enviar_links_lgpd envia em lote. |

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **1b** | **Link inválido ou já usado** | Mostra a mensagem correspondente. |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :--- | :--- |
| **RN-46** | Regra de Negócio | Aceite inicial vale para contas comuns; somente raiz isenta. Links de membros preservam suas regras. |
| **RN-47** | Regra de Negócio | Só entra em escalas quem aceitou o termo. |
| **RN-48** | Regra de Negócio | O termo é um único PDF, sem assinatura nem anexo, e informa a hospedagem nos Estados Unidos. |

---

O aceite cobre cadastro e contato por WhatsApp num só checkbox.
