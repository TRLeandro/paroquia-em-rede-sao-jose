# Casos de Uso Expandido

> **Modelo-alvo aprovado em 05/11/2026; implementado nesta branch.** Autorização e alcance: [regras, seção 2](../../REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo). Demais condições de domínio permanecem, salvo transições explicitadas.

### [UC7.1] - [Enviar Notificações]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC7.1 |
| **Autorização-alvo** | Rotina do sistema; ação de origem autorizada; dependências e alcance conforme catálogo |
| **Nome** | Enviar Notificações |
| **Ator Principal** | Sistema |
| **Atores Secundários / Interessados** | Membros, Responsáveis, contas ativas com whatsapp.reconectar |
| **Pré-condições** | 1. WhatsApp do sistema conectado (Evolution API). |
| **Pós-condições (Sucesso)** | 1. As mensagens são enfileiradas e enviadas pelo WhatsApp. |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | (sistema) | Ao abrir a coleta, envia o link de disponibilidade. |
| **2** | (sistema) | Ao publicar, envia a cada escalado o PDF individual. |
| **3** | (sistema) | A cada 10 minutos, envia o lembrete da véspera (missas futuras nas próximas 24 horas, de meses publicados ou com convocação direta), uma única vez por escalação. |
| **4** | (sistema) | Na missa de última hora, envia o link de ciência; após a aprovação do cadastro, o link do termo LGPD. |

---

#### Fluxos Alternativos e Extensões

| Identificador | Condição / Ponto de Extensão | Sequência de Ações |
| :---: | :--- | :--- |
| **1a** | **Textos personalizados** | Usa o texto salvo por usuário com mensagens.editar em Configurações (UC 9.2) ou o padrão. |

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **1b** | **WhatsApp desconectado** | A rotina de vigilância avisa os contas ativas com whatsapp.reconectar por e-mail (UC 9.4). |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :--- | :--- |
| **RN-15** | Regra de Negócio | Para menores de 18 anos, tudo vai ao telefone do responsável legal. |
| **RN-09** | Regra de Negócio | Envios automáticos de coleta, convocação, PDF e lembrete exigem membro ativo, aprovado e com aceite. O link LGPD antecede o aceite; o aviso individual tem regras próprias (UC 1.6). |
| **RNF-2.1** | Requisito Não Funcional | Envios automáticos assíncronos (Celery/Redis); quando ligados a uma gravação, são disparados após seu commit. |

---

E-mail é usado só para usuários do sistema (código de acesso, senha e alertas).
