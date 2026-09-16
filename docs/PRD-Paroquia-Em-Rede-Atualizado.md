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

### RF 1 - Gerenciar Usuários
| Identificador | Nome do Caso de Uso | Descrição |
| :--- | :--- | :--- |
| **U.C 1.1** | Cadastrar Usuários | O sistema deve permitir que somente admins e coordenadores cadastrem novos membros |
| **U.C 1.2** | Aprovar Cadastro de Usuários | O sistema deve permitir que o pároco aprove o cadastro de usuários realizado pelos coordenadores da pastoral |
| **U.C 1.3** | Editar Usuários | O sistema deve permitir que admins e coordenadores editem os dados de usuários |
| **U.C 1.4** | Visualizar Usuários | O sistema deve permitir que somente o pároco e coordenadores visualizem todos os usuários |
| **U.C 1.5** | Desativar Usuários | O sistema deve permitir que coordenadores desativem usuários e membros |

### RF 2 - Gerenciar Perfis de Acesso
| Identificador | Nome do Caso de Uso | Descrição |
| :--- | :--- | :--- |
| **U.C 2.1** | Promover Perfil | O sistema deve permitir que o pároco promova usuários comuns a coordenadores |
| **U.C 2.2** | Rebaixar Perfil | O sistema deve permitir que o pároco rebaixe coordenadores a usuários comuns |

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
| **U.C 4.1** | Cadastrar Missas Automaticamente | O sistema deve cadastrar missas automaticamente, seguindo o calendário de celebrações da paróquia
| **U.C 4.2** | Cadastrar Missas Manualmente | O sistema deve permitir que o pároco cadastre novas missas, conforme sentir necessidade
| **U.C 4.3** | Editar Missas | O sistema deve permitir que o pároco edite as missas cadastradas pelo sistema
| **U.C 4.4** | Visualizar Missas | O sistema deve permitir que todos os usuários visualizem as missas publicadas |
| **U.C 4.5** | Excluir Missas | O sistema deve permitir que somente o pároco e coordenadores excluam missas

### RF 5 - Gerenciar Escalas
| Identificador | Nome do Caso de Uso | Descrição |
| :--- | :--- | :--- |
| **U.C 5.1** | Cadastrar Escalas | O sistema deve permitir que coordenadores criem as escalas do mês para que membros possam servir nas missas cadastradas |
| **U.C 5.2** | Status de Escalas | O sistema deve permitir que escalas com o status *'rascunho'* recebam a disponibilidade dos membros. Escalas com o status *'publicada'* não devem sofrer alterações para as missas já cadastradas, apenas missas cadastradas esporadicamente |
| **U.C 5.3** | Visualizar Escalas | O sistema deve permitir que todos os usuários visualizem a escala |
| **U.C 5.4** | Excluir Escalas | O sistema deve permitir que somente o pároco e coordenadores excluam escalas |

### RF 6 - Gerenciar Disponibilidades
| Identificador | Nome do Caso de Uso | Descrição |
| :--- | :--- | :--- |
| **U.C 6.1** | Enviar Disponibilidades | O sistema deve permitir que membros enviem a disponibilidade para servirem nas missas, via formulário |
| **U.C 6.2** | Receber Disponibilidades | O sistema deve receber as respostas dos membros e permitir que os coordenadores escalem eles nas missas se prontificarem |
| **U.C 6.3** | Escalar à Força | O sistema deve permitir que o pároco e coordenadores vinculem um membro a uma missa à força, uma vez que esse membro não colocou sua disponibilidade para servir naquela missa |
| **U.C 6.4** | Editar Disponibilidades | O sistema deve permitir que membros editem sua resposta do formulário por até 5 dias, representando o período de recolhimento de disponibilidades |

### RF 7 - Gerenciar Notificações
| Identificador | Nome do Caso de Uso | Descrição |
| :--- | :--- | :--- |
| **U.C 7.1** | Enviar Notificações | O sistema deve enviar notificações aos membros para coletar a disponibilidade e relembrar de servir no dia anterior à missa que ocorrerá | 
| **U.C 7.2** | Receber Notificações | O sistema deve permitir que usuários recebam as notificações via WhatsApp |

### RF 8 - Gerenciar Relatórios
| Identificador | Nome do Caso De Uso | Descrição |
| :--- | :--- | :--- |
| **U.C 8.1** | Criar Relatórios | O sistema deve criar relatórios da quantidade de membros, os que mais e menos servem no mês | 
| **U.C 8.2** | Visualizar Relatórios | O sistema deve permitir que o pároco e coordenadores visualizem os relátorios criados |

---