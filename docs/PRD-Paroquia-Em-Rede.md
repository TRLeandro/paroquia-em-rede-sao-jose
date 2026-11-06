# PRD: Product Requirements Document
## Paróquia em Rede: Sistema de Gestão de Pastorais

**Versão:** 2.0 (atualizada para o sistema implementado)  
**Data:** Novembro de 2026  
**Status:** MVP implementado e em produção (piloto)  
**Autores:** Davi R. Suassuna, Guilherme B. de S. Maia, José Guilherme S. Lira, Leandro T. Rosendo, Rhuan Honorato  
**Instituição:** UNITINS, Universidade Estadual do Tocantins  
**Curso:** Sistemas de Informação  
**Disciplina:** Projeto Integrador  

> A versão 1.1 (setembro de 2026) registrava o planejamento original. Esta versão descreve o sistema como ele foi implementado. A visão técnica e as pendências ficam em [CONTEXTO_PROJETO.md](CONTEXTO_PROJETO.md); as regras detalhadas ficam em [REGRAS_NEGOCIO.md](REGRAS_NEGOCIO.md). Referências técnicas: [diagrama de classes](diagramas/administrativo.plantuml), [contratos da API](contracts/) e [casos de uso](casos-de-uso/).

---

## 1. Visão Geral do Produto

### 1.1 Contexto Atual
O Santuário Nossa Senhora de Fátima mantém ativas as Pastorais dos Coroinhas e dos Acólitos, cujos membros servem diretamente ao altar durante as celebrações litúrgicas. O grupo conta com cerca de 30 coroinhas e 20 acólitos, atendendo a aproximadamente 9 celebrações por semana.

Antes do sistema, a escala mensal era feita manualmente pelos coordenadores de cada pastoral: coleta de disponibilidade por formulários genéricos, análise manual e seleção dos membros para cada missa. O trabalho consumia cerca de 12 horas mensais por pastoral (24 horas de esforço voluntário). Depois de montada, a escala virava PDF e era divulgada nos grupos de WhatsApp, sem registro estruturado e com lembretes manuais repetidos ao longo do mês.

### 1.2 O Problema
* **Alto consumo de tempo operacional:** cerca de 24 horas mensais dedicadas à montagem e à cobrança manual de escalas.
* **Suscetibilidade a falhas humanas:** datas incorretas e alocação em dias sem disponibilidade informada.
* **Comunicação descentralizada:** avisos manuais e repetitivos, sem confirmação estruturada.
* **Dados pessoais sem padronização:** informações de menores de idade tratadas sem consentimento formal dos responsáveis.

### 1.3 Solução Implementada
O **Paróquia em Rede** é uma plataforma web responsiva que informatiza o ciclo mensal das escalas litúrgicas: cadastro de membros com LGPD, calendário de missas com o calendário litúrgico do ano, coleta de disponibilidade por link sem senha (*Magic Link*), escala prévia automática por rodízio, revisão pelo coordenador, publicação pelo pároco e comunicação automática pelo WhatsApp (PDF individual, lembrete da véspera e convocação de última hora).

A solução é extensível: as pastorais são genéricas e novas pastorais aparecem da mesma forma. **Coroinhas** e **Acólitos** são as pastorais do piloto.

---

## 2. Stakeholders e Usuários

### 2.1 Matriz de Stakeholders

| Stakeholder | Papel no Projeto | Interesse Principal |
| :--- | :--- | :--- |
| **Pároco (Padre)** | Autoridade pastoral e validador final | Visão de todas as pastorais, homologar cadastros e o calendário de missas, publicar as escalas. |
| **Coordenadores de Pastoral** | Gestores operacionais | Reduzir o tempo de montagem da escala, cadastrar membros e acompanhar a própria pastoral. |
| **Membros Voluntários (Acólitos e Coroinhas)** | Servidores | Informar disponibilidade pelo celular e receber a escala e os lembretes no WhatsApp. |
| **Pais e Responsáveis Legais** | Representantes legais de menores | Receber as mensagens dos filhos e aceitar o termo LGPD. |
| **Equipe de Desenvolvimento UNITINS** | Autores | Conceber, implementar e validar o sistema na disciplina de Projeto Integrador. |

### 2.2 Perfis de Usuário e Permissões (RBAC)

```mermaid
graph TD
    Admin["Administrador<br/>(pode tudo; não participa das pastorais)"]
    Padre["Pároco<br/>(todas as pastorais)"]
    Coord["Coordenador<br/>(só a própria pastoral)"]
    Membro["Membro / Responsável<br/>(sem login; links do WhatsApp)"]

    Admin --> Padre
    Padre --> Coord
    Coord --> Membro
```

Regra geral: **o que o perfil não pode usar não aparece para ele** (telas somem do menu e ações somem da tela). O servidor valida cada ação de novo.

1. **Administrador:**
   * Pode executar todas as funcionalidades do sistema.
   * Exclusivo: importar o calendário litúrgico, cadastrar funções nas missas, editar as mensagens do WhatsApp, revogar consentimento LGPD e reconectar o WhatsApp do sistema.
   * Não participa das pastorais, não pode ser promovido a Coordenador e é isento do aceite LGPD.

2. **Pároco:**
   * Vê e opera todas as pastorais, filtrando por pastoral dentro de cada tela.
   * Cadastra membros (já entram aprovados), homologa os cadastros feitos pelos coordenadores, desativa, desliga e reativa membros.
   * Promove e rebaixa coordenadores (pop-up Perfis de acesso, em Membros).
   * Monta o calendário de missas (horários semanais, geração, missa avulsa, celebração de cada missa) e o homologa.
   * Abre a coleta, monta a escala e publica (direto da montagem ou depois do envio do Coordenador).
   * Convoca para missa de última hora e acompanha as ciências.
   * Aceita o termo LGPD no primeiro acesso.

3. **Coordenador de Pastoral:**
   * Só a própria pastoral: cadastra membros (vão para homologação), edita, envia aviso e reenvia o link LGPD.
   * Gera a escala prévia, ajusta escalados e funções, e envia a escala ao Pároco.
   * Não vê a área de Missas, não publica, não desativa membros e não gerencia perfis.
   * Aceita o termo LGPD no primeiro acesso.

4. **Membro Voluntário / Responsável Legal:**
   * Não tem login. Usa os links recebidos no WhatsApp: disponibilidade (`/d/`), ciência da última hora (`/c/`) e termo LGPD (`/l/`).
   * Recebe o PDF individual da escala publicada e o lembrete da véspera.
   * Para menores de 18 anos, todas as mensagens vão ao telefone do responsável legal.

### 2.3 Jornada do Ciclo Mensal

```mermaid
sequenceDiagram
    autonumber
    participant Sis as Sistema
    participant Padre as Pároco / Admin
    participant Coord as Coordenador
    participant Membro as Membro / Responsável (WhatsApp)

    Padre->>Sis: 1. Gera as missas do mês a partir dos horários semanais (nome e cor vêm do calendário litúrgico)
    Padre->>Sis: 2. Ajusta missas avulsas e homologa o calendário do mês
    Padre->>Sis: 3. Abre a coleta e define o prazo
    Sis->>Membro: 4. Envia o link de disponibilidade no privado
    Membro->>Sis: 5. Marca as missas em que pode servir (editável até o prazo)
    Sis->>Sis: 6. No fim do prazo, passa a escala para montagem
    Coord->>Sis: 7. Gera a prévia (rodízio, desempate FIFO), ajusta escalados e funções
    Coord->>Sis: 8. Envia a escala ao Pároco
    Padre->>Sis: 9. Revisa e publica (ou monta e publica direto)
    Sis->>Membro: 10. Envia o PDF individual com as missas do membro
    Sis->>Membro: 11. Envia o lembrete na véspera de cada missa
    Padre->>Sis: 12. Se preciso, cria missa de última hora e convoca
    Membro->>Sis: 13. Confirma ciência da convocação de última hora
```

---

## 3. Escopo do Projeto

### 3.1 O que foi entregue (Versão 1.0, piloto)
* **Plataforma web responsiva:** Angular 22 (standalone, zoneless) com Tailwind e Angular Material; backend Django REST com PostgreSQL 16, Celery e Redis. Funciona de 360px ao desktop, sem rolagem horizontal.
* **Login seguro:** e-mail e senha com segundo fator por código enviado ao e-mail; sessão com renovação e cancelamento no servidor ao sair.
* **Membros e LGPD:** cadastro com responsável legal para menores; homologação dos cadastros do Coordenador; aceite do termo por link (membro ou responsável) ou no primeiro acesso (Pároco e Coordenador); desativar, desligar com anonimização em 90 dias, reativar e revogar consentimento.
* **Perfis de acesso:** promoção e rebaixamento de coordenadores em pop-up na tela de Membros.
* **Calendário de missas:** horários semanais, "Gerar missas do mês", missa avulsa, homologação do calendário e exclusão das missas do mês.
* **Calendário litúrgico:** importação do `.ics` do ano pelo Administrador; celebração padrão de cada dia na grade; escolha da celebração por missa (título e cor travados) ou missa personalizada.
* **Disponibilidade por Magic Link:** formulário mobile-first, editável até o prazo definido ao abrir a coleta.
* **Escala:** prévia automática por rodízio (quem serviu menos primeiro) com desempate pela ordem de resposta (FIFO) ou só FIFO; escalação manual (mesmo acima das vagas) e função de cada servidor.
* **Aprovação:** Coordenador monta e envia; Pároco ou Admin publicam.
* **WhatsApp (Evolution API):** link de disponibilidade, PDF individual da escala, lembrete da véspera, convocação de última hora com confirmação de ciência e link do termo LGPD; textos editáveis; vigilância da conexão com alerta por e-mail.
* **Painel geral e PDF:** ciclo da escala, próximas celebrações, pastorais e notificações; PDF da escala no formato da escala impressa da paróquia, com a cor litúrgica de cada missa.
* **Hospedagem:** API em Docker Compose numa VM do Azure (Caddy, gunicorn, Celery, Redis, Evolution), PostgreSQL gerenciado no Azure e frontend no Cloudflare Pages.

### 3.2 Fora desta versão
* **Relatórios de assiduidade e gráficos de quem mais serviu** (o painel geral cobre o acompanhamento do mês).
* **Tela pública "Minhas escalas"** (a escala vai individualmente em PDF).
* **Mínimo de escalações por membro, boas-vindas e mensagem de aniversário.**
* **Contabilização de faltas, substituições e trocas entre membros.**
* **Reabrir um calendário preservando suas missas.** Excluir todas as missas reinicia o mês em elaboração.
* **Algoritmo de sorteio ou otimização ponderada.**
* **Aplicativo nativo** e **API oficial do WhatsApp (Meta)**.
* **Extensão a outras pastorais** (o sistema já suporta; depende da decisão da paróquia).

---

## 4. Requisitos Funcionais

Cada caso de uso está detalhado em [`casos-de-uso/`](casos-de-uso/).

### RF 1 - Gerenciar Membros
| Identificador | Nome do Caso de Uso | Descrição |
| :--- | :--- | :--- |
| **U.C 1.1** | Cadastrar Membros | Administrador, Pároco e Coordenador (só na própria pastoral) cadastram membros; os do Coordenador vão para homologação |
| **U.C 1.2** | Homologar Cadastro de Membros | Pároco e Administrador aprovam ou recusam os cadastros pendentes |
| **U.C 1.3** | Editar Membros | Administrador, Pároco e Coordenador da pastoral editam os dados |
| **U.C 1.4** | Visualizar Membros | Lista com Membro, Idade, Pastoral e Situação; clicar na linha abre o perfil |
| **U.C 1.5** | Desativar, Desligar e Reativar Membros | Pároco e Administrador; desligar agenda a anonimização para 90 dias |
| **U.C 1.6** | Enviar Aviso a Membro | Aviso individual pelo WhatsApp (menor: ao responsável) |
| **U.C 1.7** | Aceitar o Termo LGPD | Membro ou responsável pelo link; Pároco e Coordenador no primeiro acesso; Administrador isento |
| **U.C 1.8** | Revogar Consentimento | Só o Administrador; anonimiza na hora |

### RF 2 - Gerenciar Perfis de Acesso
| Identificador | Nome do Caso de Uso | Descrição |
| :--- | :--- | :--- |
| **U.C 2.1** | Promover a Coordenador | Pároco ou Administrador; Pároco e Administrador não são promovíveis |
| **U.C 2.2** | Rebaixar Coordenador | Retira a coordenação; sem outro perfil, a conta de acesso é apagada |

### RF 3 - Gerenciar o Calendário do Mês
| Identificador | Nome do Caso de Uso | Descrição |
| :--- | :--- | :--- |
| **U.C 3.1** | Abrir o Calendário do Mês | Um calendário por mês, criado por Pároco ou Administrador |
| **U.C 3.2** | Homologar o Calendário do Mês | Depois de criar as missas; trava o calendário para as escalas |
| **U.C 3.3** | Visualizar o Calendário do Mês | Grade com missas e a celebração litúrgica de cada dia |
| **U.C 3.4** | Excluir as Missas do Mês | Apaga missas, escalas e disponibilidades do mês |

### RF 4 - Gerenciar Missas
| Identificador | Nome do Caso de Uso | Descrição |
| :--- | :--- | :--- |
| **U.C 4.1** | Gerar as Missas do Mês | A partir dos horários semanais, com nome e cor da celebração padrão do dia |
| **U.C 4.2** | Cadastrar Missa Avulsa | Com a celebração do dia ou personalizada |
| **U.C 4.3** | Editar Missa | Inclusive trocar a celebração |
| **U.C 4.4** | Visualizar Missa | Detalhes em pop-up |
| **U.C 4.5** | Excluir Missa | Vale mesmo com o calendário homologado |
| **U.C 4.6** | Convocar para Missa de Última Hora | Pop-up em Nova missa; convocação direta e confirmação de ciência |

### RF 5 - Gerenciar Escalas
| Identificador | Nome do Caso de Uso | Descrição |
| :--- | :--- | :--- |
| **U.C 5.1** | Abrir a Coleta de Disponibilidade | Pároco ou Administrador definem o prazo e o sistema envia os links |
| **U.C 5.2** | Gerar a Escala Prévia | Rodízio com desempate FIFO, ou só FIFO |
| **U.C 5.3** | Montar e Enviar a Escala ao Pároco | Coordenador ajusta escalados e funções e envia |
| **U.C 5.4** | Publicar a Escala | Pároco ou Administrador; envia o PDF individual a cada escalado |
| **U.C 5.5** | Visualizar a Escala e Baixar o PDF | PDF no formato da escala impressa da paróquia |
| **U.C 5.6** | Excluir a Escala do Mês | Remove escalações comuns, preserva convocações diretas e devolve escala publicada ou enviada à montagem |

### RF 6 - Gerenciar Disponibilidades
| Identificador | Nome do Caso de Uso | Descrição |
| :--- | :--- | :--- |
| **U.C 6.1** | Enviar Disponibilidade | Formulário por Magic Link, sem senha |
| **U.C 6.2** | Consultar Disponibilidades | Disponíveis por missa, em ordem de resposta |
| **U.C 6.3** | Escalar Manualmente e Definir Função | Escalar à força, remover e escolher a função |
| **U.C 6.4** | Editar Disponibilidade | Até o prazo; a alteração atualiza o horário usado no desempate |

### RF 7 - Gerenciar Notificações
| Identificador | Nome do Caso de Uso | Descrição |
| :--- | :--- | :--- |
| **U.C 7.1** | Enviar Notificações | Links, PDF da escala, lembrete da véspera, ciência e termo LGPD pelo WhatsApp |
| **U.C 7.2** | Receber Notificação e Confirmar Ciência | Ciência só na missa de última hora |

### RF 8 - Acompanhar o Mês
| Identificador | Nome do Caso de Uso | Descrição |
| :--- | :--- | :--- |
| **U.C 8.1** | Visualizar o Painel Geral | Ciclo da escala, próximas celebrações, pastorais e indicadores do mês |
| **U.C 8.2** | Acompanhar Notificações | Pendências reunidas no sino da barra lateral |

### RF 9 - Configurações do Sistema (Administrador)
| Identificador | Nome do Caso de Uso | Descrição |
| :--- | :--- | :--- |
| **U.C 9.1** | Gerenciar Funções nas Missas | Funções por pastoral (ex.: Turíbulo) |
| **U.C 9.2** | Editar Mensagens do WhatsApp | Textos com variáveis e prévia |
| **U.C 9.3** | Importar o Calendário Litúrgico | Arquivo `.ics` do ano, com prévia e reimportação segura |
| **U.C 9.4** | Acompanhar e Reconectar o WhatsApp | Vigilância da conexão e QR Code para parear |

---

## 5. Requisitos Não Funcionais

### 5.1 Segurança e Privacidade
| Identificador | Nome do Requisito | Descrição |
| :--- | :--- | :--- |
| **RNF 1.1** | **Acesso por Magic Link** | Membros e responsáveis acessam por URL com token assinado, sem conta nem senha. |
| **RNF 1.2** | **Validade dos links** | O link de disponibilidade vale até o prazo da coleta (ou enquanto a escala estiver em coleta); o de ciência expira no início da missa. |
| **RNF 1.3** | **Acesso restrito a dados pessoais (LGPD)** | Dados pessoais visíveis só a Administrador, Pároco e Coordenador da pastoral do membro; anonimização após o desligamento e na revogação. |
| **RNF 1.4** | **Isolamento da sessão pública** | Os links não dão acesso a nenhuma rota administrativa. |
| **RNF 1.5** | **Autenticação administrativa** | Senha com segundo fator por e-mail (código de 6 dígitos, 10 minutos, até 5 tentativas), access de 30 minutos e refresh de 12 horas com rotação e cancelamento no logout. |
| **RNF 1.6** | **Proteção da infraestrutura** | WAF e limite de requisições no Cloudflare, portas internas fechadas na VM e site fora dos buscadores. |

### 5.2 Integrações
| Identificador | Nome do Requisito | Descrição |
| :--- | :--- | :--- |
| **RNF 2.1** | **Mensageria (WhatsApp)** | Envios automáticos pela Evolution API em fila Celery/Redis, após o commit quando associados a uma gravação. O aviso individual é síncrono e retorna o resultado do gateway. |
| **RNF 2.2** | **Calendário litúrgico** | Leitura de arquivo `.ics` (formato GCatholic), até 2 MB, de um único ano. |

### 5.3 Usabilidade e Acessibilidade
| Identificador | Nome do Requisito | Descrição |
| :--- | :--- | :--- |
| **RNF 3.1** | **Mobile-first nas telas públicas** | Formulários públicos com linhas de toque de 60px e ação fixa no rodapé do celular. |
| **RNF 3.2** | **Telas administrativas limpas** | Explicações atrás do ícone (i), avisos de resultado em pop-up flutuante, pop-ups sempre centralizados e nenhuma ação que o perfil não pode usar. |
| **RNF 3.3** | **Responsividade** | Todas as telas de 360px ao desktop, sem rolagem horizontal; menu de três tracinhos no celular. |

### 5.4 Desempenho e Confiabilidade
| Identificador | Nome do Requisito | Descrição |
| :--- | :--- | :--- |
| **RNF 4.1** | **Carregamento rápido** | Telas públicas leves; consultas da escala com número fixo de acessos ao banco. |
| **RNF 4.2** | **Integridade** | Operações do mês travam o registro do mês na transação; um membro nunca é escalado duas vezes na mesma missa; edição simultânea protegida por versão. |

---

## 6. Matriz de Riscos e Mitigações

| Risco Identificado | Probabilidade | Impacto | Severidade | Estratégia de Mitigação |
| :--- | :---: | :---: | :---: | :--- |
| **R01: Instabilidade ou bloqueio da API não oficial do WhatsApp** | Alta | Alto | **Crítico** | Chip dedicado, filas assíncronas, vigilância da conexão a cada 5 minutos com alerta por e-mail e reconexão por QR Code. |
| **R02: Dados de menores de idade (LGPD)** | Média | Alto | **Alto** | Termo de consentimento, mensagens só ao responsável, acesso restrito por pastoral, anonimização após o desligamento. |
| **R03: Prazo acadêmico reduzido** | Alta | Alto | **Alto** | Escopo enxuto (sem relatórios nem tela pública de escalas) e foco no ciclo mensal completo. |
| **R04: Baixa adesão dos voluntários** | Média | Médio | **Médio** | Magic Link sem senha, direto do WhatsApp para o formulário. |
| **R05: Hospedagem fora do Brasil** | Média | Médio | **Médio** | Azure North Central US (sem capacidade no Brasil para a conta de estudante), informado no termo LGPD. |

---

## 7. Arquitetura e Dependências Técnicas

```mermaid
graph LR
    subgraph Cloudflare
        Angular["Angular 22 (SPA)<br/>Cloudflare Pages"]
        WAF["WAF e limite de requisições"]
    end

    subgraph VM_Azure["VM no Azure (Docker Compose)"]
        Caddy["Caddy"]
        Django["Django REST + gunicorn"]
        Celery["Celery Worker e Beat"]
        Redis[(Redis)]
        Evolution["Evolution API (WhatsApp)"]
    end

    Postgres[(Azure Database for PostgreSQL 16)]

    Angular -->|HTTPS /api + JWT| WAF --> Caddy --> Django
    Django --> Postgres
    Django -->|tarefas| Redis
    Celery -->|consome filas| Redis
    Celery --> Evolution
```

### 7.1 Rotinas automáticas (Celery Beat)
| Rotina | Frequência | O que faz |
| :--- | :---: | :--- |
| Encerrar coletas | 1 min | Passa para montagem as escalas com prazo vencido. |
| Anonimizar desligados | 1 min | Anonimiza quem passou do prazo de 90 dias. |
| Lembrete da véspera | 10 min | Avisa escalados aptos das missas futuras nas próximas 24 horas, de meses publicados ou com convocação direta. |
| Vigiar WhatsApp | 5 min | Confere a conexão e avisa os Administradores por e-mail. |

### 7.2 Entrega contínua
* A `master` atualiza a produção: o frontend vai para o Cloudflare Pages e a API para a VM pelo GitHub Actions.
* A `develop` recebe os PRs e publica o protótipo (frontend em modo de demonstração) no GitHub Pages.

---

## 8. Critérios de Aceitação (DoD)

1. **Homologação pastoral:** cadastro do Coordenador só entra nas escalas depois de aprovado pelo Pároco ou Administrador.
2. **Aceite LGPD:** ninguém entra em escalas sem ter aceitado o termo.
3. **Ciclo de aprovação:** o Coordenador monta e envia; só Pároco ou Administrador publicam.
4. **Calendário homologado:** depois de homologado, só a missa de última hora altera o calendário.
5. **Links públicos:** o de disponibilidade deixa de aceitar respostas no fim do prazo; nenhum link dá acesso administrativo.
6. **Integridade da escala:** um membro nunca aparece duas vezes na mesma missa.
7. **Testes:** a suíte do backend e os testes do frontend passam no CI antes do merge.

---

## 9. Métricas de Sucesso (KPIs)

| Indicador (KPI) | Cenário Anterior | Meta |
| :--- | :--- | :--- |
| **Tempo de montagem da escala** | ~12h mensais por pastoral | **< 3 horas mensais** |
| **Respostas de disponibilidade** | Coleta imprecisa por formulários genéricos | **>= 85% de respostas** até o prazo |
| **Duplicidade na mesma missa** | Possível por falha humana | **0%** (bloqueado pelo sistema) |
| **Avisos manuais aos escalados** | Repetidos ao longo do mês | **Automáticos** (PDF na publicação e lembrete na véspera) |

---

## 10. Cronograma e Marcos de Entrega (segundo semestre de 2026)

* **Fase 1: Iniciação e requisitos (03/08 a 06/09):** levantamento com a paróquia, PRD inicial e casos de uso.
* **Fase 2: Modelagem e arquitetura (07/09 a 27/09):** diagrama de classes, protótipo das telas e definição da stack.
* **Fase 3: Desenvolvimento do MVP (28/09 a 25/10):** sprints 1 a 4 ([planejamento histórico](sprints/visao-geral-sprints.md)), backend, frontend e integração com WhatsApp.
* **Fase 4: Produção, ajustes e entrega (26/10 a 09/11):** deploy no Azure e Cloudflare, LGPD completa, funções, mensagens editáveis, calendário litúrgico importado, homologação no Santuário e entrega final.
