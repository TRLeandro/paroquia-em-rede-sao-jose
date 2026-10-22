# PRD — Product Requirements Document
## Paróquia em Rede — Sistema de Gestão de Pastorais

**Versão:** 1.1  
**Data:** Setembro de 2026  
**Status:** Planejamento de Software / Aprovado para Desenvolvimento  
**Autores:** Davi R. Suassuna, Guilherme B. de S. Maia, José Guilherme S. Lira, Leandro T. Rosendo, Rhuan Honorato  
**Instituição:** UNITINS — Universidade Estadual do Tocantins  
**Curso:** Sistemas de Informação  
**Disciplina:** Projeto Integrador  

---

## 1. Visão Geral do Produto

### 1.1 Contexto Atual
O Santuário Nossa Senhora de Fátima mantém ativas as Pastorais dos Coroinhas e dos Acólitos, cujos membros servem diretamente ao altar durante as celebrações litúrgicas. Atualmente, o grupo conta com cerca de 30 coroinhas e 20 acólitos atendendo a aproximadamente 9 celebrações por semana, o que totaliza cerca de 36 escalas de serviço mensais.

A elaboração da escala mensal é realizada manualmente pelos coordenadores de cada pastoral. O processo envolve a coleta de disponibilidade via formulários genéricos, a análise manual de conflitos de horários e a seleção dos membros para cada missa. Esse trabalho consome cerca de 12 horas mensais por pastoral (somando 24 horas mensais de esforço voluntário dos coordenadores).

Após a montagem, a escala é convertida em arquivo PDF e divulgada nos grupos de WhatsApp. Esse fluxo manual não permite o registro estruturado de confirmações de presença, dificulta a reposição rápida de faltas e sobrecarrega a coordenação com disparos manuais e repetitivos de lembretes ao longo de todo o mês.

### 1.2 O Problema
* **Alto consumo de tempo operacional:** cerca de 24 horas mensais dedicadas exclusivamente à montagem e cobrança manual de escalas.
* **Susceptibilidade a falhas humanas:** risco de publicação com datas incorretas, sobreposição de horários ou alocação em dias em que o voluntário não possui disponibilidade.
* **Comunicação descentralizada e ineficiente:** ausência de registro estruturado de confirmação de ciência da convocação e dificuldade de substituição ágil em faltas imprevistas.
* **Dificuldade no controle de dados:** tratamento descentralizado de informações pessoais de menores de idade sem padronização de consentimento dos pais/responsáveis legais.

### 1.3 Proposta de Solução
O projeto **Paróquia em Rede** propõe uma plataforma web moderna, segura e responsiva para informatizar de ponta a ponta o ciclo de escalas litúrgicas. O sistema abrange o cadastro estruturado de membros e celebrações, o fluxo de aprovação de novos membros pelo Pároco, a geração automática do calendário litúrgico, a coleta simplificada de disponibilidade sem exigência de login via links seguros, a alocação de vagas priorizando o equilíbrio de participação (rodízio por menor histórico de escalações) com desempate por ordem cronológica de resposta (*FIFO*), o fluxo formal de homologação em duas etapas (Coordenador $\rightarrow$ Pároco) e o disparo automatizado de convocações, lembretes de 24h e registro de confirmação de ciência via integração com WhatsApp.

A solução é arquitetada de forma modular e extensível para atender futuramente a todas as pastorais do Santuário, tendo as pastorais de **Coroinhas** e **Acólitos** como grupos piloto da presente versão.

---

## 2. Stakeholders e Usuários

### 2.1 Matriz de Stakeholders

| Stakeholder | Papel no Projeto | Interesse Principal |
| :--- | :--- | :--- |
| **Pároco (Padre)** | Autoridade Pastoral e Validador Final | Ter visão unificada de todas as celebrações, homologar o ingresso de novos voluntários nas pastorais, acompanhar a assiduidade e homologar formalmente os calendários e escalas. |
| **Coordenadores de Pastoral** | Gestores Operacionais | Reduzir o tempo gasto na montagem da escala, automatizar avisos e gerenciar membros de sua respectiva pastoral. |
| **Membros Voluntários (Acólitos e Coroinhas)** | Usuários Finais (Servidores) | Informar disponibilidade de forma rápida pelo celular, receber convocações claras e lembretes automáticos com facilidade para confirmar ciência. |
| **Pais e Responsáveis Legais** | Representantes Legais de Menores | Acompanhar a escala dos filhos (coroinhas), receber convocações diretamente e autorizar formalmente o tratamento de dados (LGPD). |
| **Equipe de Desenvolvimento UNITINS** | Autores e Desenvolvedores | Conceber, documentar, arquitetar, implementar e validar o sistema como requisito prático da disciplina de Projeto Integrador. |

---

### 2.2 Perfis de Usuário e Permissões (RBAC)

```mermaid
graph TD
    Admin["Administrador do Sistema<br/>(Acesso Técnico Total)"]
    Padre["Pároco<br/>(Visão Global de Pastorais)"]
    Coord["Coordenador de Pastoral<br/>(Gestão da Própria Pastoral)"]
    Membro["Membro / Responsável<br/>(Acesso Público via Link Seguro)"]

    Admin --> Padre
    Padre --> Coord
    Coord --> Membro
```

1. **Pároco (Acesso Administrativo Global):**
   * Visualização integrada de todas as pastorais do Santuário.
   * **Homologação Pastoral de Membros:** aprovação ou recusa dos cadastros de novos voluntários submetidos pelos coordenadores, garantindo a validação pastoral antes da habilitação para escalas.
   * Visualização de membros, calendário, missas e escalas.
   * **Desativação de membros** de qualquer pastoral (o Coordenador não desativa).
   * Aprovação e ajuste final do Calendário de Celebrações mensal (pode editar e cadastrar celebrações antes de aprovar).
   * Edição de dados de celebrações, missas e escalas.
   * **Missa de última hora:** criação de missa esporádica fora do calendário aprovado e convocação direta de membros para servir nela.
   * Aprovação, ajuste e homologação final das Escalas Mensais para publicação oficial.
   * Acesso ao Dashboard executivo e relatórios de equilíbrio de participação.

2. **Coordenador de Pastoral (Acesso Administrativo Setorial):**
   * Cadastro e manutenção de dados de membros da sua própria pastoral (incluindo dados de pais/responsáveis legais e consentimento LGPD), que ingressam como pendentes de validação pelo Pároco.
   * **Lista de membros por pastoral:** visualização dos membros separados por pastoral (Coroinhas / Acólitos) com dados pessoais (nome, idade, telefone, telefone do responsável) e ações: visualizar membro, editar dados e enviar aviso (a desativação é exclusiva do Pároco e do Administrador).
   * Criação do Calendário de Celebrações mensal e manutenção da grade recorrente de celebrações, com parametrização de servidores por tipo de missa.
   * Revisão e ajuste do Calendário antes do envio ao Padre.
   * Visualização das disponibilidades recebidas por missa; revisão, edição manual (adicionar ou remover membros à força) e validação da Escala Prévia gerada automaticamente por rodízio e desempate cronológico.
   * Consulta a relatórios de distribuição de escalas e controle de inativações.

3. **Membro Voluntário / Responsável Legal (Acesso Público Simplificado):**
   * Preenchimento do formulário de disponibilidade mensal via link seguro (*Magic Link*) enviado no privado do WhatsApp, sem necessidade de senha/login.
   * Edição da própria resposta enquanto durar o período de coleta (5 dias); o link permanece ativo e funcional durante todo o período.
   * Visualização da escala publicada e dos dias em que está escalado.
   * Recebimento de convocações individuais e lembretes pré-celebração (24h) via WhatsApp.
   * Confirmação formal de ciência da convocação através de link/botão dedicado.
   * Consulta pública e visualização das escalas publicadas em PDF.
   * Os **Responsáveis Legais** possuem exatamente as mesmas permissões dos membros voluntários.

4. **Administrador do Sistema (Acesso Técnico Total):**
   * Pode executar todas as funcionalidades do sistema, inclusive as do Pároco e as do Coordenador em qualquer pastoral.
   * Acesso total ao CRUD de membros, celebrações e missas.
   * Gerenciamento de credenciais administrativas e perfis de acesso.
   * Monitoramento de logs de integração com a API do WhatsApp e filas de mensageria.
   * Configurações gerais de banco de dados e rotinas assíncronas do sistema.

---

### 2.3 Mapeamento da Jornada do Usuário (Ciclo Mensal)

```mermaid
sequenceDiagram
    autonumber
    participant Sis as Sistema Paróquia em Rede
    participant Coord as Coordenador
    participant Padre as Pároco
    participant Membro as Membro / Pais (WhatsApp)

    Coord->>Sis: 1. Cria o Calendário de Celebrações do mês
    Sis->>Padre: 2. Envia Calendário para homologação
    Padre->>Sis: 3. Visualiza, edita/cadastra celebrações e aprova o Calendário
    Sis->>Sis: 4. Cadastra automaticamente as missas do mês conforme o padrão de horários da paróquia
    Sis->>Membro: 5. Envia Magic Link do Formulário de Disponibilidade no privado (WhatsApp)
    Membro->>Sis: 6. Seleciona no grid do calendário as missas em que pode servir (editável por 5 dias)
    Sis->>Sis: 7. Encerra prazo de 5 dias e aloca vagas por rodízio (desempate FIFO)
    Sis->>Coord: 8. Disponibiliza Escala Prévia com disponíveis por missa (alerta de vagas restantes)
    Coord->>Sis: 9. Adiciona/remove membros à força e valida escala
    Sis->>Padre: 10. Submete escala para aprovação final
    Padre->>Sis: 11. Aprova e homologa Escala Definitiva (status 'publicada'; formulário bloqueado)
    Sis->>Membro: 12. Dispara Convocação Individual via WhatsApp
    Membro->>Sis: 13. Registra Confirmação de Ciência no sistema
    Sis->>Membro: 14. Dispara Aviso de 24h antes de cada celebração
```

---

## 3. Escopo do Projeto

### 3.1 O que será desenvolvido nessa versão (Versão 1.0 — Piloto)
* **Plataforma Web Responsiva:** interface acessível via navegador em desktops, tablets e smartphones (Mobile Web), construída em Angular (TypeScript) e backend em Python/Django com banco PostgreSQL.
* **Módulo de Gestão de Membros e LGPD:** cadastro com suporte a membros menores de idade, registro obrigatório do responsável legal, termo de consentimento formal e fluxo de aprovação pastoral pelo Pároco antes da ativação.
* **Validação de Contato via WhatsApp:** disparo automático de boas-vindas e validação de número após a aprovação do cadastro pelo Pároco, sinalizando contatos com falha de entrega.
* **Módulo de Calendário Litúrgico:** criação do calendário de celebrações pelo coordenador, aprovação pelo Pároco (com possibilidade de editar e cadastrar celebrações) e geração automática das missas do mês a partir do calendário aprovado, conforme o padrão de horários de missas da paróquia.
* **Módulo de Disponibilidade Descomplicado:** envio de link direto com token seguro assinado (*Magic Link* sem senha) no privado de cada membro; formulário em grid do calendário com as missas de cada dia, onde o membro marca em quais pode servir; período de coleta de 5 dias com link ativo e resposta editável durante todo o prazo; lembrete automático aos pendentes e encerramento programado.
* **Alocação Equilibrada com Desempate por Ordem de Resposta (FIFO):** preenchimento automático das vagas de cada missa priorizando membros com menor contagem acumulada de escalações (rodízio) e utilizando a ordem cronológica de envio das disponibilidades (FIFO) como critério de desempate, com sinalização destacada de missas com equipe incompleta.
* **Edição e Homologação em Duas Etapas:** o algoritmo gera a escala prévia (foco principal); o Coordenador visualiza os disponíveis por missa e pode adicionar ou remover membros à força; o Pároco homologa. Ao entrar no status *'publicada'*, os membros deixam de poder responder ao formulário de disponibilidade.
* **Missa de Última Hora:** o Pároco pode cadastrar uma missa esporádica após a publicação da escala e convocar membros diretamente para ela.
* **Comunicação Automatizada e Confirmação de Ciência:** disparos individuais de convocação, avisos de 24h e registro do status de ciência do membro/pais via WhatsApp.
* **Exportação e Relatórios:** emissão de escala formatada em PDF para impressão e dashboard para Pároco e Coordenadores com: quantidade de membros por pastoral, membros que mais e menos serviram, e missas com menos voluntários do que o necessário.

### 3.2 Ideias futuras (O que NÃO será desenvolvido nessa versão — Próximo Período)
* **Algoritmo de Sorteio e Otimização Ponderada:** motor de balanceamento estocástico com cálculo de pesos baseado em histórico acumulado de serviço e restrições complexas (adiado para o próximo período).
* **Aplicativo Mobile Nativo/Híbrido em Angular + Ionic:** desenvolvimento de app para lojas (Google Play / App Store) com notificações push nativas (adiado para o próximo período).
* **Extensão às Demais Pastorais:** inclusão das pastorais de Ministros Extraordinários da Eucaristia, Leitores e Pastoral da Música.
* **Contabilização de Faltas e Substituições:** registro de ausências e fluxo de reposição de membros faltantes não fazem parte do MVP.
* **Módulo de Substituição Automática entre Membros:** fluxo auto-gerenciável de trocas de escala diretamente entre os voluntários via bot interativo.
* **Integração com Solução Oficial Meta WhatsApp Business API:** migração para API oficial paga caso haja aporte orçamentário futuro da paróquia.

---

## 4. Requisitos Funcionais

A especificação funcional a seguir consolida o levantamento de contexto, as entrevistas com a paróquia e os fluxos operacionais de processo.

---

### RF 1 - Gerenciar Usuários
| Identificador | Nome do Caso de Uso | Descrição |
| :--- | :--- | :--- |
| **U.C 1.1** | Cadastrar Usuários | O sistema deve permitir que somente admins e coordenadores cadastrem novos membros |
| **U.C 1.2** | Aprovar Cadastro de Usuários | O sistema deve permitir que o pároco aprove o cadastro de usuários realizado pelos coordenadores da pastoral |
| **U.C 1.3** | Editar Usuários | O sistema deve permitir que admins e coordenadores editem os dados de usuários |
| **U.C 1.4** | Visualizar Usuários | O sistema deve permitir que somente o pároco, coordenadores e admins visualizem todos os usuários, em lista separada por pastoral (Coroinhas / Acólitos), exibindo nome, idade, telefone e telefone do responsável, com ações de visualizar, editar, desativar e enviar aviso |
| **U.C 1.5** | Desativar Usuários | O sistema deve permitir que o pároco e os admins desativem membros |
| **U.C 1.6** | Enviar Aviso a Membro | O sistema deve permitir que coordenadores e admins enviem um aviso individual a um membro a partir da lista de membros |

### RF 2 - Gerenciar Perfis de Acesso
| Identificador | Nome do Caso de Uso | Descrição |
| :--- | :--- | :--- |
| **U.C 2.1** | Promover Perfil | O sistema deve permitir que o pároco ou o administrador promova usuários comuns a coordenadores (o administrador não pode ser promovido) |
| **U.C 2.2** | Rebaixar Perfil | O sistema deve permitir que o pároco ou o administrador rebaixe coordenadores a usuários comuns |

### RF 3 - Gerenciar Calendário de Celebrações
| Identificador | Nome do Caso de Uso | Descrição |
| :--- | :--- | :--- |
| **U.C 3.1** | Criar Calendário de Celebrações | O sistema deve permitir que o pároco e os coordenadores criem calendários de celebrações |
| **U.C 3.2** | Editar Calendário de Celebrações | O sistema deve permitir que o pároco e coordenadores editem o calendário de celebrações
| **U.C 3.3** | Visualizar Calendário de Celebrações | O sistema deve permitir que todos os usuários visualizem o calendário de celebrações, uma vez que esteja publicado |
| **U.C 3.4** | Excluir Calendário de Celebrações | O sistema deve permitir que o pároco exclua calendário de celebrações

### RF 4 - Gerenciar Missas
| Identificador | Nome do Caso de Uso | Descrição |
| :--- | :--- | :--- |
| **U.C 4.1** | Cadastrar Missas Automaticamente | O sistema deve cadastrar missas automaticamente após a aprovação do calendário de celebrações pelo pároco, seguindo o padrão de horários de missas da paróquia
| **U.C 4.2** | Cadastrar Missas Manualmente | O sistema deve permitir que o pároco e admins cadastrem novas missas, conforme sentir necessidade, inclusive missas de última hora após a publicação da escala
| **U.C 4.3** | Editar Missas | O sistema deve permitir que o pároco e admins editem as missas cadastradas pelo sistema
| **U.C 4.4** | Visualizar Missas | O sistema deve permitir que todos os usuários visualizem as missas publicadas |
| **U.C 4.5** | Excluir Missas | O sistema deve permitir que somente o pároco, coordenadores e admins excluam missas
| **U.C 4.6** | Convocar para Missa de Última Hora | O sistema deve permitir que o pároco convoque membros diretamente para uma missa cadastrada manualmente, notificando-os via WhatsApp

### RF 5 - Gerenciar Escalas
| Identificador | Nome do Caso de Uso | Descrição |
| :--- | :--- | :--- |
| **U.C 5.1** | Cadastrar Escalas | O sistema deve permitir que coordenadores criem as escalas do mês para que membros possam servir nas missas cadastradas |
| **U.C 5.2** | Gerar Escala Prévia | O sistema deve gerar automaticamente a escala prévia ao fim do período de coleta, alocando as vagas de cada missa por rodízio (menor histórico de escalações) com desempate por ordem cronológica de resposta (FIFO) |
| **U.C 5.3** | Status de Escalas | O sistema deve permitir que escalas com o status *'rascunho'* recebam a disponibilidade dos membros. Ao passar para *'publicada'*, os membros não podem mais responder ao formulário de disponibilidade e as missas já cadastradas não sofrem alterações, apenas missas cadastradas esporadicamente |
| **U.C 5.4** | Homologar Escala | O sistema deve permitir que o pároco aprove a escala validada pelo coordenador, mudando o status para *'publicada'* |
| **U.C 5.5** | Visualizar Escalas | O sistema deve permitir que todos os usuários visualizem a escala; membros e responsáveis visualizam também os dias em que estão escalados |
| **U.C 5.6** | Excluir Escalas | O sistema deve permitir que somente o pároco, coordenadores e admins excluam escalas |

### RF 6 - Gerenciar Disponibilidades
| Identificador | Nome do Caso de Uso | Descrição |
| :--- | :--- | :--- |
| **U.C 6.1** | Enviar Disponibilidades | O sistema deve permitir que membros e responsáveis enviem a disponibilidade para servirem nas missas, via formulário acessado por *Magic Link* enviado no privado do WhatsApp. O formulário exibe um grid do calendário de celebrações com as missas de cada dia aprovadas pelo pároco, onde o membro seleciona em quais tem disponibilidade |
| **U.C 6.2** | Receber Disponibilidades | O sistema deve receber as respostas dos membros e permitir que os coordenadores visualizem quais membros estão disponíveis para cada missa e os escalem nas missas em que se prontificaram |
| **U.C 6.3** | Escalar à Força | O sistema deve permitir que o pároco e coordenadores vinculem um membro a uma missa à força (mesmo sem disponibilidade informada) ou removam um membro alocado |
| **U.C 6.4** | Editar Disponibilidades | O sistema deve permitir que membros editem sua resposta do formulário por até 5 dias, representando o período de recolhimento de disponibilidades. O *Magic Link* deve permanecer ativo e funcional durante todo esse período |

### RF 7 - Gerenciar Notificações
| Identificador | Nome do Caso de Uso | Descrição |
| :--- | :--- | :--- |
| **U.C 7.1** | Enviar Notificações | O sistema deve enviar notificações aos membros para coletar a disponibilidade e relembrar de servir no dia anterior à missa que ocorrerá | 
| **U.C 7.2** | Receber Notificações | O sistema deve permitir que usuários recebam as notificações via WhatsApp |

### RF 8 - Gerenciar Relatórios
| Identificador | Nome do Caso De Uso | Descrição |
| :--- | :--- | :--- |
| **U.C 8.1** | Criar Relatórios | O sistema deve criar relatórios da quantidade de membros por pastoral, os que mais e menos serviram no mês, e as missas com menos membros voluntários do que o necessário | 
| **U.C 8.2** | Visualizar Relatórios | O sistema deve permitir que o pároco e coordenadores visualizem os relatórios criados |

---

## 5. Requisitos Não Funcionais

Abaixo estão os requisitos de atributos de qualidade do sistema, alinhados à nova arquitetura enxuta e fluxos do MVP, garantindo segurança e usabilidade.

### 5.1 Segurança e Privacidade
| Identificador | Nome do Requisito | Descrição |
| :--- | :--- | :--- |
| **RNF 1.1** | **Autenticação Baseada em Token (Magic Link)** | O acesso de membros voluntários e responsáveis deve ser realizado via URL única contendo um token criptográfico, sem exigir criação de conta, login ou senha convencional. |
| **RNF 1.2** | **Expiração Automática de Formulário** | Para garantir a regra de negócio, os links com token para a coleta de disponibilidade devem ser invalidados automaticamente e impreterivelmente após o prazo de 5 dias corridos da sua geração. |
| **RNF 1.3** | **Acesso Restrito a Dados Pessoais (LGPD)** | Os dados sensíveis (nome, idade, telefone dos membros e responsáveis) devem ser rigorosamente protegidos no banco de dados e visíveis estritamente pelos Administradores, pelo Pároco e pelo Coordenador da respectiva pastoral do membro. |
| **RNF 1.4** | **Isolamento de Sessão Pública** | O acesso via Magic Link não deve permitir nenhum tipo de elevação de privilégio. Seu uso deve ser restrito e isolado apenas à visualização do grid de missas e envio/edição de disponibilidade, impedindo acesso à rotas administrativas. |

### 5.2 Integrações
| Identificador | Nome do Requisito | Descrição |
| :--- | :--- | :--- |
| **RNF 2.1** | **Integração de Mensageria (WhatsApp)** | O backend do sistema deve se comunicar com uma API (ex: WhatsApp Cloud API, Evolution API, Baileys, etc.) para disparar notificações, avisos e os Magic Links no privado de cada membro e responsável. |

### 5.3 Usabilidade e Acessibilidade
| Identificador | Nome do Requisito | Descrição |
| :--- | :--- | :--- |
| **RNF 3.1** | **Interface Mobile-First para Formulário Público** | A tela de formulário com o *grid* de calendário e missas deve ser construída prioritariamente para dispositivos móveis (smartphones), com elementos de toque bem dimensionados, considerando que o acesso ocorrerá majoritariamente via WhatsApp. |
| **RNF 3.2** | **Ergonomia do Painel Administrativo** | A listagem de membros no perfil de Coordenação/Pároco/Admin deve exibir, de forma clara, os membros separados por pastoral e expor de maneira acessível os botões de ação rápida (Visualizar, Editar Dados, Desativar Membro e Enviar Aviso). |

### 5.4 Desempenho e Confiabilidade
| Identificador | Nome do Requisito | Descrição |
| :--- | :--- | :--- |
| **RNF 4.1** | **Tempo de Carregamento da Interface Pública** | A tela pública de seleção de disponibilidades deve ser leve, carregando e renderizando o grid de calendário em até 3 segundos em redes móveis 3G/4G. |
| **RNF 4.2** | **Integridade na Escalação Manual** | Durante a finalização da escala, o sistema deve garantir atomicidade nas operações de banco de dados para evitar inconsistências, como permitir que um membro seja adicionado duas vezes à mesma missa durante a "escalação à força" pelo coordenador. |

---

## 6. Matriz de Riscos e Mitigações

| Risco Identificado | Probabilidade | Impacto | Severidade | Estratégia de Mitigação |
| :--- | :---: | :---: | :---: | :--- |
| **R01 — Instabilidade da API não oficial do WhatsApp** | Alta | Alto | **Crítico** | Utilização de filas assíncronas (Celery/Redis) com política de retentativas para garantir a entrega dos *Magic Links* e notificações. |
| **R02 — Tratamento de dados de menores de idade (LGPD)** | Média | Alto | **Alto** | Cadastro estruturado contendo os dados dos pais/responsáveis e isolamento de permissões restrito apenas aos líderes da pastoral correspondente. |
| **R03 — Prazo reduzido de vigência acadêmica (14 semanas)** | Alta | Alto | **Alto** | Delimitação estrita do escopo ao MVP simplificado: remoção temporária de algoritmos complexos de escalação (rodízio/FIFO) em prol da alocação manual assistida pelos coordenadores. |
| **R04 — Baixa adesão ou dificuldade técnica dos voluntários** | Média | Médio | **Médio** | Substituição total de login tradicional por *Magic Link* sem burocracia, enviando o usuário do WhatsApp direto para o *grid* de preenchimento. |
| **R05 — Inconsistência na escala por escalação à força** | Baixa | Alto | **Médio** | Regras e restrições rígidas de integridade no banco de dados (RNF 4.2) para impedir que o coordenador duplique um membro no mesmo horário. |

---

## 7. Integrações e Dependências Técnicas

```mermaid
graph LR
    subgraph Frontend
        Angular["Angular 17+ (SPA/PWA)<br/>TypeScript + TailwindCSS"]
    end

    subgraph Backend
        Django["Django REST Framework<br/>Python 3.11+"]
        Celery["Celery Worker & Beat<br/>(Rotinas Temporais)"]
    end

    subgraph Armazenamento
        Postgres[(PostgreSQL 16+)]
        Redis[(Redis 7+ - Cache & Broker)]
    end

    subgraph Servicos_Externos
        WppAPI["Gateway WhatsApp<br/>(Ex: Evolution API)"]
    end

    Angular -->|HTTPS / REST API + JWT| Django
    Django --> Postgres
    Django -->|Tarefas em Background| Redis
    Celery -->|Consome Filas| Redis
    Celery -->|Disparos e Limites Temporais| WppAPI
```

### 7.1 Gateway de Mensageria (WhatsApp)
* **Tecnologia:** Integração com serviço local ou cloud (como Evolution API ou Baileys) para realizar os disparos ativos de mensagens no privado.
* **Uso:** Disparo automatizado dos *Magic Links* aos membros e notificação aos responsáveis de menores de idade.

### 7.2 Fila de Tarefas e Temporalidade (Background Jobs)
* **Celery + Redis:** Indispensáveis para controlar fluxos assíncronos que não podem travar as telas de carregamento do sistema.
* **Uso no MVP:** Agendamento para o bloqueio/encerramento imperativo da edição do formulário do membro exatamente 5 dias após a emissão do link, além das políticas de *retry* do WhatsApp.

---

## 8. Critérios de Aceitação e Plano de Lançamento (DoD)

Para que a versão MVP deste ciclo do projeto integrador seja considerada completa e homologada (Definition of Done), os critérios abaixo devem ser cumpridos:

1. **Homologação Pastoral Obrigatória:** Nenhum voluntário pode receber o formulário de disponibilidade ou figurar em escalas sem que o Pároco tenha aprovado formalmente o seu cadastro no painel.
2. **Ciclo Estrito de Aprovação:** A autonomia do Coordenador limita-se à criação da proposta; a publicação oficial da escala ou calendário litúrgico depende da aprovação final (duplo check) do Pároco.
3. **Vigência do Magic Link (5 dias):** O sistema deve invalidar acessos a *Magic Links* fora do período estipulado de 5 dias corridos ou assim que o status da escala associada for atualizado para `'publicada'`.
4. **Robustez na Escalação à Força:** Coordenadores têm permissão para ignorar ausência de disponibilidade e adicionar um membro ("à força") à escala de uma missa, desde que o sistema o impeça de alocá-lo mais de uma vez na mesma celebração.
5. **Isolamento da Interface Pública:** O formulário público no celular não pode conceder, em hipótese alguma, acesso indevido à listagem de outros membros, edição do calendário ou acesso a relatórios.

### 8.1 Plano de Lançamento Piloto
* **Semana 1:** Setup inicial com cadastro de coordenadores; coordenadores inserem os membros e responsáveis; Padre homologa cadastros.
* **Semana 2:** Coordenação elabora e submete a grade de celebrações ao Padre. Com o calendário aprovado, o sistema dispara os Links de WhatsApp e aguarda o prazo de 5 dias.
* **Semana 3:** Coordenadores recebem a consolidação visual de disponibilidades, alocam os voluntários nas missas (com escalação à força nas lacunas) e submetem a escala prévia.
* **Semana 4:** Padre publica a escala final. Membros consultam a aprovação pública pelo link. Coordenação monitora relatórios de déficit em missas.

---

## 9. Métricas de Sucesso (KPIs)

O ganho real da paróquia ao abandonar a rotina de papéis/planilhas será mensurado por:

| Indicador (KPI) | Cenário Anterior | Meta do Novo MVP |
| :--- | :--- | :--- |
| **Tempo gasto na montagem da escala** | ~12h mensais de esforço manual | **< 3 horas mensais** (Graças à consolidação online e visualização unificada) |
| **Taxa de engajamento (Disponibilidade)** | Coleta imprecisa por forms genéricos | **$\ge 85\%$ de respostas** garantidas dentro do limite rígido de 5 dias |
| **Erros de sobreposição / choques** | Frequentes por falha humana | **$0\%$** (O sistema bloqueia duplicidade técnica) |
| **Auditoria e Visualização de Déficits** | Exigia recontagem braçal constante | **Imediata**, atualizada em tempo real nos Relatórios de coordenação |

---

## 10. Cronograma e Marcos de Entrega

O cronograma acadêmico e técnico do projeto está organizado em 4 fases sequenciais (Segundo Semestre de 2026):

* **Fase 1: Iniciação e Requisitos (03/08 a 06/09/2026)**
  * Entrevistas e refinamento de escopo (Substituição de alocação automática por assistida).
  * Elaboração do PRD (MVP) e mapeamento dos casos de uso.
* **Fase 2: Modelagem e Arquitetura (07/09 a 27/09/2026)**
  * Projeto de Banco de Dados Relacional adaptado para *Magic Links* e RBAC.
  * Wireframes responsivos da visão móvel (membro) e desktop (padre/coordenador).
* **Fase 3: Desenvolvimento do Protótipo Funcional MVP (28/09 a 25/10/2026)**
  * Construção da API (Django) com regras de segurança e Frontend Mobile-First (Angular).
  * Integração com mensageria para disparo WhatsApp e gerenciamento assíncrono (Celery/Redis).
  * Desenvolvimento do *grid* de disponibilidade e consolidador para montagem manual da escala.
* **Fase 4: Testes, Validação e Entrega Final (26/10 a 09/11/2026)**
  * Homologação funcional assistida no Santuário Nossa Senhora de Fátima.
  * Submissão do relatório técnico final, artigo acadêmico e apresentação de TCC / Projeto Integrador.