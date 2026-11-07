# Sprint 4 — Notificações WhatsApp, Relatórios/Dashboard e Homologação Piloto

> **Transição de acesso aprovada em 05/11/2026.** Menções abaixo a perfis fixos, promoção/rebaixamento, pastoral única ou aprovação pelo Pároco registram o sistema/planejamento anterior; não são requisitos do novo modelo. A referência atual é [usuários, permissões e modelos de grupo](../REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo). Implementação local concluída em 06/11/2026; comandos/resultados históricos abaixo não substituem as validações desta entrega.

> **Documento histórico.** Registra o planejamento original e não acompanha todas as decisões atuais (ex.: coleta com prazo livre em vez de 5 dias, sem relatórios de assiduidade, missa de última hora e perfis de acesso em pop-up, funções na escala, calendário litúrgico importado, hospedagem no Azure e Cloudflare). O comportamento vigente está no código, no [diagrama de classes](../diagramas/administrativo.plantuml), nos [contratos](../contracts/) e nas notas `backend/NOTAS-DESENVOLVIMENTO.md` e `frontend/NOTAS-DESENVOLVIMENTO.md`.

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
| **#S4-BE-04** | Backend | Termo LGPD Vigente, Aceite pelo Titular, Reaceite e Revogação com Anonimização | 12h | RF 1 (UC 1.1, 1.5), RF 6 (UC 6.1), RNF 1.3 |
| **#S4-FE-04** | Frontend | Termo de Consentimento LGPD: PDF, Aceite no Magic Link e no Login | 8h | RF 1 (UC 1.1), RF 6 (UC 6.1), RNF 1.3 |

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

### Issue #S4-BE-04: [Backend] Termo LGPD Vigente, Aceite pelo Titular, Reaceite e Revogação com Anonimização
- **Responsável:** Equipe Backend
- **Casos de Uso:** U.C 1.1 (Cadastrar), U.C 1.5 (Desativar), U.C 6.1 (Responder Disponibilidade), RNF 1.3
- **Contexto:** Participar de uma pastoral revela convicção religiosa, que é dado pessoal sensível (LGPD, art. 5º, II e art. 11); a base legal é o consentimento específico e destacado do titular (ou do responsável, no caso de menor). O consentimento precisa ser dado pelo próprio titular e o controlador precisa conseguir provar qual texto foi aceito. Para isso, os termos ficam guardados no banco com a data de publicação e a pessoa guarda só a data do seu aceite: o termo que ela aceitou é o que estava vigente nessa data. Quando um termo novo é publicado, todos precisam aceitar de novo e ficam bloqueados até aceitar.
- **Modelo (diagrama de classes):**
  - Nova entidade `TermoLgpd` (`dataPublicacao`, `arquivo` PDF). Publicada pelo Admin; nunca é editada nem apagada depois de publicada (um termo novo substitui o anterior). O vigente é o de maior `dataPublicacao` já alcançada.
  - `Pessoa.dataConsentimentoLgpd` (já existe). A pessoa tem aceite vigente quando essa data é igual ou posterior à publicação do termo vigente.
- **Cadastro (já feito na S1-BE-03):** o cadastro de membro não tem campo de LGPD; `data_consentimento_lgpd` nasce vazia. O Coordenador não aceita nada pelo membro, só o termo dele mesmo, no login.
- **Contrato de API:**
  - `GET /api/termo-lgpd/vigente/` (público) → `{"id": 2, "data_publicacao": "2026-11-01T00:00:00Z", "url": "/api/termo-lgpd/vigente/arquivo/"}`
  - `GET /api/termo-lgpd/vigente/arquivo/` (público) → PDF do termo vigente
  - Publicação de termo novo: pelo Django Admin (só perfil Administrador), com upload do PDF.
  - Login (`POST /api/auth/login/`): o objeto `user` passa a trazer `precisa_aceitar_termo: true|false`.
  - `POST /api/auth/aceitar-termo/` (usuário logado) → grava a data na `Pessoa` do usuário. Enquanto houver termo pendente, as demais rotas autenticadas respondem 403 com `{"code": "termo_pendente"}`.
  - `GET /api/public/disponibilidade/{token}/` passa a trazer `precisa_aceitar_termo` e o link do termo vigente.
  - `POST /api/public/termo/{token}/aceitar/` → grava a data no membro e, se ele for menor, também no responsável (que aceita pelo menor). Enquanto não aceitar, `POST /api/public/disponibilidade/{token}/` responde 403.
  - `POST /api/membros/{id}/revogar-consentimento/` (Admin, a pedido do titular pelo canal de contato do termo) → desativa e anonimiza o membro.
- **Anonimização na revogação:** nome passa a "Membro removido #id", telefone vazio, data de nascimento e data do consentimento apagadas (ou substituídas por valor neutro), `ativo = false`. O responsável é anonimizado também, se não estiver ligado a outro membro. Escalas e disponibilidades passadas continuam no banco, apontando para o registro anonimizado, para não quebrar relatórios.
- **Bloqueio:** quem não tem aceite vigente não recebe convocação, não pode ser escalado (nem à força) e não envia disponibilidade.
- **Checklist de Tarefas:**
  - [ ] Criar a entidade `TermoLgpd` com upload do PDF no Django Admin (arquivo no disco da VM, servido só pela rota do termo vigente).
  - [ ] Regra "aceite vigente" reutilizável (ex.: `pessoa_tem_aceite_vigente(pessoa)`).
  - [ ] Aceite e reaceite no login e no Magic Link, com bloqueio enquanto pendente.
  - [ ] Revogação com anonimização, exclusiva do Admin.
  - [ ] Excluir pessoas sem aceite vigente da coleta, da escalação e dos disparos de WhatsApp.
  - [ ] Testes automatizados de cada regra acima.
- **Critérios de Aceite:**
  - Publicar um termo novo faz todas as pessoas voltarem a precisar aceitar, sem mexer em nenhum outro registro.
  - Membro recém-cadastrado só fica com `data_consentimento_lgpd` preenchida depois de aceitar no Magic Link.
  - Para um menor, o aceite no Magic Link grava a data no membro e no responsável.
  - Com termo pendente, o usuário logado recebe 403 `termo_pendente` e o Magic Link não aceita disponibilidade.
  - Após a revogação, nenhum dado pessoal do membro aparece na API, e as escalas passadas continuam íntegras.
  - Dado o aceite de uma pessoa, é possível saber qual PDF ela aceitou.

---

### Issue #S4-FE-04: [Frontend] Termo de Consentimento LGPD: PDF, Aceite no Magic Link e no Login
- **Responsável:** Equipe Frontend
- **Casos de Uso:** U.C 1.1 (Cadastrar), U.C 6.1 (Responder Disponibilidade), RNF 1.3
- **Contexto:** O termo LGPD é um único PDF, publicado pelo Admin (#S4-BE-04). Ninguém assina nem envia arquivo: o próprio titular aceita, e o sistema guarda a data. Membro e responsável aceitam na página do Magic Link; Coordenador, Pároco e Admin aceitam, cada um por si, num modal logo após o login. O cadastro de membro não tem nada de LGPD. Quando um termo novo é publicado, o aceite é pedido de novo e a pessoa fica bloqueada até aceitar.
- **Checklist de Tarefas:**
  - [ ] Redigir o texto do termo com a paróquia e gerar o PDF. O texto precisa ter: aviso em destaque de que a participação na pastoral revela convicção religiosa (dado sensível); finalidades (escalas e avisos); quem acessa os dados; compartilhamento com o WhatsApp (Meta) e com a hospedagem (Oracle); por quanto tempo os dados ficam guardados; direitos do titular (acesso, correção, eliminação, revogação); canal de contato da paróquia para exercer esses direitos.
  - [ ] Publicar o PDF pelo Django Admin (#S4-BE-04).
  - [ ] Página do Magic Link: antes do formulário de disponibilidade, tela de aceite com o botão "Ler o termo" e checkbox próprio e destacado; para menor, o texto deixa claro que é o responsável quem aceita.
  - [ ] Modal de aceite logo após o login, sem como fechar até aceitar (ou sair).
  - [ ] Botões "Ver termo" do perfil e da homologação abrindo o PDF vigente.
- **Critérios de Aceite:**
  - O titular (ou o responsável) consegue ler o PDF e aceitar pelo celular, no Magic Link.
  - Com termo pendente, o formulário de disponibilidade e o sistema administrativo ficam bloqueados até o aceite.
  - O texto do termo foi aprovado pela paróquia.
