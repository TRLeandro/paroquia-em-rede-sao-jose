# Casos de Uso Expandido

### [UC6.3] - [Escalar à Força]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC6.3 |
| **Nome** | Escalar à Força (Alocação Manual de Servidores) |
| **Ator Principal** | Pároco, Coordenador e Admin |
| **Atores Secundários / Interessados** | Membro e Responsável |
| **Pré-condições** | 1. O usuário deve estar autenticado no sistema com perfil de Pároco, Coordenador ou Admin.<br>2. A escala deve estar cadastrada e em fase de elaboração/revisão (status *"rascunho"*, *"previa_gerada"* ou *"publicada"* no caso de missas esporádicas).<br>3. O membro a ser escalado ou removido deve estar cadastrado como ativo no sistema. |
| **Pós-condições (Sucesso)** | 1. O membro é vinculado ou desvinculado manualmente da celebração litúrgica especificada no banco de dados.<br>2. A alocação é marcada com a sinalização de *"Escalação Manual"* (diferenciando-se das alocações automáticas por algoritmo).<br>3. O sistema recalcula o saldo de vagas restantes da celebração.<br>4. É registrado log de auditoria com o autor da intervenção manual, motivo e data/hora. |

---

#### Fluxo Principal (Caminho Feliz - Adição Manual de Membro a uma Celebração)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | O Coordenador, Pároco ou Admin acessa a tela de edição da Escala Prévia (ou grade de celebrações) e seleciona uma missa específica que apresenta vagas abertas ou necessidade de ajuste. | O sistema exibe o modal de gestão de voluntários daquela missa, listando os membros já escalados e os voluntários disponíveis. |
| **2** | O Ator clica no botão "Adicionar Membro Manualmente" (Escalar à Força). | O sistema abre um campo de busca/seleção com a listagem de todos os membros ativos da pastoral. |
| **3** | O Ator localiza e seleciona o membro desejado, mesmo que este não tenha registrado disponibilidade prévia no formulário, e clica em "Confirmar Inclusão". | O sistema valida se o membro já não está alocado nesta mesma missa ou em outra celebração no mesmo horário exato. |
| **4** | — | O sistema grava a associação no banco de dados de forma atômica, atribuindo a tag de *"Alocação Manual/Forçada"*. |
| **5** | — | O sistema atualiza o grid da missa, incrementando a contagem de servidores e reduzindo as vagas em aberto. |
| **6** | — | O sistema exibe confirmação: *"Membro alocado com sucesso na celebração."* |

---

#### Fluxo Principal Alternativo (Desalocação / Remoção Manual de Membro)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | Na tela da celebração, o Ator localiza um membro previamente alocado que não poderá servir ou precisa ser remanejado. | O sistema exibe as ações disponíveis ao lado do nome do voluntário. |
| **2** | O Ator clica no ícone de "Remover da Missa". | O sistema solicita confirmação com preenchimento opcional do motivo da remoção. |
| **3** | O Ator confirma a remoção. | O sistema valida a permissão, desfaz o vínculo do membro com a missa e libera a vaga imediatamente. |
| **4** | — | O sistema grava o log de auditoria da remoção e atualiza os indicadores da missa. |
| **5** | — | O sistema exibe mensagem: *"Membro removido da celebração com sucesso."* |

---

#### Fluxos Alternativos e Extensões

| Identificador | Condição / Ponto de Extensão | Sequência de Ações |
| :---: | :--- | :--- |
| **3a** | **Escalação para Missa de Última Hora Cadastrada pelo Pároco** | 1. O Pároco cadastra uma celebração esporádica após a escala já estar publicada (UC 4.2).<br>2. O Pároco seleciona os membros diretamente através desta funcionalidade de escalação manual.<br>3. O sistema dispara convocação direta e imediata via WhatsApp aos membros escalados (UC 4.6). |
| **3b** | **Troca Direta de Servidores entre Missas** | 1. O Ator aciona a ação de remanejamento entre duas celebrações.<br>2. O sistema executa a substituição simultânea dos voluntários em transação única.<br>3. Atualiza os históricos de ambos os membros. |

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **3c** | **Tentativa de duplicidade do mesmo membro na mesma missa**<br>*(passo 3)* | 1. O operador tenta adicionar um membro que já se encontra alocado naquela celebração litúrgica.<br>2. O sistema bloqueia a operação e emite aviso: *"Este membro já está escalado nesta mesma missa."*<br>3. A operação é rejeitada mantendo a integridade. |
| **3d** | **Conflito de horário com outra missa simultânea**<br>*(passo 3)* | 1. O membro selecionado já está escalado em outra missa na mesma paróquia ou comunidade no mesmo horário.<br>2. O sistema alerta: *"Conflito de agenda: o voluntário já está escalado na celebração das [Horário] em [Local]. Deseja mantê-lo mesmo assim?"*<br>3. Caso o operador cancele, a alocação é descartada. |
| **4a** | **Falha de concorrência ou bloqueio transacional**<br>*(passo 4)* | 1. Dois operadores tentam alocar voluntários na última vaga simultaneamente.<br>2. O sistema aplica controle de concorrência otimista/pessimista no banco de dados e avisa o segundo operador que o limite de vagas foi atingido. |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :--- : | :--- |
| **RN-25** | Regra de Negócio | Apenas Pároco, Coordenadores da respectiva pastoral e Administradores têm permissão para realizar a alocação manual ou forçada de membros. |
| **RN-26** | Regra de Negócio | Membros alocados manualmente têm seu histórico de serviço computado normalmente para o cálculo de rodízio dos meses subsequentes. |
| **RNF-4.2** | Requisito Não Funcional | A escalação manual deve garantir atomicidade nas operações de banco de dados para evitar inconsistências, como permitir que um membro seja adicionado duas vezes à mesma missa durante a intervenção manual do coordenador. |

---

A escalação à força confere a flexibilidade necessária para acomodar particularidades pastorais, cobrir imprevistos litúrgicos e assegurar que nenhuma celebração do Santuário fique desprovida de servidores ao altar.
