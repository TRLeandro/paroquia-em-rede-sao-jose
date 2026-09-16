# Casos de Uso Expandido

### [UC8.1] - [Criar Relatórios]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC8.1 |
| **Nome** | Criar Relatórios |
| **Ator Principal** | Sistema (Automático), Admin, Pároco e Coordenador |
| **Atores Secundários / Interessados** | — |
| **Pré-condições** | 1. O sistema deve possuir dados consolidados de membros, celebrações e escalas no banco de dados.<br>2. Para geração automática: gatilho de fechamento mensal ou homologação de escala oficial (status *"publicada"*).<br>3. Para geração manual sob demanda: o usuário deve estar autenticado com perfil autorizado. |
| **Pós-condições (Sucesso)** | 1. O sistema compila e armazena os indicadores analíticos do período (distribuição de membros, assiduidade/rodízio e déficit de voluntários).<br>2. O sistema gera o arquivo formatado da escala em PDF pronto para impressão.<br>3. Os dados ficam disponibilizados para consulta no painel de relatórios (UC 8.2). |

---

#### Fluxo Principal (Caminho Feliz - Geração e Consolidação Automática pelo Sistema)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | O gatilho programado do Sistema (rotina agendada de fechamento de mês ou publicação da escala definitiva) inicia o processamento analítico. | O sistema consulta as escalas homologadas e o histórico de participações dos membros. |
| **2** | — | O sistema calcula o quantitativo de membros ativos e inativos distribuídos por pastoral (Coroinhas e Acólitos). |
| **3** | — | O sistema apura o ranking de voluntários: identifica os membros que mais e os que menos serviram no mês para avaliação de equilíbrio. |
| **4** | — | O sistema identifica as missas deficitárias (celebrações cujo número de servidores alocados ficou abaixo da quantidade necessária parametrizada). |
| **5** | — | O sistema consolida as métricas na base de dados analítica. |
| **6** | — | O sistema renderiza e armazena a versão oficial da escala formatada em PDF para download e impressão no mural da igreja. |
| **7** | — | O sistema registra o log da criação com data, hora e escopo do processamento. |

---

#### Fluxos Alternativos e Extensões

| Identificador | Condição / Ponto de Extensão | Sequência de Ações |
| :---: | :--- | :--- |
| **1a** | **Geração Manual sob Demanda (Pároco / Coordenador / Admin)** | 1. O Ator seleciona o período desejado (mês/ano) e solicita a consolidação imediata.<br>2. O sistema executa os cálculos em tempo de execução.<br>3. Continua no passo 2 do Fluxo Principal. |
| **6a** | **Exportação e Download Imediato da Escala em PDF** | 1. O Ator solicita a emissão da escala em arquivo PDF.<br>2. O sistema monta o documento com cabeçalho oficial da paróquia, calendário, horários e nomes dos membros escalados.<br>3. O sistema entrega o arquivo para download. |

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **2a** | **Inexistência de dados ou escalas no período selecionado**<br>*(passo 2)* | 1. O sistema identifica que não há registros de escalas homologadas para o mês solicitado.<br>2. O sistema grava aviso de *"Dados insuficientes para geração de relatório"* e suspende a compilação.<br>3. O caso de uso é encerrado sem persistir métricas. |
| **6b** | **Falha na renderização do arquivo PDF**<br>*(passo 6)* | 1. O motor de geração de documentos emite erro durante a criação do arquivo PDF.<br>2. O sistema registra o log do erro e mantém os dados estatísticos preservados.<br>3. O sistema notifica o operador: *"Não foi possível exportar o PDF da escala neste momento. Tente novamente mais tarde."* |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :---: | :--- |
| **RN-18** | Regra de Negócio | Apenas escalas que atingiram o status *"publicada"* (homologadas pelo Pároco) devem ser consideradas para os relatórios de assiduidade e cálculo de missas deficitárias. |
| **RN-19** | Regra de Negócio | Membros desativados durante o mês em curso devem ter seu histórico de serviços preservado para que os relatórios estatísticos do período mantenham precisão histórica. |
| **RNF-4.1** | Requisito Não Funcional | A compilação e agregação de relatórios analíticos não deve afetar o tempo de resposta das rotinas principais do sistema web. |

---

Os relatórios consolidados servem de apoio à tomada de decisão do Pároco para monitoramento pastoral, remanejamento de voluntários e planejamento litúrgico paroquial.

