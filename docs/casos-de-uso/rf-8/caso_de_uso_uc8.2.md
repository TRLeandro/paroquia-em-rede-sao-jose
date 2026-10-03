# Casos de Uso Expandido

### [UC8.2] - [Visualizar Relatórios]

#### Informações Gerais

| Item | Detalhes |
| :--- | :--- |
| **Identificador** | UC8.2 |
| **Nome** | Visualizar Relatórios |
| **Ator Principal** | Pároco e Coordenador |
| **Atores Secundários / Interessados** | Admin |
| **Pré-condições** | 1. O usuário deve estar autenticado no sistema com perfil de Pároco, Coordenador ou Admin.<br>2. Devem existir relatórios e dados estatísticos consolidados pelo sistema (UC 8.1). |
| **Pós-condições (Sucesso)** | 1. O usuário visualiza o painel analítico com gráficos, tabelas e indicadores de distribuição litúrgica.<br>2. O usuário pode aplicar filtros por pastoral e período e fazer o download da escala em PDF. |

---

#### Fluxo Principal (Caminho Feliz)

| Passo | Ação do Ator | Resposta do Sistema |
| :---: | :--- | :--- |
| **1** | O Pároco ou Coordenador acessa o menu "Relatórios & Indicadores". | O sistema identifica o perfil do usuário logado e aplica as regras de visibilidade (visão global para Pároco/Admin; visão setorial para Coordenador). |
| **2** | — | O sistema renderiza o Dashboard analítico exibindo:<br>• Quantidade de membros por pastoral (Coroinhas / Acólitos);<br>• Ranking dos membros que mais e menos serviram no mês;<br>• Missas com menos membros voluntários do que o necessário;<br>• Botão de download da escala oficial em PDF. |
| **3** | O Ator seleciona o mês e ano de referência desejados. | O sistema atualiza os cartões informativos e gráficos de acordo com os filtros selecionados. |
| **4** | O Ator clica em "Baixar Escala em PDF" para impressão. | O sistema fornece o arquivo PDF oficial contendo a escala completa formatada para afixação e arquivo. |

---

#### Fluxos Alternativos e Extensões

| Identificador | Condição / Ponto de Extensão | Sequência de Ações |
| :---: | :--- | :--- |
| **2a** | **Alternância de Visão por Pastoral (Pároco e Admin)** | 1. O Pároco ou Admin seleciona uma pastoral específica (ex: apenas *"Coroinhas"* ou apenas *"Acólitos"*).<br>2. O sistema filtra os dados analíticos e recarrega os indicadores correspondentes. |
| **3a** | **Detalhamento de Missa com Falta de Membros** | 1. O Ator clica sobre uma das celebrações deficitárias listadas no painel.<br>2. O sistema exibe modal com a data, horário, quantidade de vagas abertas e membros escalados até o momento.<br>3. O sistema disponibiliza atalho para a gestão de escalas caso o usuário queira convocar membros. |

---

#### Fluxos de Exceção

| Identificador | Ponto de Falha / Causa | Ação do Sistema / Resolução |
| :---: | :--- | :--- |
| **2b** | **Falha no carregamento dos dados estatísticos**<br>*(passo 2)* | 1. O sistema detecta falha na consulta aos dados analíticos do banco de dados.<br>2. O sistema exibe: *"Não foi possível carregar os relatórios estatísticos. Tente novamente mais tarde."*<br>3. O caso de uso é encerrado em falha. |
| **4a** | **Arquivo PDF indisponível para download**<br>*(passo 4)* | 1. O arquivo da escala em PDF ainda não foi gerado ou o link está inacessível.<br>2. O sistema exibe aviso: *"O arquivo PDF para este período ainda não está disponível. Aguarde a publicação oficial da escala."* |

---

#### Regras de Negócio e Requisitos Especiais

| Código | Tipo | Descrição |
| :---: | :---: | :--- |
| **RN-20** | Regra de Negócio | O Coordenador só tem permissão para visualizar relatórios e indicadores da sua própria pastoral (Coroinhas ou Acólitos). O Pároco e o Administrador possuem visão irrestrita de todas as pastorais da paróquia. |
| **RN-21** | Regra de Negócio | A exibição dos relatórios de assiduidade de membros deve respeitar as normas de privacidade (LGPD), não expondo números de telefone ou documentos nas telas analíticas gerais. |
| **RNF-3.2** | Requisito Não Funcional | A ergonomia do painel deve permitir que o Pároco e os Coordenadores identifiquem de forma rápida e visual os dias críticos com carência de voluntários. |

---

O acesso aos relatórios proporciona controle e transparência sobre o equilíbrio do rodízio litúrgico e a distribuição de voluntários na paróquia.

