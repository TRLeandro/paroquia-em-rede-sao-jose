# Casos de Uso Expandido

### [UC5.2] - [Gerar Escala Prévia]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC5.2 |
| **Nome** | Gerar Escala Prévia |
| **Ator Principal** | Sistema (Automático) e Admin |
| **Atores Secundários / Interessados** | Coordenador e Pároco |
| **Pré-condições** | 1. A escala mensal deve estar cadastrada e no status *"rascunho"* / *"em_coleta"* (UC 5.1).<br>2. O período de coleta de disponibilidades (5 dias) deve ter expirado OU ter sido finalizado antecipadamente pelo Admin/Coordenador.<br>3. Deve haver membros ativos na pastoral que tenham registrado suas disponibilidades no formulário (UC 6.1). |
| **Pós-condições (Sucesso)** | 1. O status da escala transita para *"previa_gerada"*.<br>2. Os membros voluntários são alocados nas vagas das missas seguindo o critério de menor histórico de serviço (rodízio equilibrado) e ordem cronológica de resposta (*FIFO*) como desempate.<br>3. Missas que não atingiram a quantidade mínima de servidores são sinalizadas com alerta de déficit.<br>4. A Escala Prévia fica disponível no painel da Coordenação para revisão e ajustes manuais (UC 6.3). |

---

#### Fluxo Principal (Caminho Feliz - Disparo Automático pelo Sistema)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | O agendador de tarefas do Sistema (*cron job* ou fila assíncrona) identifica que o prazo de 5 dias corridos da coleta de disponibilidades expirou. | O sistema encerra formalmente a coleta, invalidando os formulários públicos e tokens temporários (*Magic Links*). |
| **2** | — | O sistema recupera a grade de celebrações do mês e as vagas configuradas para a pastoral. |
| **3** | — | O sistema recupera todas as respostas de disponibilidade válidas submetidas pelos membros no período. |
| **4** | — | O sistema consulta o histórico acumulado de participações de cada membro nos últimos meses para cálculo do peso de rodízio. |
| **5** | — | O sistema executa o algoritmo de alocação equilibrada:<br>1. Ordena os membros disponíveis para cada missa prioritariamente por menor histórico de escalações acumuladas;<br>2. Em caso de empate na contagem de histórico, desempata pela data/hora em que o formulário foi submetido (*First-In, First-Out* - FIFO);<br>3. Preenche as vagas da missa respeitando a capacidade máxima definida. |
| **6** | — | O sistema verifica a integridade da alocação de cada celebração e marca visualmente aquelas que ficaram com vagas remanescentes (equipe incompleta). |
| **7** | — | O sistema persiste a alocação prévia no banco de dados e altera o status da escala para *"previa_gerada"*. |
| **8** | — | O sistema notifica o Coordenador da pastoral (via painel/e-mail) informando que a Escala Prévia está pronta para revisão e validação. |

---

#### Fluxos Alternativos e Extensões

| Identificador | Condição / Ponto de Extensão | Sequência de Ações |
| :---: | :--- | :--- |
| **1a** | **Geração Manual Antecipada por Coordenador ou Admin** | 1. Antes do prazo de 5 dias expirar, o Admin ou Coordenador constata que todos os membros já responderam.<br>2. O Ator clica em "Encerrar Coleta e Gerar Escala Prévia".<br>3. O sistema solicita confirmação do encerramento precoce.<br>4. O Ator confirma.<br>5. Continua a partir do passo 2 do Fluxo Principal. |
| **5a** | **Regeneração da Escala Prévia** | 1. O Coordenador ou Admin decide reprocessar o algoritmo após ajustes nas celebrações ou inclusão tardia de disponibilidades.<br>2. O sistema descarta a alocação anterior e reexecuta o algoritmo de otimização.<br>3. Continua no passo 6 do Fluxo Principal. |

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **3a** | **Ausência total de respostas de disponibilidade**<br>*(passo 3)* | 1. O sistema verifica que nenhum membro enviou disponibilidade para a escala.<br>2. O sistema não executa a alocação automática.<br>3. O sistema emite alerta crítico à Coordenação: *"Nenhuma disponibilidade registrada no período. A escala deverá ser montada manualmente."*<br>4. A escala permanece como rascunho com alocação vazia. |
| **5b** | **Conflito de concorrência ou membro alocado em duplicidade no mesmo horário**<br>*(passo 5)* | 1. O sistema detecta que uma missa com múltiplos horários idênticos ou sobrepostos gerou tentativa de alocação duplicada do mesmo voluntário.<br>2. O algoritmo descarta a segunda alocação mantendo apenas uma vaga ocupada e buscando o próximo voluntário elegível da fila.<br>3. O sistema grava log de advertência e prossegue a execução. |
| **7a** | **Falha no salvamento da escala prévia**<br>*(passo 7)* | 1. Ocorre erro de gravação dos registros no banco de dados.<br>2. O sistema reverte as alterações, mantém a escala no status anterior e emite log de falha crítica para o suporte técnico. |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :--- : | :--- |
| **RN-10** | Regra de Negócio | A alocação automática deve priorizar membros que serviram menos vezes nos meses anteriores, garantindo a rotatividade e participação democrática de todos os voluntários. |
| **RN-11** | Regra de Negócio | Em caso de empate de histórico de serviço entre dois ou mais membros disponíveis para a mesma missa, o desempate é estritamente cronológico: quem respondeu ao formulário de disponibilidade primeiro tem a prioridade da vaga (*FIFO*). |
| **RN-12** | Regra de Negócio | O algoritmo nunca deve alocar um mesmo membro mais de uma vez na mesma celebração litúrgica. |
| **RNF-4.1** | Requisito Não Funcional | A execução do algoritmo de alocação para um mês típico de 36 celebrações deve ser concluída em menos de 3 segundos no servidor. |
| **RNF-4.2** | Requisito Não Funcional | A rotina de geração deve garantir consistência transacional e integridade referencial dos registros alocados. |

---

A geração da escala prévia elimina o esforço manual repetitivo de 12 horas por pastoral, gerando uma sugestão justa e equilibrada que serve de base para a intervenção orientada da coordenação.
