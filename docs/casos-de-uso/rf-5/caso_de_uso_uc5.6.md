# Casos de Uso Expandido

### [UC5.6] - [Excluir Escalas]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC5.6 |
| **Nome** | Excluir Escalas |
| **Ator Principal** | Pároco, Coordenador e Admin |
| **Atores Secundários / Interessados** | Membro e Responsável |
| **Pré-condições** | 1. O usuário deve estar autenticado no sistema com perfil de Pároco, Admin ou Coordenador.<br>2. A escala a ser excluída deve existir no banco de dados.<br>3. Para Coordenadores: a escala deve pertencer à sua própria pastoral e estar em status *"rascunho"*, *"em_coleta"* ou *"previa_gerada"*. |
| **Pós-condições (Sucesso)** | 1. A escala é removida logicamente do sistema (*soft delete*) ou tem seu ciclo cancelado.<br>2. As vinculações de membros com as celebrações daquela escala são desfeitas.<br>3. Tokens de coleta associados àquela escala são invalidados.<br>4. Um log de auditoria registrando o autor, motivo e data/hora da exclusão é gravado. |

---

#### Fluxo Principal (Caminho Feliz - Exclusão de Escala em Elaboração)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | O Coordenador, Pároco ou Admin acessa o menu de Escalas e localiza a escala que deseja remover. | O sistema exibe os detalhes da escala com o botão de ação "Excluir Escala". |
| **2** | O Ator clica no botão "Excluir Escala". | O sistema verifica o status da escala e exibe modal de confirmação com aviso sobre as consequências da exclusão. |
| **3** | O Ator digita o motivo da exclusão e clica em "Confirmar Exclusão". | O sistema valida as credenciais e permissões do usuário. |
| **4** | — | O sistema realiza a exclusão lógica (*soft delete*) da escala, desvincula as alocações provisórias de membros e cancela os tokens de acesso pendentes. |
| **5** | — | O sistema registra o evento no log de auditoria de segurança. |
| **6** | — | O sistema exibe mensagem de sucesso: *"Escala excluída com sucesso."* e atualiza a listagem de escalas ativas. |

---

#### Fluxos Alternativos e Extensões

| Identificador | Condição / Ponto de Extensão | Sequência de Ações |
| :---: | :--- | :--- |
| **2a** | **Cancelamento de Escala Já Publicada (Apenas Pároco ou Admin)** | 1. O Pároco ou Admin necessita revogar uma escala já em vigor devido a alteração drástica no calendário litúrgico.<br>2. O sistema exige confirmação com senha administrativa e justificativa pastoral obrigatória.<br>3. O Ator confirma.<br>4. O sistema cancela a escala, altera o status para *"cancelada"*, invalida o PDF público e agenda notificação preventiva aos membros já escalados informando sobre o cancelamento.<br>5. O caso de uso é concluído. |
| ***a** | **Desistência da Exclusão**<br>*(Pode ocorrer a qualquer momento)* | 1. O Ator clica em "Cancelar" no modal de confirmação.<br>2. O sistema fecha a janela sem realizar nenhuma alteração no banco de dados.<br>3. O caso de uso é encerrado. |

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **2b** | **Tentativa de exclusão de escala publicada por Coordenador**<br>*(passo 2)* | 1. O Coordenador tenta excluir uma escala que já possui status *"publicada"*; o sistema bloqueia a ação.<br>2. O sistema exibe: *"Apenas o Pároco ou Administrador podem cancelar uma escala já homologada e publicada."*<br>3. O fluxo é abortado. |
| **4a** | **Falha de integridade referencial no banco de dados**<br>*(passo 4)* | 1. Ocorre erro de integridade ao tentar desvincular celebrações ou logs de ciência associados.<br>2. O sistema reverte a transação e mantém a escala intacta.<br>3. O sistema emite mensagem: *"Não foi possível excluir a escala devido a vínculos ativos no sistema. Contate o suporte técnico."* |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :--- : | :--- |
| **RN-20** | Regra de Negócio | Coordenadores só podem excluir escalas de sua própria pastoral que ainda não tenham sido homologadas pelo Pároco (status diferente de *"publicada"*). |
| **RN-21** | Regra de Negócio | A exclusão de escalas deve ser sempre lógica (*soft delete*), mantendo os registros históricos para fins de auditoria paroquial. |
| **RN-22** | Regra de Negócio | Caso uma escala publicada seja cancelada pelo Pároco, as confirmações de ciência registradas anteriormente devem ser marcadas como canceladas. |
| **RNF-4.2** | Requisito Não Funcional | A exclusão e desvinculação em lote deve ser processada em transação atômica única para evitar registros órfãos. |

---

A exclusão de escalas é uma funcionalidade restrita e controlada, desenhada para permitir correções de planejamento sem comprometer a integridade dos dados litúrgicos do Santuário.
