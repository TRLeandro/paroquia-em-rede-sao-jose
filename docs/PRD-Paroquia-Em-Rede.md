# PRD: Product Requirements Document
## Paróquia em Rede: Sistema de Gestão de Pastorais

**Versão:** 2.1 (escopo aprovado de usuários e permissões)
**Data:** Novembro de 2026
**Status:** MVP implementado no código local; implantação e validação piloto não reconferidas nesta revisão
**Autores:** Davi R. Suassuna, Guilherme B. de S. Maia, José Guilherme S. Lira, Leandro T. Rosendo, Rhuan Honorato
**Instituição:** UNITINS, Universidade Estadual do Tocantins
**Curso:** Sistemas de Informação
**Disciplina:** Projeto Integrador

> Esta revisão descreve o modelo de acesso implementado e aprovado em 05/11/2026. A documentação não comprova deploy ou validação piloto. Estado real em [CONTEXTO_PROJETO.md](CONTEXTO_PROJETO.md); regras e catálogo em [REGRAS_NEGOCIO.md](REGRAS_NEGOCIO.md).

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

### 1.3 Solução e evolução aprovada
O **Paróquia em Rede** é uma plataforma web responsiva que informatiza o ciclo mensal das escalas litúrgicas: cadastro de membros com LGPD, calendário de missas com o calendário litúrgico do ano, coleta de disponibilidade por link sem senha (*Magic Link*), escala prévia automática por rodízio, revisão e publicação por contas com as respectivas permissões e comunicação automática pelo WhatsApp (PDF individual, lembrete da véspera e convocação de última hora).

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

### 2.2 Usuários, permissões e modelos de grupo

Pároco e coordenadores continuam sendo stakeholders da paróquia, mas não perfis especiais de login. A autorização depende de ações detalhadas e de seu alcance, conforme [regras, seção 2](REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo).

```mermaid
flowchart LR
    Terminal[Terminal do backend] --> Raiz[Raiz única protegida]
    Pessoa[Pessoa] --> Conta[Conta opcional]
    Modelo[Modelo de grupo] -->|Prévia, confirmação e cópia integral| Config[Configuração da conta]
    Conta --> Config
    Config --> Acao[Permitir ou negar cada ação]
    Acao --> Alcance[Sem pastoral, global ou pastorais selecionadas]
```

- Raiz possui todas as permissões atuais e futuras, não aparece na gestão e só é mantida pelo terminal, incluindo proteção da Pessoa vinculada e Django Admin.
- Contas comuns podem existir sem Membro e ter qualquer combinação de ações. Gerenciar usuários e grupos permite conceder acessos, mas não libera automaticamente outras funcionalidades.
- Grupo é um modelo copiado, sem herança. Alterações futuras só chegam ao reaplicar com prévia; configurações individuais não alteram modelo. Não entregar modelos iniciais.
- Permitir/Negar são exclusivos; novas ações negadas, exceto raiz. Alcance é por permissão. Todas inclui pastorais futuras; etiquetas nominais não incluem.
- Gestor pode retirar de si o acesso à gestão após confirmação, mas não pode desativar/excluir a própria conta. Desativação/exclusão de conta preserva Pessoa/Membro; desativação de Membro não bloqueia a conta.
- Link por e-mail para definir senha, sem senha escolhida pelo gestor. Contas comuns aceitam termo; raiz isenta. Membros/responsáveis sem conta continuam usando links públicos.
- Nova aba Usuários e grupos entre Missas e Configurações, última entrada. UI reflete acesso e API valida ação, objeto e alcance.

### 2.3 Jornada do Ciclo Mensal

```mermaid
sequenceDiagram
    autonumber
    participant Sis as Sistema
    participant Padre as Usuário com ações globais
    participant Coord as Usuário com montagem autorizada
    participant Membro as Membro / Responsável (WhatsApp)

    Padre->>Sis: 1. Gera as missas do mês a partir dos horários semanais (nome e cor vêm do calendário litúrgico)
    Padre->>Sis: 2. Ajusta missas avulsas e homologa o calendário do mês
    Padre->>Sis: 3. Abre a coleta e define o prazo
    Sis->>Membro: 4. Envia o link de disponibilidade no privado
    Membro->>Sis: 5. Marca as missas em que pode servir (editável até o prazo)
    Sis->>Sis: 6. No fim do prazo, passa a escala para montagem
    Coord->>Sis: 7. Gera a prévia (rodízio, desempate FIFO), ajusta escalados e funções
    Coord->>Sis: 8. Envia a escala para aprovação
    Padre->>Sis: 9. Revisa e publica (ou monta e publica direto)
    Sis->>Membro: 10. Envia o PDF individual com as missas do membro
    Sis->>Membro: 11. Envia o lembrete na véspera de cada missa
    Padre->>Sis: 12. Se preciso, cria missa de última hora e convoca
    Membro->>Sis: 13. Confirma ciência da convocação de última hora
```

---

## 3. Escopo do Projeto

### 3.1 Funcionalidades de referência e evolução

As funcionalidades abaixo estão implementadas no repositório. Resultados históricos de testes têm data e escopo próprios e não comprovam a implantação das últimas alterações.
* **Plataforma web responsiva:** Angular 22 (standalone, zoneless) com Tailwind e Angular Material; backend Django REST com PostgreSQL 16, Celery e Redis. Funciona de 360px ao desktop, sem rolagem horizontal.
* **Login seguro:** e-mail e senha com segundo fator por código enviado ao e-mail; sessão revogável por cookies HttpOnly/CSRF, inatividade de 30 minutos, confirmação recente de identidade e lista das próprias sessões.
* **Membros e LGPD:** cadastro com responsável legal para menores; homologação por permissão específica; aceite do termo por link (membro ou responsável) ou no primeiro acesso de contas comuns; desativar, desligar com anonimização em 90 dias, reativar e revogar consentimento.
* **Usuários e grupos:** contas, raiz protegida, editor por ação/alcance e modelos copiados; substitui promoção/rebaixamento.
* **Calendário de missas:** horários semanais, "Gerar missas do mês", missa avulsa, homologação do calendário e exclusão das missas do mês.
* **Calendário litúrgico:** importação do `.ics` do ano por usuário com a permissão específica; celebração padrão de cada dia na grade; escolha da celebração por missa (título e cor travados) ou missa personalizada.
* **Disponibilidade por Magic Link:** formulário mobile-first, editável até o prazo definido ao abrir a coleta.
* **Escala:** prévia automática por rodízio (quem serviu menos primeiro) com desempate pela ordem de resposta (FIFO) ou só FIFO; escalação manual (mesmo acima das vagas) e função de cada servidor.
* **Aprovação:** montagem por alcance; envio e publicação mensais por permissões globais. Uma pessoa pode montar e publicar se autorizada.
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
| **U.C 1.1** | Cadastrar Membros | Exige membros.cadastrar; aprovado se o autor também pode homologar nessa pastoral, do contrário pendente |
| **U.C 1.2** | Homologar Cadastro de Membros | Exige membros.homologar no alcance, para aprovar/recusar pendentes |
| **U.C 1.3** | Editar Membros | Exige membros.editar nas pastorais de origem e destino |
| **U.C 1.4** | Visualizar Membros | Lista com Membro, Idade, Pastoral e Situação; clicar na linha abre o perfil |
| **U.C 1.5** | Desativar, Desligar e Reativar Membros | Permissões próprias por pastoral; desligar agenda anonimização para 90 dias |
| **U.C 1.6** | Enviar Aviso a Membro | Aviso individual pelo WhatsApp (menor: ao responsável) |
| **U.C 1.7** | Aceitar o Termo LGPD | Membro/responsável por link; contas comuns no primeiro acesso; raiz isenta |
| **U.C 1.8** | Revogar Consentimento | Exige lgpd.revogar no alcance; anonimiza na hora |

### RF 2 - Gerenciar Usuários e Grupos

| Identificador | Nome do Caso de Uso | Descrição |
| --- | --- | --- |
| **U.C 2.1** | Criar e editar contas | Pessoa existente ou nova, e-mail único e link inicial de senha |
| **U.C 2.2** | Configurar permissões e alcances | Ações detalhadas, dependências, seletor por ação, Permitir/Negar tudo |
| **U.C 2.3** | Criar e aplicar modelos | Prévia e substituição integral; sem herança; último modelo histórico |
| **U.C 2.4** | Desativar, reativar e excluir contas | Preserva Pessoa; proíbe autoexclusão/autodesativação |
| **U.C 2.5** | Criar e manter raiz | Terminal exclusivo, raiz única, acesso total atual/futuro |
| **U.C 2.6** | Gerenciar usuários em Membros | Lista geral de modelos autorizados, cópias com origem independente e retirada sem apagar a conta |

### RF 3 - Gerenciar o Calendário do Mês
| Identificador | Nome do Caso de Uso | Descrição |
| :--- | :--- | :--- |
| **U.C 3.1** | Abrir o Calendário do Mês | Um calendário por mês; criar exige calendario.criar global |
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
| **U.C 5.1** | Abrir a Coleta de Disponibilidade | coleta.abrir global define o prazo e envia os links |
| **U.C 5.2** | Gerar a Escala Prévia | Rodízio com desempate FIFO, ou só FIFO |
| **U.C 5.3** | Montar e Enviar a Escala para Aprovação | Ações de montagem por pastoral; envio para aprovação global |
| **U.C 5.4** | Publicar a Escala | escalas.publicar global; envia PDF individual a cada escalado |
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

### RF 9 - Configurações do Sistema (por permissão)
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
| **RNF 1.3** | **Acesso restrito a dados pessoais (LGPD)** | Dados pessoais visíveis somente com a permissão e o alcance necessários; anonimização após o desligamento e na revogação. |
| **RNF 1.4** | **Isolamento da sessão pública** | Os links não dão acesso a nenhuma rota administrativa. |
| **RNF 1.5** | **Autenticação administrativa** | Senha com segundo fator por e-mail (código de 6 dígitos, 10 minutos, até 5 tentativas), access de 30 minutos e refresh rotativo, sessão limitada a 12 horas e 30 minutos de inatividade, logout com revogação imediata e confirmação recente para gestão sensível. |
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
| **RNF 3.2** | **Telas administrativas limpas** | Explicações atrás do ícone (i), avisos de resultado em pop-up flutuante, pop-ups sempre centralizados e nenhuma ação que a conta não pode usar. |
| **RNF 3.3** | **Responsividade** | Todas as telas de 360px ao desktop, sem rolagem horizontal; menu de três tracinhos no celular. |

### 5.4 Desempenho e Confiabilidade
| Identificador | Nome do Requisito | Descrição |
| :--- | :--- | :--- |
| **RNF 4.1** | **Carregamento rápido** | Telas públicas leves; consultas da escala com carregamento agrupado; medições de consultas ficam nas notas do backend e não constituem garantia universal de custo fixo. |
| **RNF 4.2** | **Integridade** | Operações do mês travam o registro do mês na transação; um membro nunca é escalado duas vezes na mesma missa; colisões no servidor protegidas por versão. A gestão exige versões do cliente; os limites dos demais formulários estão na seção 12 das regras. |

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

    Angular -->|HTTPS /api + cookies HttpOnly e CSRF| WAF --> Caddy --> Django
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
| Vigiar WhatsApp | 5 min | Confere a conexão e avisa por e-mail contas ativas com whatsapp.reconectar. |
| Expirar contadores de login | 1 hora | Remove contadores cuja janela começou há mais de um dia. |

### 7.2 Entrega contínua
* A `master` atualiza a produção: o frontend vai para o Cloudflare Pages e a API para a VM pelo GitHub Actions.
* A `develop` recebe os PRs e publica o protótipo (frontend em modo de demonstração) no GitHub Pages.

---

## 8. Critérios de Aceitação (DoD)

1. **Homologação pastoral:** somente membro ativo, aprovado e com aceite participa; cadastro aprovado se o autor pode homologar naquela pastoral; caso contrário, pendente.
2. **Aceite LGPD:** ninguém entra em escalas sem ter aceitado o termo.
3. **Ciclo de aprovação:** montagem, envio e publicação exigem suas ações; a mesma pessoa pode executar se autorizada.
4. **Calendário homologado:** depois de homologado, novas missas só entram por última hora; exclusões continuam permitidas e excluir as missas do mês reinicia o ciclo.
5. **Links públicos:** o de disponibilidade deixa de aceitar respostas no fim do prazo; nenhum link dá acesso administrativo.
6. **Integridade da escala:** um membro nunca aparece duas vezes na mesma missa.
7. **Testes:** o CI do backend seleciona as etiquetas das issues entregues; a suíte completa é informativa. O frontend executa unitários, build e E2E mock/HTTP nas mudanças da área.

---

## 9. Métricas de Sucesso (KPIs)

| Indicador (KPI) | Cenário Anterior | Meta |
| :--- | :--- | :--- |
| **Tempo de montagem da escala** | ~12h mensais por pastoral | **< 3 horas mensais** |
| **Respostas de disponibilidade** | Coleta imprecisa por formulários genéricos | **>= 85% de respostas** até o prazo |
| **Duplicidade na mesma missa** | Possível por falha humana | **0%** (bloqueado pelo sistema) |
| **Avisos manuais aos escalados** | Repetidos ao longo do mês | **Automáticos** (PDF na publicação e lembrete na véspera) |

---

## 10. Cronograma planejado (segundo semestre de 2026)

As datas abaixo são marcos de planejamento e não comprovam homologação ou implantação.

* **Fase 1: Iniciação e requisitos (03/08 a 06/09):** levantamento com a paróquia, PRD inicial e casos de uso.
* **Fase 2: Modelagem e arquitetura (07/09 a 27/09):** diagrama de classes, protótipo das telas e definição da stack.
* **Fase 3: Desenvolvimento do MVP (28/09 a 25/10):** sprints 1 a 4 ([planejamento histórico](sprints/visao-geral-sprints.md)), backend, frontend e integração com WhatsApp.
* **Fase 4: Produção, ajustes e entrega (26/10 a 09/11):** deploy no Azure e Cloudflare, LGPD completa, funções, mensagens editáveis, calendário litúrgico importado, homologação no Santuário e entrega final.

Decisão complementar RF 2 (06/11/2026): gestão simplificada de usuários em Membros por capacidade, com lista geral de modelos autorizados pelo administrador e sem seleção de pastoral, ações globais explicitadas e retirada que preserva conta e demais acessos. Especificação em [regras 2.8](REGRAS_NEGOCIO.md#28-gestão-simplificada-de-coordenadores) e [UC 2.6](casos-de-uso/rf-2/caso_de_uso_uc2.6.md).
