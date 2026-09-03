# PRD — Product Requirements Document
## Paróquia em Rede — Sistema de Gestão de Pastorais

**Versão:** 1.0  
**Data:** Agosto de 2026  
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
   * **Homologação Pastoral de Membros:** aprovação ou reprovação dos cadastros de novos voluntários submetidos pelos coordenadores, garantindo a validação pastoral antes da habilitação para escalas.
   * Aprovação e ajuste final do Calendário de Celebrações mensal.
   * Aprovação, ajuste e homologação final das Escalas Mensais para publicação oficial.
   * Acesso ao Dashboard executivo e relatórios de equilíbrio de participação.

2. **Coordenador de Pastoral (Acesso Administrativo Setorial):**
   * Cadastro e manutenção de dados de membros da sua própria pastoral (incluindo dados de pais/responsáveis legais e consentimento LGPD), que ingressam como pendentes de validação pelo Pároco.
   * Manutenção da grade recorrente de celebrações e parametrização de servidores por tipo de missa.
   * Revisão e ajuste do Calendário Litúrgico gerado automaticamente antes do envio ao Padre.
   * Revisão, edição manual e validação da Escala Prévia gerada automaticamente por rodízio e desempate cronológico.
   * Consulta a relatórios de distribuição de escalas e controle de inativações.

3. **Membro Voluntário / Responsável Legal (Acesso Público Simplificado):**
   * Preenchimento do formulário de disponibilidade mensal via link seguro sem necessidade de senha/login.
   * Recebimento de convocações individuais e lembretes pré-celebração (24h) via WhatsApp.
   * Confirmação formal de ciência da convocação através de link/botão dedicado.
   * Consulta pública e visualização das escalas publicadas em PDF.

4. **Administrador do Sistema (Acesso Técnico e Infraestrutura):**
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

    Sis->>Sis: 1. Disparo temporal: Gera Calendário Mensal a partir da Grade
    Sis->>Coord: 2. Notifica para revisão do Calendário
    Coord->>Sis: 3. Ajusta celebrações/vagas e confirma
    Sis->>Padre: 4. Envia Calendário para homologação
    Padre->>Sis: 5. Aprova Calendário Litúrgico Oficial
    Sis->>Membro: 6. Envia link seguro do Formulário de Disponibilidade via WhatsApp
    Membro->>Sis: 7. Submete disponibilidade mensal
    Sis->>Sis: 8. Encerra prazo e aloca vagas por rodízio (desempate FIFO)
    Sis->>Coord: 9. Disponibiliza Escala Prévia equilibrada (com alerta de vagas restantes)
    Coord->>Sis: 10. Ajusta alocações manuais e valida escala
    Sis->>Padre: 11. Submete escala para aprovação final
    Padre->>Sis: 12. Aprova e homologa Escala Definitiva
    Sis->>Membro: 13. Dispara Convocação Individual via WhatsApp
    Membro->>Sis: 14. Registra Confirmação de Ciência no sistema
    Sis->>Membro: 15. Dispara Aviso de 24h antes de cada celebração
```

---

## 3. Escopo do Projeto

### 3.1 O que será desenvolvido nessa versão (Versão 1.0 — Piloto)
* **Plataforma Web Responsiva:** interface acessível via navegador em desktops, tablets e smartphones (Mobile Web), construída em Angular (TypeScript) e backend em Python/Django com banco PostgreSQL.
* **Módulo de Gestão de Membros e LGPD:** cadastro com suporte a membros menores de idade, registro obrigatório do responsável legal, termo de consentimento formal e fluxo de aprovação pastoral pelo Pároco antes da ativação.
* **Validação de Contato via WhatsApp:** disparo automático de boas-vindas e validação de número após a aprovação do cadastro pelo Pároco, sinalizando contatos com falha de entrega.
* **Módulo de Calendário Litúrgico:** manutenção de grade recorrente, geração automática mensal de missas e fluxo de aprovação Coordenador $\rightarrow$ Pároco.
* **Módulo de Disponibilidade Descomplicado:** envio de link direto com token seguro assinado (*Magic Link* sem senha) e preenchimento ágil, com lembrete automático aos pendentes e encerramento programado.
* **Alocação Equilibrada com Desempate por Ordem de Resposta (FIFO):** preenchimento automático das vagas de cada missa priorizando membros com menor contagem acumulada de escalações (rodízio) e utilizando a ordem cronológica de envio das disponibilidades (FIFO) como critério de desempate, com sinalização destacada de missas com equipe incompleta.
* **Edição e Homologação em Duas Etapas:** flexibilidade total para Coordenador e Pároco realizarem ajustes manuais antes da publicação oficial.
* **Comunicação Automatizada e Confirmação de Ciência:** disparos individuais de convocação, avisos de 24h e registro do status de ciência do membro/pais via WhatsApp.
* **Exportação e Relatórios:** emissão de escala formatada em PDF para impressão e dashboard de acompanhamento gerencial para o Pároco.

### 3.2 Ideias futuras (O que NÃO será desenvolvido nessa versão — Próximo Período)
* **Algoritmo de Sorteio e Otimização Ponderada:** motor de balanceamento estocástico com cálculo de pesos baseado em histórico acumulado de serviço e restrições complexas (adiado para o próximo período).
* **Aplicativo Mobile Nativo/Híbrido em Angular + Ionic:** desenvolvimento de app para lojas (Google Play / App Store) com notificações push nativas (adiado para o próximo período).
* **Extensão às Demais Pastorais:** inclusão das pastorais de Ministros Extraordinários da Eucaristia, Leitores e Pastoral da Música.
* **Módulo de Substituição Automática entre Membros:** fluxo auto-gerenciável de trocas de escala diretamente entre os voluntários via bot interativo.
* **Integração com Solução Oficial Meta WhatsApp Business API:** migração para API oficial paga caso haja aporte orçamentário futuro da paróquia.

---

## 4. Requisitos Funcionais

A especificação funcional a seguir consolida o levantamento de contexto, as entrevistas com a paróquia e os fluxos operacionais de processo.

---

### 4.1 Módulo de Autenticação e Perfis de Acesso

| Identificador | Nome do Requisito | Descrição | Prioridade |
| :--- | :--- | :--- | :--- |
| **RF01** | Autenticação de Usuários Administrativos | O sistema deve permitir o login seguro de Administradores do Sistema, Coordenadores de Pastoral e Pároco por meio de e-mail e senha. | **Alta** |
| **RF02** | Controle de Acesso Baseado em Perfis (RBAC) | O sistema deve restringir o acesso conforme o perfil: <br>• **Coordenador:** visualiza e gerencia membros, calendários e escalas apenas da sua própria pastoral.<br>• **Pároco:** possui visão global de todas as pastorais, com acesso a todos os calendários, escalas e permissão de aprovação final.<br>• **Administrador:** acesso irrestrito às configurações técnicas, logs e gestão de usuários. | **Alta** |
| **RF03** | Recuperação de Senha | O sistema deve permitir que usuários administrativos (Pároco e Coordenadores) solicitem a recuperação de senha via envio de link seguro por e-mail. | **Média** |

---

### 4.2 Módulo de Ciclo de Vida e Gestão do Membro (RF-CVM)

| Identificador | Nome do Requisito | Descrição | Prioridade |
| :--- | :--- | :--- | :--- |
| **RF04** | Cadastro de Novo Membro | O sistema deve permitir ao Coordenador cadastrar voluntários na sua respectiva pastoral, registrando: nome completo, data de nascimento, telefone (WhatsApp) e pastoral vinculada. Ao ser salvo, o cadastro é criado com a situação inicial **"Pendente de Aprovação Pastoral"**, aguardando validação pelo Pároco. | **Alta** |
| **RF05** | Aprovação e Homologação de Membro pelo Pároco | O sistema deve disponibilizar ao Pároco uma área de gestão para visualizar os cadastros de novos membros submetidos pelos coordenadores, permitindo **aprovar** ou **reprovar** formalmente o ingresso. Se aprovado, a situação do membro passa a **"Ativo"** e o sistema dispara o fluxo de validação via WhatsApp; se reprovado, o Pároco deve registrar o motivo, o cadastro é arquivado e a coordenação notificada. Apenas membros aprovados e ativos podem participar dos ciclos de escala. | **Alta** |
| **RF06** | Registro de Responsável Legal e Consentimento LGPD para Menores | O sistema deve exigir o registro obrigatório do nome, telefone (WhatsApp) e vínculo de parentesco do responsável legal quando o membro for menor de idade (essencial para a pastoral dos Coroinhas), registrando o aceite formal do termo de consentimento para tratamento de dados de menores (LGPD, Art. 14), digitalmente via link seguro ou por registro de termo físico arquivado pela coordenação. | **Alta** |
| **RF07** | Boas-Vindas e Validação de Contato via WhatsApp | Após a aprovação do cadastro pelo Pároco, o sistema deve disparar automaticamente uma mensagem de boas-vindas via WhatsApp ao voluntário (com cópia ao responsável legal no caso de menores). O sistema deve monitorar o status de entrega (via webhook): caso a entrega falhe, o cadastro é sinalizado como **"Pendente de correção de contato"**; se entregue com sucesso, o membro fica apto para ser escalado. | **Média** |
| **RF08** | Inativação / Desligamento de Membro | O sistema deve permitir que o Coordenador altere a situação de um membro para "Inativo" em caso de afastamento ou desligamento da pastoral. | **Alta** |
| **RF09** | Remoção de Escalas Futuras e Alerta de Equipe Reduzida | Ao inativar um membro, o sistema deve verificar se ele possui escalações futuras em escalas já publicadas ou em elaboração; em caso afirmativo, deve removê-lo dessas escalas e sinalizar à coordenação que a celebração ficou com **"Equipe reduzida"**. | **Alta** |
| **RF10** | Histórico e Contagem de Participação | O sistema deve registrar e manter atualizada a contagem de vezes que cada membro foi convocado e escalado nas celebrações mensais publicadas. | **Alta** |
| **RF11** | Gestão de Pastorais Piloto | O sistema deve suportar inicialmente as pastorais de **Coroinhas** e **Acólitos**, com arquitetura modular preparada para expansão a outras pastorais do Santuário. | **Alta** |

---

### 4.3 Módulo de Calendário de Celebrações (RF-CC)

| Identificador | Nome do Requisito | Descrição | Prioridade |
| :--- | :--- | :--- | :--- |
| **RF12** | Manutenção da Grade Recorrente de Missas | O sistema deve disponibilizar um cadastro (CRUD) para a grade semanal fixa de missas, registrando dia da semana, horário e quantidade padrão de servidores por celebração. | **Alta** |
| **RF13** | Geração Automática do Calendário Mensal | O sistema deve iniciar automaticamente, em periodicidade configurável ($N$ dias antes do ciclo da escala), o processo de geração das ocorrências de celebrações do mês seguinte a partir da grade recorrente. | **Alta** |
| **RF14** | Cadastro de Celebrações Esporádicas e Solenes | O sistema deve permitir a inclusão de celebrações extraordinárias, festividades ou solenes no calendário do mês (ex.: celebrações da padroeira, semana santa), indicando data, horário e tipo. | **Alta** |
| **RF15** | Sobrescrita de Quantidade de Servidores por Celebração | O sistema deve permitir que a quantidade padrão de servidores seja configurada por tipo de celebração (~2 comum/semanal, ~4 dominical, ~6 solene) e sobrescrita individualmente em celebrações específicas. | **Alta** |
| **RF16** | Notificação e Revisão do Calendário pelo Coordenador | O sistema deve notificar o Coordenador pastoral solicitando a revisão do calendário gerado, permitindo que ele ajuste celebrações e quantidades de membros antes de confirmar. | **Alta** |
| **RF17** | Fluxo de Aprovação do Calendário pelo Pároco | Após a confirmação do Coordenador, o sistema deve submeter o calendário mensal ao Pároco para análise, permitindo que ele realize ajustes e faça a aprovação final. | **Alta** |
| **RF18** | Consolidação e Publicação do Calendário Litúrgico | Após a aprovação do Pároco, o sistema deve consolidar e publicar o calendário definitivo do mês. Caso não haja celebrações cadastradas, o sistema encerra o ciclo; caso haja celebrações, habilita automaticamente o ciclo de escala mensal. | **Alta** |
| **RF19** | Configuração de Meta Mínima de Escalações | O sistema deve permitir que a coordenação de cada pastoral defina e edite um valor mínimo de escalações mensais por membro. Esse parâmetro orienta o algoritmo de alocação no equilíbrio de missas e gera alertas visuais ao coordenador caso membros disponíveis fiquem abaixo da meta. | **Média** |

---

### 4.4 Módulo de Coleta de Disponibilidade (RF-EM)

| Identificador | Nome do Requisito | Descrição | Prioridade |
| :--- | :--- | :--- | :--- |
| **RF20** | Início Automático do Ciclo de Escala Mensal | O sistema deve iniciar automaticamente o ciclo mensal de escala em dia configurável, condicionado à existência de um calendário de celebrações publicado e de membros ativos. | **Alta** |
| **RF21** | Envio do Formulário de Disponibilidade via WhatsApp | O sistema deve enviar automaticamente aos membros ativos (e responsáveis de menores) um link exclusivo para a declaração de disponibilidade de dias e horários para o mês. | **Alta** |
| **RF22** | Preenchimento de Disponibilidade via Link Seguro sem Senha | O membro/responsável deve declarar sua disponibilidade diretamente pelo navegador web a partir de link único temporário com token assinado (*Magic Link*), sem expor identificadores sequenciais nem exigir senha, contendo aviso explícito de que a declaração não equivale a uma convocação confirmada. | **Alta** |
| **RF23** | Lembrete Automático de Prazo de Disponibilidade | O sistema deve disparar lembretes automáticos via WhatsApp, em prazo configurável antes do fechamento, aos membros que ainda não responderam ao formulário. | **Alta** |
| **RF24** | Encerramento Automático do Prazo de Coleta | O sistema deve encerrar automaticamente o recebimento de respostas do formulário de disponibilidade na data e horário configurados. | **Alta** |
| **RF25** | Consolidação Automática das Disponibilidades | Após o encerramento do prazo, o sistema deve consolidar as disponibilidades recebidas, vinculando os membros aptos a cada celebração do calendário com o respectivo timestamp de envio. | **Alta** |

---

### 4.5 Módulo de Geração e Aprovação de Escalas (RF-EM)

| Identificador | Nome do Requisito | Descrição | Prioridade |
| :--- | :--- | :--- | :--- |
| **RF26** | Geração de Escala Prévia com Rodízio e Desempate FIFO | O sistema deve processar as disponibilidades recebidas e gerar a proposta de escala mensal preenchendo as vagas de cada celebração adotando como critério primário a **menor quantidade de vezes que o membro foi escalado no histórico/mês** (assegurando o rodízio e o equilíbrio de serviço) e, como critério de desempate, a **ordem cronológica de envio da disponibilidade (FIFO)**, até que a quantidade necessária de servidores para a missa seja atingida. | **Alta** |
| **RF27** | Sinalização de Missas com Equipe Incompleta / Vagas Abertas | O sistema deve verificar se todas as celebrações atingiram o número mínimo de servidores exigido e sinalizar destacadamente na interface as missas que ficaram com **equipe incompleta**, permitindo ação rápida da coordenação. | **Alta** |
| **RF28** | Edição Manual da Escala Prévia pelo Coordenador | O sistema deve permitir que o Coordenador analise e ajuste a escala prévia gerada (adicionando voluntários nas vagas remanescentes, removendo ou substituindo membros) antes de aprová-la. | **Alta** |
| **RF29** | Prevenção de Conflito de Escalação Multipastoral | O algoritmo deve garantir por integridade de dados (mesmo CPF ou telefone) que um mesmo membro não seja alocado simultaneamente em duas celebrações que ocorram no mesmo horário por pastorais distintas (regra arquitetural preparada para acolher futuras pastorais de Leitores e Ministros). | **Média** |
| **RF30** | Fluxo de Validação da Escala pelo Coordenador | O sistema deve registrar a validação da escala pelo Coordenador e encaminhá-la automaticamente ao Pároco para análise e homologação definitiva. | **Alta** |
| **RF31** | Aprovação e Publicação da Escala Definitiva pelo Pároco | O sistema deve permitir que o Pároco revise a escala, faça ajustes se necessário, aprove a versão definitiva e registre a publicação oficial da escala mensal. | **Alta** |
| **RF32** | Atualização do Histórico de Participação | Após a publicação da escala definitiva, o sistema deve atualizar automaticamente a contagem de convocações no histórico de cada membro escalado. | **Alta** |
| **RF33** | Exportação e Formatação da Escala em PDF | O sistema deve gerar a escala consolidada em formato PDF padronizado para impressão e divulgação comunitária, exibindo data, horário, tipo de celebração e nomes dos escalados. | **Alta** |

---

### 4.6 Módulo de Convocação, Aviso e Confirmação de Ciência (RF-AV / WhatsApp)

| Identificador | Nome do Requisito | Descrição | Prioridade |
| :--- | :--- | :--- | :--- |
| **RF34** | Envio de Convocação Individual pós-Publicação | O sistema deve notificar cada membro individualmente via WhatsApp (com cópia ao responsável legal no caso de coroinhas menores) detalhando todas as missas em que foi escalado no mês. | **Alta** |
| **RF35** | Disparo de Aviso Automático Pré-Celebração (24h) | O sistema deve disparar automaticamente aos membros escalados um aviso de lembrete em prazo configurável (padrão 24h) antes do horário da celebração. | **Alta** |
| **RF36** | Verificação de Validade da Escalação antes do Envio | Antes de disparar qualquer aviso, o sistema deve validar se a celebração e a escalação do membro permanecem ativas, cancelando o envio caso tenham sido alteradas ou canceladas. | **Alta** |
| **RF37** | Consulta Individual de Escalas pelo Membro | O sistema deve permitir que o membro consulte a qualquer momento as celebrações em que está escalado a partir de link seguro exclusivo recebido nas mensagens de WhatsApp. | **Alta** |
| **RF38** | Mensagens de Cortesia (Boas-Vindas e Aniversários) | O sistema deve permitir o envio automatizado de mensagens de felicitação na data de aniversário dos membros cadastrados via WhatsApp. | **Baixa** |

---

### 4.7 Módulo de Relatórios e Informações de Gestão

| Identificador | Nome do Requisito | Descrição | Prioridade |
| :--- | :--- | :--- | :--- |
| **RF39** | Relatório de Distribuição de Serviços e Participação | O sistema deve gerar relatórios e gráficos demonstrando o número de convocações de cada membro no período, permitindo avaliar a assiduidade e a frequência dos voluntários. | **Média** |
| **RF40** | Painel de Controle (Dashboard) Geral do Pároco | O sistema deve disponibilizar ao Pároco um painel executivo com a visão consolidada de todas as pastorais: status dos cadastros pendentes de aprovação, calendários mensais, escalas em aprovação e índices de confirmação de ciência. | **Média** |

---

## 5. Requisitos Não Funcionais

Os requisitos não funcionais estabelecem os critérios de qualidade técnica, segurança, desempenho e restrições arquiteturais:

### 5.1 Usabilidade e Acessibilidade

| Identificador | Nome do Requisito | Descrição |
| :--- | :--- | :--- |
| **RNF01** | Interface Responsiva (Mobile-First) | O sistema web deve ser totalmente responsivo e otimizado para dispositivos móveis (smartphones) e desktops, assegurando usabilidade fluida no preenchimento do formulário de disponibilidade e confirmação de ciência pelos membros e pais. |
| **RNF02** | Simplicidade e Agilidade de Uso | Os formulários de preenchimento pelos voluntários devem ser simplificados (máximo de 3 etapas), com instruções claras e sem exigir download de aplicativos ou realização de cadastros prévios com senha. |

---

### 5.2 Desempenho e Escalabilidade

| Identificador | Nome do Requisito | Descrição |
| :--- | :--- | :--- |
| **RNF03** | Tempo de Resposta da Aplicação | As requisições convencionais da API e renderização de telas administrativas devem responder em tempo médio inferior a 2 segundos em condições normais de rede. |
| **RNF04** | Desempenho da Geração de Calendários e Escalas | Os algoritmos de geração automática do calendário litúrgico e de alocação equilibrada de vagas da escala mensal prévia (rodízio com desempate FIFO) devem processar o resultado em no máximo 3 segundos. |

---

### 5.3 Segurança, Privacidade e LGPD

| Identificador | Nome do Requisito | Descrição |
| :--- | :--- | :--- |
| **RNF05** | Conformidade com a LGPD e Proteção a Menores | O sistema deve coletar e armazenar estritamente os dados necessários para a organização pastoral, com registro de consentimento dos responsáveis legais para os membros menores de idade (Coroinhas). |
| **RNF06** | Segurança na Comunicação e Autenticação | Toda a comunicação web deve trafegar sob protocolo criptografado HTTPS/TLS. As credenciais de acesso devem ser protegidas por hash criptográfico seguro (ex.: PBKDF2/bcrypt) e as requisições autenticadas via JSON Web Tokens (JWT). Os acessos públicos sem senha (declaração de disponibilidade e consulta) devem utilizar tokens seguros e assinados (*Magic Links*) de uso temporário e escopo restrito, sem exposição de IDs sequenciais (prevenindo IDOR). |
| **RNF07** | Isolamento de Dados por Pastoral | A camada de regras de negócio deve garantir o isolamento estrito de dados entre coordenações, impedindo que um coordenador edite membros e escalas de pastorais alheias. |

---

### 5.4 Confiabilidade e Tolerância a Falhas

| Identificador | Nome do Requisito | Descrição |
| :--- | :--- | :--- |
| **RNF08** | Processamento Assíncrono de Mensagens e Rotinas | As rotinas temporais (geração de calendário, encerramento de formulários, disparos de 24h e envios via WhatsApp) devem ser gerenciadas por filas de execução assíncrona em background (ex.: Celery/Redis). |
| **RNF09** | Resiliência e Fila de Retentativas no WhatsApp | O sistema deve implementar política de retentativas automáticas (retries) com backoff exponencial e log detalhado para falhas de entrega de mensagens no WhatsApp, prevendo tolerância a instabilidades da API. |

---

### 5.5 Arquitetura, Tecnologias e Infraestrutura

| Identificador | Nome do Requisito | Descrição |
| :--- | :--- | :--- |
| **RNF10** | Tecnologias do Ecossistema | O sistema deve ser desenvolvido com Backend em **Python / Django (Django REST Framework)**, Frontend em **Angular (TypeScript)** e Banco de Dados Relacional **PostgreSQL**. |
| **RNF11** | Compatibilidade de Hospedagem em Baixo Custo | A arquitetura da aplicação deve ser projetada com foco em baixo consumo de recursos, permitindo execução estável em infraestrutura cloud gratuita ou de baixo custo (ex.: Oracle Cloud Free Tier ou VPS de baixo consumo). |
| **RNF12** | Extensibilidade e Modularidade | O modelo de dados e a camada de serviços devem ser desacoplados e modulares, permitindo a adição de novas pastorais (Leitores, Ministros, Pastoral da Música) sem demandar refatoração do núcleo do sistema. |

---

## 6. Matriz de Riscos e Mitigações

| Risco Identificado | Probabilidade | Impacto | Severidade | Estratégia de Mitigação |
| :--- | :---: | :---: | :---: | :--- |
| **R01 — Instabilidade ou bloqueio da API não oficial do WhatsApp** | Alta | Alto | **Crítico** | Utilização de número exclusivo da paróquia, controle rigoroso de cadência de envio (*rate limit* com pausas entre mensagens), fila assíncrona com retentativas e disponibilização de link web como contingência. |
| **R02 — Tratamento de dados de menores de idade (LGPD)** | Média | Alto | **Alto** | Coleta formal de termo de consentimento dos pais/responsáveis legais no ato do cadastro, comunicação direcionada também aos pais e armazenamento de dados estritamente necessários. |
| **R03 — Prazo reduzido de vigência acadêmica (14 semanas)** | Média | Alto | **Alto** | Delimitação estrita do escopo ao piloto (Coroinhas e Acólitos), alocação de escalas por rodízio equilibrado com desempate FIFO e entregas em sprints quinzenais estruturadas. |
| **R04 — Baixa adesão ou resistência inicial dos voluntários/pais** | Média | Médio | **Médio** | Formulário de disponibilidade ultra-simplificado e sem login; mensagens claras com botões diretos de confirmação no WhatsApp. |
| **R05 — Indisponibilidade de infraestrutura cloud gratuita** | Baixa | Médio | **Médio** | Uso de contêineres Docker e configuração flexível para fácil migração entre provedores (Oracle Cloud, VPS econômica ou servidor local na paróquia). |
| **R06 — Inconsistência de respostas no formulário** | Baixa | Alto | **Médio** | Bloqueio automático de concorrência e validação no backend que impede escalação de voluntários em horários colidentes. |

---

## 7. Integrações e Dependências Técnicas

```mermaid
graph LR
    subgraph Frontend
        Angular["Angular 17+ (SPA/PWA)<br/>TypeScript + TailwindCSS"]
    end

    subgraph Backend
        Django["Django REST Framework<br/>Python 3.11+"]
        Celery["Celery Worker & Beat<br/>(Rotinas Temporais & Filas)"]
    end

    subgraph Armazenamento
        Postgres[(PostgreSQL 16+)]
        Redis[(Redis 7+ - Cache & Broker)]
    end

    subgraph Servicos_Externos
        WppAPI["Gateway WhatsApp<br/>(Evolution API / Baileys)"]
        SMTP["Servidor SMTP<br/>(E-mail Transacional)"]
    end

    Angular -->|HTTPS / REST API + JWT| Django
    Django --> Postgres
    Django -->|Tarefas em Background| Redis
    Celery -->|Consome Filas| Redis
    Celery -->|Disparos de Mensagens| WppAPI
    Django -->|Recuperação de Senha| SMTP
```

### 7.1 Gateway de Integração com WhatsApp
* **Tecnologia Adotada:** Gateway de mensageria via API HTTP REST / WebSockets (ex.: *Evolution API* ou biblioteca *Baileys*).
* **Fluxo de Conexão:** Conexão via escaneamento de QR Code com número de telefone institucional da paróquia.
* **Comunicação Ativa e Passiva:**
  * *Disparos Ativos:* Envio de links de disponibilidade, convocações pós-publicação e lembretes de 24h via endpoints REST.
  * *Webhooks Passivos:* Recepção de confirmações de entrega, leitura e respostas interativas dos usuários.

### 7.2 Fila de Tarefas Assíncronas e Agendador Temporal
* **Broker & Cache:** Redis 7+ para armazenamento volátil de sessões e gerenciamento de filas de mensageria.
* **Worker & Scheduler:** Celery + Celery Beat para execução periódica de rotinas de background:
  * Geração mensal agendada do Calendário Litúrgico ($N$ dias antes do ciclo).
  * Disparos agendados de lembretes aos pendentes e fechamento automático de formulários.
  * Disparos diários de avisos de 24h pré-celebrações com verificação de integridade.

### 7.3 Serviço de E-mail Transacional
* **Finalidade:** Envio exclusivo de e-mails para recuperação de senha dos usuários com login (Pároco e Coordenadores).
* **Protocolo:** Integração SMTP segura (TLS/SSL) através das bibliotecas nativas do Django.

### 7.4 Infraestrutura e Ambiente de Hospedagem
* **Hospedagem Piloto:** Máquina Virtual (VM) Linux Ubuntu Server 22.04 LTS em nuvem (Oracle Cloud Infrastructure Free Tier / VPS enxuta).
* **Servidor Web e Proxy Reverso:** Nginx gerenciando certificados SSL gratuitos (Let's Encrypt / Certbot) e direcionando requisições ao Gunicorn (WSGI) e Angular.

---

## 8. Critérios de Aceitação e Plano de Lançamento

### 8.1 Critérios de Aceitação Globais (Definition of Done — DoD)
Para que uma funcionalidade seja considerada pronta e homologada, ela deve atender aos seguintes critérios:
1. **Homologação Pastoral Prévia de Membros:** Nenhum membro pode ser escalado ou receber formulário de disponibilidade sem que seu cadastro tenha sido previamente homologado e aprovado pelo Pároco.
2. **Conformidade de Alocação:** Toda vaga preenchida na proposta de escala deve corresponder estritamente a um registro afirmativo de disponibilidade submetido pelo membro para aquela celebração.
3. **Respeito ao Rodízio e à Ordem Cronológica:** A alocação automática de vagas deve priorizar voluntários com menor contagem acumulada de escalações no período (equilíbrio pastoral) e adotar a ordem temporal de envio das respostas (FIFO) como critério de desempate.
4. **Ausência de Conflito de Horário:** Nenhum membro pode ser escalado simultaneamente em duas celebrações que ocorram no mesmo horário.
5. **Dupla Aprovação Mandatória da Escala:** Nenhuma escala pode ser divulgada ou disparada aos membros sem antes obter a validação formal do Coordenador e a aprovação definitiva do Pároco.
6. **Privacidade e LGPD:** As mensagens destinadas a voluntários menores de idade devem ser obrigatoriamente replicadas/direcionadas ao número do responsável cadastrado, com registro de consentimento formal.
7. **Responsividade e Segurança Garantidas:** O formulário de disponibilidade e as telas de consulta devem ser 100% utilizáveis em telas mobile de até 360px de largura sem distorção e acessadas via tokens seguros com tempo de expiração (*Magic Links*).

### 8.2 Estratégia de Testes e Homologação
* **Testes Automatizados Unitários e de Integração:** Cobertura de testes no Django para as regras de validação de datas, alocação FIFO, remoção em cascata de membros inativos e isolamento de permissões (RBAC).
* **Testes de Homologação com Usuários Reais:** Condução de sessões de teste assistidas com o Pároco e os Coordenadores de Coroinhas e Acólitos do Santuário Nossa Senhora de Fátima.

### 8.3 Plano de Lançamento Piloto
* **Semana 1:** Cadastro de voluntários pelos coordenadores, homologação dos membros pelo Pároco e parametrização das grades recorrentes.
* **Semana 2:** Disparo do primeiro ciclo de coleta de disponibilidade via WhatsApp com formulário web seguro sem login.
* **Semana 3:** Geração da escala piloto equilibrada (rodízio e desempate FIFO), revisão pelos coordenadores e homologação pelo Pároco.
* **Semana 4:** Disparo das convocações individuais, acompanhamento das taxas de confirmação de ciência e disparos de lembretes 24h.

---

## 9. Métricas de Sucesso (KPIs)

O sucesso do produto será medido através dos seguintes indicadores-chave de desempenho:

```
+-------------------------------------------------------------------------------+
|                             METRICAS DE SUCESSO                               |
+------------------------------------+-------------------+----------------------+
| Indicador (KPI)                    | Situação Atual    | Meta com o Sistema   |
+------------------------------------+-------------------+----------------------+
| Tempo de montagem da escala        | ~12h / mês        | < 1 hora / mês       |
| Tempo de coleta de disponibilidade | 5 a 7 dias        | < 5 dias             |
| Taxa de confirmação de ciência     | Não mensurada     | >= 85% em até 48h    |
| Erros de sobreposição / conflitos  | Ocorrem           | 0% (Eliminação total)|
| Esquecimento de escalas            | Frequente         | Redução de >= 70%    |
+------------------------------------+-------------------+----------------------+
```

1. **Redução Drástica do Esforço Manual:** Reduzir o tempo de elaboração da escala de 12 horas mensais para menos de 1 hora por pastoral.
2. **Velocidade de Adesão:** Atingir $\ge 80\%$ das respostas de disponibilidade nos primeiros 5 dias após o envio do link.
3. **Engajamento e Confirmação de Ciência:** Obter no mínimo $85\%$ de confirmações de ciência registradas no sistema antes das celebrações.
4. **Precisão e Confiabilidade:** Eliminação completa ($0\%$) de convocações com horários conflitantes ou em dias que o membro não declarou disponibilidade.

---

## 10. Cronograma e Marcos de Entrega

O cronograma do projeto está organizado em 4 fases sequenciais durante o segundo semestre letivo de 2026:

```
+-----------------------------------------------------------------------------------------+
|                                  CRONOGRAMA DO PROJETO                                  |
+--------+------------------------------------+-------------------+-----------------------+
| Fase   | Descrição                          | Período           | Principais Entregas   |
+--------+------------------------------------+-------------------+-----------------------+
| Fase 1 | Iniciação e Requisitos             | 03/08 a 06/09/2026| PRD, BPMN, Casos Uso  |
| Fase 2 | Modelagem e Arquitetura            | 07/09 a 27/09/2026| DER, Wireframes, REST |
| Fase 3 | Desenvolvimento do Protótipo (MVP) | 28/09 a 25/10/2026| Django, Angular, Wpp  |
| Fase 4 | Testes, Validação e Entrega        | 26/10 a 09/11/2026| Homologação e Artigo  |
+--------+------------------------------------+-------------------+-----------------------+
```

* **Fase 1: Iniciação, Contextualização e Levantamento de Requisitos (03/08 a 06/09/2026)**
  * Entrevistas com stakeholders do Santuário Nossa Senhora de Fátima.
  * Elaboração do Documento de Requisitos de Produto (PRD) e especificação de regras de negócio.
  * Mapeamento dos 4 processos em diagramas BPMN.

* **Fase 2: Modelagem e Projeto do Sistema (07/09 a 27/09/2026)**
  * Projeto de Banco de Dados Relacional (MER/DER) no PostgreSQL.
  * Diagramas de Classes, Casos de Uso e Arquitetura de APIs RESTful.
  * Construção de protótipos de baixa e alta fidelidade (Wireframes responsivos).

* **Fase 3: Desenvolvimento do Protótipo Funcional (28/09 a 25/10/2026)**
  * Implementação da API Backend em Python/Django com autenticação JWT e controle de acesso RBAC.
  * Implementação do Frontend em Angular com design responsivo *mobile-first*.
  * Integração com Gateway de WhatsApp e configuração de filas assíncronas com Celery/Redis.
  * Implementação da rotina de alocação com rodízio equilibrado e desempate por ordem de resposta (FIFO) e exportação em PDF.

* **Fase 4: Testes, Validação e Entrega Final (26/10 a 09/11/2026)**
  * Execução dos testes com os coordenadores e pároco das pastorais de Coroinhas e Acólitos.
  * Ajustes finais de usabilidade e performance.
  * Elaboração do relatório técnico final, artigo acadêmico e apresentação do Projeto Integrador.