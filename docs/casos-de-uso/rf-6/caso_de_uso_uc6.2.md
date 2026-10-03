# Casos de Uso Expandido

### [UC6.2] - [Visualizar Disponibilidades]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC6.2 |
| **Nome** | Visualizar Disponibilidades |
| **Ator Principal** | Coordenador e Admin |
| **Atores Secundários / Interessados** | Pároco |
| **Pré-condições** | 1. O usuário deve estar autenticado no sistema com perfil de Coordenador ou Admin.<br>2. A escala do mês deve estar criada e em fase de coleta de disponibilidades ou com coleta já encerrada (UC 5.1 / UC 5.2).<br>3. O sistema deve ter registrado as respostas submetidas pelos membros/responsáveis (UC 6.1). |
| **Pós-condições (Sucesso)** | 1. O sistema apresenta o painel consolidado de respostas de disponibilidade, organizado por celebração e por membro.<br>2. O sistema calcula e exibe em tempo real a taxa de engajamento da pastoral (membros que responderam vs. pendentes).<br>3. Missas com déficit de voluntários em relação ao quórum necessário são destacadas visualmente para tomada de ação da coordenação. |

---

#### Fluxo Principal (Caminho Feliz - Consulta Gerencial por Missa e por Membro)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | O Coordenador ou Admin acessa o módulo de Gestão de Escalas e clica na aba "Disponibilidades Recebidas". | O sistema carrega os dados da escala em andamento e exibe o resumo geral: total de voluntários da pastoral, total de respondentes, total de pendentes e percentual de adesão. |
| **2** | O Ator visualiza a grade de celebrações do mês no modo de visualização "Por Missa". | O sistema lista as celebrações cronologicamente, exibindo para cada missa: dia, horário, local, vagas totais, quantidade de membros que se colocaram à disposição e identificação das celebrações críticas (em vermelho/amarelo). |
| **3** | O Ator clica sobre uma celebração específica para expandir seus detalhes. | O sistema exibe a relação nominal dos voluntários disponíveis para aquela missa, acompanhados da data/hora em que enviaram a resposta (*timestamp*) e do histórico acumulado de escalações anteriores. |
| **4** | O Ator alterna para a aba "Membros Pendentes". | O sistema lista nominalmente todos os voluntários que ainda não acessaram ou não submeteram o formulário de disponibilidade dentro do prazo. |
| **5** | O Ator clica em "Disparar Lembrete de Disponibilidade" (UC 7.1) para notificar os pendentes via WhatsApp. | O sistema confirma o enfileiramento dos lembretes automáticos com o link direto de acesso. |

---

#### Fluxos Alternativos e Extensões

| Identificador | Condição / Ponto de Extensão | Sequência de Ações |
| :---: | :--- | :--- |
| **2a** | **Visualização no Modo "Por Voluntário"** | 1. O Ator altera a visualização para a perspectiva de membros.<br>2. O sistema lista os membros em ordem alfabética, informando quantas missas cada um marcou como disponível e suas eventuais observações de indisponibilidade.<br>3. Permite busca rápida por nome de membro. |
| **3a** | **Exportação do Relatório Preliminar de Disponibilidades** | 1. O Ator clica em "Exportar Resumo".<br>2. O sistema compila uma planilha ou documento simples com a relação de disponibilidades consolidadas para apoio operacional. |

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **1a** | **Inexistência de respostas no início do período**<br>*(passo 1)* | 1. O ciclo de escala foi iniciado recentemente e nenhum membro enviou respostas ainda.<br>2. O sistema exibe o painel com os contadores zerados e uma mensagem informativa: *"Nenhuma resposta recebida até o momento. A coleta está em andamento (expira em X dias)."*<br>3. A listagem nominal permanece vazia sem causar erros de interface. |
| **4a** | **Falha de sincronização com o banco de dados**<br>*(passo 4)* | 1. Ocorre latência ou perda temporária de comunicação no carregamento das respostas.<br>2. O sistema exibe aviso: *"Não foi possível sincronizar as disponibilidades mais recentes. Clique para recarregar."* |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :--- : | :--- |
| **RN-07** | Regra de Negócio | O Coordenador só pode visualizar as disponibilidades dos membros da pastoral sob sua responsabilidade (Coroinhas ou Acólitos). O Administrador e o Pároco possuem visão unificada de todas as pastorais. |
| **RN-24** | Regra de Negócio | O painel de disponibilidades deve sempre exibir os voluntários disponíveis ordenados cronologicamente pelo momento do envio da resposta (*FIFO*), facilitando a auditoria da alocação automática. |
| **RNF-1.3** | Requisito Não Funcional | A tela de visualização de disponibilidades é estritamente administrativa, exigindo autenticação válida com perfil Coordenador, Pároco ou Admin. |
| **RNF-3.2** | Requisito Não Funcional | A interface deve prover indicadores visuais ergonômicos e de alto contraste para identificar celebrações com número insuficiente de voluntários disponíveis. |

---

A visualização de disponibilidades confere controle e transparência à coordenação paroquial, possibilitando antecipar gargalos e tomar decisões informadas antes do fechamento oficial da escala.
