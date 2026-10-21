# Sprint 4 — Notificações WhatsApp, Relatórios/Dashboard e Homologação Piloto

**Período:** 19/10/2026 a 25/10/2026  
**Objetivo da Sprint:** Implementar a integração automatizada com o gateway de WhatsApp para envio de convocações individuais, lembretes de 24h e registro de ciência, além do Dashboard executivo, relatórios de equilíbrio de escalas, exportação para PDF formatado e homologação integrada do piloto do sistema.  
**Requisitos Cobertos:** RF 7 (UC 7.1 e UC 7.2), RF 8 (UC 8.1 e UC 8.2), RNF 2.1.

---

## Índice de Issues da Sprint 4

| ID da Issue | Frente | Título | Estimativa | Casos de Uso |
| :--- | :---: | :--- | :---: | :--- |
| **#S4-BE-01** | Backend | Gateway WhatsApp, Disparos de Convocação, Lembretes 24h e Confirmação de Ciência | 16h | RF 7 (UC 7.1, 7.2), RNF 2.1 |
| **#S4-FE-01** | Frontend | Tela Pública de Confirmação de Ciência e Consulta da Agenda Pessoal do Membro | 10h | RF 7 (UC 7.2), RF 5 (UC 5.5) |
| **#S4-BE-02** | Backend | Endpoints do Dashboard Executivo, Relatórios de Equilíbrio e Geração de PDF | 14h | RF 8 (UC 8.1, 8.2) |
| **#S4-FE-02** | Frontend | Painel de Dashboard com Gráficos/Métricas e Emissão/Impressão de Escala em PDF | 14h | RF 8 (UC 8.1, 8.2) |
| **#S4-BE-03** | Backend | Rotinas Assíncronas Celery Beat (Lembretes 24h), Testes de Integração E2E e LGPD | 12h | Confiabilidade / Qualidade |
| **#S4-FE-03** | Frontend | Testes de Usabilidade Mobile, Feedback Offline/Carregamento e Homologação Final | 10h | Qualidade / UX |
| **#S4-FE-04** | Frontend | Termo de Consentimento LGPD em PDF e Link no Cadastro de Membro | 4h | RF 1 (UC 1.1), RNF 1.3 |

---

## Detalhamento das Issues

### Issue #S4-BE-01: [Backend] Gateway WhatsApp, Disparos de Convocação, Lembretes 24h e Confirmação de Ciência
- **Responsável:** Equipe Backend
- **Casos de Uso:** U.C 7.1 (Enviar Notificações), U.C 7.2 (Receber Notificações), RNF 2.1
- **Contexto:** Comunicação ativa via WhatsApp. O sistema dispara: 1) Magic Link no início do mês; 2) Mensagem de convocação oficial assim que a escala é homologada; 3) Lembrete 24h antes da celebração com link para confirmar ciência. Para menores de idade, a mensagem é direcionada obrigatoriamente para o WhatsApp do responsável cadastrado. Suporte a modo Console/Log (ambiente dev) e Evolution API / Baileys (produção).
- **Contrato de API:**
  - `POST /api/escalas/{id}/disparar-convocacoes/` (Coordenador ou Pároco)
    - Response (200):
      ```json
      {
        "mensagem": "Disparo de convocações iniciado em segundo plano.",
        "total_destinatarios": 28,
        "enviados_para_responsaveis": 18
      }
      ```
  - `POST /api/public/confirmar-ciencia/{token_escalacao}/`
    - Response (200):
      ```json
      {
        "status": "CONFIRMADO",
        "mensagem": "Ciência confirmada com sucesso! Deus abençoe seu serviço.",
        "data_confirmacao": "2026-10-20T08:15:30Z"
      }
      ```
  - `GET /api/missas/{id}/status-convocacoes/`
    - Response (200):
      ```json
      [
        {
          "membro_id": 10,
          "nome": "Pedro Henrique",
          "destinatario": "Ana Souza (Mãe)",
          "status_envio": "ENTREGUE",
          "confirmou_ciencia": true,
          "data_ciencia": "2026-10-20T08:15:30Z"
        }
      ]
      ```
- **Checklist de Tarefas:**
  - [ ] Implementar serviço de gateway de mensageria com interface abstrata `WhatsAppService` e implementações `ConsoleWhatsAppClient` e `EvolutionApiWhatsAppClient`.
  - [ ] Implementar templates de mensagens personalizadas com saudação, data/hora e links com token.
  - [ ] Roteamento inteligente: verificar se o voluntário é menor; se for, disparar para o telefone do responsável.
  - [ ] Endpoint público para registro de ciência (`confirmar-ciencia`) que atualiza o campo `data_ciencia` na tabela de escalação.
  - [ ] Testes unitários do disparo com mock do cliente HTTP do gateway.
- **Critérios de Aceite:**
  - Em ambiente de desenvolvimento, mensagens são impressas legivelmente no terminal/logs.
  - Menores têm seus lembretes e convocações enviados ao número do responsável legal.
  - O clique de confirmação de ciência reflete no banco em tempo real.

---

### Issue #S4-FE-01: [Frontend] Tela Pública de Confirmação de Ciência e Consulta da Agenda Pessoal do Membro
- **Responsável:** Equipe Frontend
- **Casos de Uso:** U.C 7.2, U.C 5.5
- **Contexto:** Página web simplificada aberta pelo voluntário ao clicar no link da mensagem do WhatsApp de convocação/lembrete. Exibe as informações da missa (data, horário, celebrante, paróquia), lista dos outros companheiros de serviço escalados na mesma missa e botão de toque de destaque: "Confirmar que estarei presente (Dar Ciência)".
- **Checklist de Tarefas:**
  - [ ] Criar rota pública `/confirmar/:token` mobile-first.
  - [ ] Exibir card com detalhes da celebração: Data, Horário e Igreja/Santuário.
  - [ ] Exibir os outros colegas escalados na mesma missa (fomentando espírito comunitário).
  - [ ] Botão de confirmação de presença com animação de check e mensagem calorosa de agradecimento.
  - [ ] Se já confirmado previamente, exibir selo verde com a data/hora em que a confirmação foi registrada.
- **Critérios de Aceite:**
  - O voluntário confirma presença com apenas um toque no celular.
  - Funciona perfeitamente em navegadores mobile (Chrome, Safari, WebView do WhatsApp).

---

### Issue #S4-BE-02: [Backend] Endpoints do Dashboard Executivo, Relatórios de Equilíbrio e Geração de PDF
- **Responsável:** Equipe Backend
- **Casos de Uso:** U.C 8.1 (Criar Relatórios), U.C 8.2 (Visualizar Relatórios)
- **Contexto:** Fornecer inteligência de gestão para o Pároco e Coordenadores. Métricas requeridas pelo PRD: 1) Quantidade de membros por pastoral; 2) Membros que mais e que menos serviram no período; 3) Missas com menos voluntários do que o necessário (déficit de servidores). Endpoint para download da escala mensal diagramada em formato PDF para impressão no mural da paróquia.
- **Contrato de API:**
  - `GET /api/relatorios/dashboard/?mes=11&ano=2026&pastoral_id=1`
    - Response (200):
      ```json
      {
        "periodo": "11/2026",
        "total_membros_ativos": 30,
        "total_missas_mes": 36,
        "taxa_preenchimento_vagas": 95.8,
        "membros_mais_serviram": [
          {"id": 10, "nome": "Pedro Henrique", "total_servicos": 5},
          {"id": 14, "nome": "João Victor", "total_servicos": 4}
        ],
        "membros_menos_serviram": [
          {"id": 18, "nome": "Lucas Santos", "total_servicos": 1},
          {"id": 22, "nome": "Felipe Gomes", "total_servicos": 0}
        ],
        "missas_com_deficit": [
          {
            "id": 105,
            "data_hora": "2026-11-08T07:00:00Z",
            "titulo": "Missa Dominical",
            "vagas_necessarias": 4,
            "vagas_preenchidas": 2,
            "deficit": 2
          }
        ]
      }
      ```
  - `GET /api/escalas/{id}/exportar-pdf/`
    - Response (200): Arquivo binário `Content-Type: application/pdf` formatado com cabeçalho do Santuário, tabela de missas e lista dos servidores.
- **Checklist de Tarefas:**
  - [ ] Criar queries de agregação ORM no Django para calcular rankings de serviço e identificar lacunas.
  - [ ] Implementar serviço de renderização de PDF (usando biblioteca como WeasyPrint ou ReportLab, ou template HTML para impressão).
  - [ ] Garantir que o Coordenador veja dados da sua pastoral e o Pároco tenha visão global ou filtrada.
  - [ ] Testes automatizados das consultas agregadas garantindo performance e exatidão dos cálculos.
- **Critérios de Aceite:**
  - Métricas calculadas com exatidão conforme os registros de escalação.
  - Download do PDF gera arquivo legível e pronto para impressão tamanho A4.

---

### Issue #S4-FE-02: [Frontend] Painel de Dashboard com Gráficos/Métricas e Emissão/Impressão de Escala em PDF
- **Responsável:** Equipe Frontend
- **Casos de Uso:** U.C 8.1, U.C 8.2
- **Contexto:** Tela visual analítica para acompanhamento da saúde das pastorais e impressão de escalas oficiais.
- **Checklist de Tarefas:**
  - [ ] Criar página de Dashboard (`/dashboard`) com cards de resumo: Total de Membros, Missas do Mês, % de Vagas Preenchidas.
  - [ ] Implementar tabela ou gráfico de barras com os membros que mais e menos serviram (destacando membros com zero escalas).
  - [ ] Tabela de alerta com as missas em déficit, com botão de atalho para editar a escala daquela missa.
  - [ ] Botão "Imprimir / Exportar Escala em PDF" na tela de escalas que aciona o download ou abre a visualização de impressão formatada do navegador.
- **Critérios de Aceite:**
  - Pároco e Coordenadores obtêm visualização instantânea de lacunas sem contagem manual.
  - Layout de impressão configurado via CSS `@media print` ou integração direta com o PDF do backend.

---

### Issue #S4-BE-03: [Backend] Rotinas Assíncronas Celery Beat (Lembretes 24h), Testes de Integração E2E e LGPD
- **Responsável:** Equipe Backend
- **Contexto:** Garantir que o sistema opere com confiabilidade de ponta a ponta. Configuração de rotinas periódicas (Celery Beat ou Django Management Commands cron) para: 1) disparar avisos de 24h antes de cada missa; 2) fechar automaticamente as coletas de disponibilidade após 5 dias. Validação de segurança dos dados de menores (LGPD).
- **Checklist de Tarefas:**
  - [ ] Configurar Celery Worker e Celery Beat com broker Redis.
  - [ ] Implementar tarefas periódicas:
    - `enviar_lembretes_24h`: busca missas agendadas entre 23h e 25h à frente e dispara lembretes com link de confirmação.
    - `encerrar_coletas_expiradas`: bloqueia coletas de disponibilidade com mais de 5 dias corridos.
  - [ ] Criar comando alternativo `python manage.py enviar_lembretes` e `python manage.py encerrar_coletas` para execução em ambientes sem Celery ativo.
  - [ ] Realizar auditoria nos endpoints administrativos para garantir isolamento estrito de dados conforme RNF 1.3.
  - [ ] Suite de testes automatizados completa com cobertura dos fluxos de negócio.
- **Critérios de Aceite:**
  - Comandos e tarefas executam sem erros.
  - Cobertura de testes valida o ciclo completo de um mês (do calendário à notificação).

---

### Issue #S4-FE-03: [Frontend] Testes de Usabilidade Mobile, Feedback Offline/Carregamento e Homologação Final
- **Responsável:** Equipe Frontend
- **Contexto:** Polimento de experiência, validação com usuários reais simulados (coordenador, pároco, voluntário no smartphone) e resolução de bugs de usabilidade.
- **Checklist de Tarefas:**
  - [ ] Testar formulário de disponibilidade e confirmação de ciência em dispositivos móveis reais (iOS e Android).
  - [ ] Verificar estados de carregamento (skeletons e spinners em todas as ações assíncronas).
  - [ ] Testar mensagens de erro em caso de instabilidade de rede ("Sem conexão com a internet").
  - [ ] Validar conformidade de contraste, legibilidade de fontes e acessibilidade básica (WCAG).
  - [ ] Roteiro de testes de homologação assistida com a equipe do projeto.
- **Critérios de Aceite:**
  - Zero erros críticos no console do navegador.
  - Interface fluida e responsiva em todas as resoluções suportadas.

---

### Issue #S4-FE-04: [Frontend] Termo de Consentimento LGPD em PDF e Link no Cadastro de Membro
- **Responsável:** Equipe Frontend
- **Casos de Uso:** U.C 1.1 (Cadastrar), RNF 1.3
- **Contexto:** O cadastro de membro já exige o aceite do termo LGPD (checkbox) e o backend grava a data do aceite em `Pessoa.data_consentimento_lgpd` (S1-BE-03). Falta o documento: um único PDF do termo, o mesmo para todos os cadastros, aberto por link ao lado do checkbox. Ninguém assina nem envia arquivo, e não há controle de versão do termo.
- **Checklist de Tarefas:**
  - [ ] Redigir o texto do termo com a paróquia e gerar o PDF.
  - [ ] Publicar o PDF como arquivo estático do frontend (ex.: `frontend/src/assets/termo-consentimento-lgpd.pdf`).
  - [ ] Ligar o botão "Ler o termo" do cadastro ao PDF (abre em nova aba).
  - [ ] Ligar o botão "Ver termo" do perfil e da homologação ao mesmo PDF.
- **Critérios de Aceite:**
  - O PDF abre a partir do cadastro, do perfil e da homologação, no desktop e no celular.
  - O texto do termo foi aprovado pela paróquia.
