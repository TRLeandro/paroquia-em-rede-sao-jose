# Sprint 2 — Calendário Litúrgico e Gestão de Missas

> **Transição de acesso aprovada em 05/11/2026.** Menções abaixo a perfis fixos, promoção/rebaixamento, pastoral única ou aprovação pelo Pároco registram o sistema/planejamento anterior; não são requisitos do novo modelo. A referência atual é [usuários, permissões e modelos de grupo](../REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo). Implementação local concluída em 06/11/2026; comandos/resultados históricos abaixo não substituem as validações desta entrega.

> **Documento histórico.** Registra o planejamento original e não acompanha todas as decisões atuais (ex.: coleta com prazo livre em vez de 5 dias, sem relatórios de assiduidade, missa de última hora e perfis de acesso em pop-up, funções na escala, calendário litúrgico importado, hospedagem no Azure e Cloudflare). O comportamento vigente está no código, no [diagrama de classes](../diagramas/administrativo.plantuml), nos [contratos](../contracts/) e nas notas `backend/NOTAS-DESENVOLVIMENTO.md` e `frontend/NOTAS-DESENVOLVIMENTO.md`.

**Período:** 05/10/2026 a 11/10/2026
**Objetivo da Sprint:** Construir os módulos de Calendário Litúrgico mensal e Gestão de Missas, permitindo que a coordenação proponha o calendário, o pároco homologue e o sistema gere automaticamente a grade mensal de celebrações, além de suportar missas esporádicas e de última hora.
**Requisitos Cobertos:** RF 3 (UC 3.1 a UC 3.4), RF 4 (UC 4.1 a UC 4.6).

---

## Índice de Issues da Sprint 2

| ID da Issue | Frente | Título | Estimativa | Casos de Uso |
| :--- | :---: | :--- | :---: | :--- |
| **#S2-BE-01** | Backend | Módulo de Calendário Litúrgico Mensal e Fluxo de Homologação pelo Pároco | 12h | RF 3 (UC 3.1, 3.2, 3.3, 3.4) |
| **#S2-FE-01** | Frontend | Interface de Criação, Edição e Visualização do Calendário Litúrgico com Aprovação do Pároco | 12h | RF 3 (UC 3.1, 3.2, 3.3, 3.4) |
| **#S2-BE-02** | Backend | Geração Automática de Missas a partir da Grade Fixa Litúrgica e Parametrização por Pastoral | 14h | RF 4 (UC 4.1, 4.4) |
| **#S2-FE-02** | Frontend | Painel de Visualização e Gestão da Grade de Missas do Mês com Filtros e Calendário Visual | 12h | RF 4 (UC 4.1, 4.4) |
| **#S2-BE-03** | Backend | CRUD de Missas Manuais e Missas Esporádicas de Última Hora com Convocação Direta | 14h | RF 4 (UC 4.2, 4.3, 4.5, 4.6) |
| **#S2-FE-03** | Frontend | Formulário de Missa Manual/Esporádica e Modal de Convocação Rápida de Última Hora | 10h | RF 4 (UC 4.2, 4.3, 4.5, 4.6) |

---

## Detalhamento das Issues

### Issue #S2-BE-01: [Backend] Módulo de Calendário Litúrgico Mensal e Fluxo de Homologação pelo Pároco
- **Responsável:** Equipe Backend
- **Casos de Uso:** U.C 3.1 (Criar), U.C 3.2 (Editar), U.C 3.3 (Visualizar), U.C 3.4 (Excluir)
- **Contexto:** Representa o calendário de celebrações do mês (ex: Novembro/2026). O Coordenador pode criar o rascunho do calendário do mês e submeter para o Pároco. O Pároco pode revisar, ajustar datas/eventos especiais e aprovar.
- **Contrato de API:**
  - `POST /api/calendarios/` (Coordenador ou Pároco)
    - Request: `{"ano": 2026, "mes": 11, "descricao": "Mês de Finados e Solenidade de Cristo Rei"}`
    - Response (201): `{"id": 3, "ano": 2026, "mes": 11, "status": "RASCUNHO", "criado_por": "Coordenador"}`
  - `GET /api/calendarios/?ano=2026`
    - `ano` é opcional e deve ser inteiro; valor inválido retorna 400 com erro no campo `ano`. Sem o parâmetro, lista sem filtro de ano.
    - Response (200): `{"results": [{"id": 3, "ano": 2026, "mes": 11, "status": "RASCUNHO", "total_missas": 0}]}`
  - `GET /api/calendarios/{id}/`
  - `PUT /api/calendarios/{id}/` (Coordenador, Pároco ou Admin; somente em `RASCUNHO`)
    - Atualiza `ano`, `mes` e `descricao` do calendário mensal; a edição de celebrações tem contrato próprio.
    - Calendários pendentes, publicados ou cancelados não podem ser editados por nenhum perfil.
  - `DELETE /api/calendarios/{id}/` (Pároco ou Admin)
  - `PATCH /api/calendarios/{id}/homologar/` (Pároco ou Admin)
    - Request: `{"acao": "APROVAR"}`
    - Response (200): `{"id": 3, "status": "PUBLICADO", "aprovado_por": "Pe. Geraldo", "aprovado_em": "2026-10-06T14:30:00Z"}`
- **Checklist de Tarefas:**
  - [ ] Implementar modelo `CalendarioLiturgico` (`ano`, `mes`, `descricao`, `status`: RASCUNHO, PENDENTE_APROVACAO, PUBLICADO, CANCELADO).
  - [ ] Garantir restrição de unicidade por par `(ano, mes)`.
  - [ ] Restringir ação de homologação estritamente para `IsPadreOrAdmin`.
  - [ ] Restringir exclusão de calendário ao Pároco e ao Admin.
  - [ ] Testes automatizados cobrindo tentativas de exclusão por coordenadores e idempotência de aprovação.
- **Critérios de Aceite:**
  - Não permite criar dois calendários para o mesmo mês/ano.
  - Apenas o Pároco ou o Admin consegue homologar e publicar o calendário.

---

### Issue #S2-FE-01: [Frontend] Interface de Criação, Edição e Visualização do Calendário Litúrgico com Aprovação do Pároco

- **Responsável:** Equipe Frontend
- **Casos de Uso:** U.C 3.1, U.C 3.2, U.C 3.3, U.C 3.4
- **Escopo revisado — decisão do mantenedor em 25/10/2026:** A tela segue a grade mensal e o painel de celebrações do [protótipo publicado](https://davirsuassuna.github.io/Paroquia-Em-Rede/prototipo/#calendario). Essa decisão substitui a descrição anterior de cards anuais e formulário separado com seletores de ano/mês. O formulário fica abaixo da grade no celular; a homologação é oculta para coordenadores, conforme a issue.
- **Contexto:** Navegar entre meses, abrir um calendário inexistente, consultar e ajustar suas celebrações no frontend com mock, submeter a proposta pelo coordenador e homologar pelo Pároco/Administrador com confirmação.
- **Contratos e dados:** Ver [contrato do calendário](../contracts/calendario-liturgico.md) e [modelos do frontend](../../frontend/src/app/core/models/calendario.model.ts). Listagem, abertura de mês e homologação usam os endpoints existentes. Submissão e gestão de celebrações funcionam no mock; a integração HTTP dessas operações depende da definição dos contratos do backend.

**Checklist de tarefas:**

- [ ] Manter `CalendarioService` com mock explícito e adaptador HTTP separado, sem fallback para mock em falhas da API.
- [ ] Exibir grade diária do mês com navegação entre meses e anos, status, horários, postos e destaque para solenidades e celebração selecionada.
- [ ] Exibir o painel de criação/edição com data, horário, título litúrgico, cor litúrgica, servidores, categoria e seleção de Coroinhas/Acólitos.
- [ ] Permitir criar, editar e excluir celebrações no mock; confirmar a exclusão e atualizar a grade e os totais após sucesso.
- [ ] Exibir “Abrir mês” no cabeçalho quando o mês selecionado ainda não existir.
- [ ] Exibir “Submeter para o Pároco” no cabeçalho do coordenador para calendários em elaboração.
- [ ] Exibir “Homologar calendário” para Pároco/Administrador, com modal de confirmação e atualização do status após sucesso.
- [ ] Seguir o [design system](../design/DESIGN.md), com painel lateral de 320 px no desktop e formulário abaixo da grade no celular.

**Critérios de aceite:**

- Coordenador não visualiza o botão de homologação; Pároco/Administrador pode confirmar ou cancelar a homologação.
- A navegação mensal funciona inclusive na mudança de ano; meses inexistentes podem ser abertos em elaboração.
- No mock, criar, editar e excluir celebrações preserva os campos e atualiza a grade e os totais; cancelar a exclusão não remove dados.
- O formulário exige título, data válida no mês selecionado, horário válido, quantidade inteira positiva de servidores e pelo menos uma pastoral.
- Calendários fora de `RASCUNHO` permitem somente consulta das celebrações.
- No mock, a submissão muda `RASCUNHO` para `PENDENTE_APROVACAO`; a homologação muda o calendário para `PUBLICADO`.
- No modo HTTP, operações sem contrato ficam indisponíveis com aviso, sem requisições inventadas ou simulação de sucesso. Essa dependência não impede o aceite do frontend com mock; a integração será validada quando os contratos estiverem disponíveis.
- A tela funciona no desktop e em celulares de 360–480 px, sem rolagem horizontal da página.
- Os testes cobrem os fluxos com mock e os contratos HTTP disponíveis; HTTP interceptado não comprova integração com banco real.

**Limites e divisão com outras issues:** A grade e o formulário desta entrega atendem à interface aprovada do protótipo. S2-FE-02 continua responsável por alternância lista/calendário, filtros e contadores de vagas por pastoral. S2-FE-03 continua responsável pelos fluxos específicos de missa manual/esporádica e convocação de última hora, incluindo seleção de membros e mensagem de urgência. A interface aqui não representa a conclusão dessas issues. Geração automática, persistência e autorização no servidor permanecem nas issues de backend. Solicitação/devolução para ajustes não integra este recorte aprovado.

---

### Issue #S2-BE-02: [Backend] Geração Automática de Missas a partir da Grade Fixa Litúrgica e Parametrização por Pastoral
- **Responsável:** Equipe Backend
- **Casos de Uso:** U.C 4.1 (Cadastrar Automaticamente), U.C 4.4 (Visualizar)
- **Contexto:** A paróquia possui horários fixos semanais (ex: Quartas às 19h30, Sábados às 19h, Domingos às 07h, 09h e 19h). Quando o Pároco aprova o calendário mensal (ou sob demanda), o sistema deve gerar automaticamente todas as missas do mês com as vagas necessárias por pastoral (ex: Missa Dominical = 4 Coroinhas e 2 Acólitos).
- **Contrato de API:**
  - `GET /api/configuracoes-tipo-missa/`
    - Response (200):
      ```json
      [
        {
          "id": 1,
          "dia_semana": 6,
          "horario": "19:00:00",
          "titulo_padrao": "Missa Dominical (Véspera)",
          "vagas_coroinhas": 4,
          "vagas_acolitos": 2,
          "is_solene": false
        }
      ]
      ```
  - `POST /api/calendarios/{id}/gerar-missas/` (Pároco ou Admin)
    - Response (201):
      ```json
      {
        "mensagem": "36 missas geradas com sucesso para o mês 11/2026.",
        "total_missas": 36
      }
      ```
  - `GET /api/missas/?calendario_id=3&data_inicio=2026-11-01&data_fim=2026-11-30`
    - Response (200):
      ```json
      {
        "count": 36,
        "results": [
          {
            "id": 101,
            "data_hora": "2026-11-01T07:00:00Z",
            "titulo": "Missa Dominical",
            "is_solene": false,
            "vagas": {"coroinhas": 4, "acolitos": 2},
            "total_escalados": 0
          }
        ]
      }
      ```
- **Checklist de Tarefas:**
  - [ ] Implementar modelo `ConfiguracaoTipoMissa` (dia da semana, horário, título, vagas por pastoral).
  - [ ] Implementar modelo `Missa` (`calendario`, `data_hora`, `titulo`, `observacoes`, `is_solene`, `esporadica`, `vagas_coroinhas`, `vagas_acolitos`).
  - [ ] Criar service de expansão da grade: itera todos os dias do mês e gera instâncias de `Missa` baseado nas regras recorrentes.
  - [ ] Vincular a chamada do gerador ao evento de homologação do calendário ou via endpoint dedicado idempotente.
  - [ ] Testes unitários validando quantidade exata de missas geradas para meses com 30, 31 ou 28 dias.
- **Critérios de Aceite:**
  - Execução idempotente (não duplica missas se o endpoint for chamado mais de uma vez).
  - Cada missa gerada herda as parametrizações de quantidade de servidores por pastoral.

---

### Issue #S2-FE-02: [Frontend] Painel de Visualização e Gestão da Grade de Missas do Mês com Filtros e Calendário Visual
- **Responsável:** Equipe Frontend
- **Casos de Uso:** U.C 4.1, U.C 4.4
- **Contexto:** Exibição mensal das missas em formato de grade/calendário e lista cronológica, destacando horários, solenidades e total de vagas por pastoral.
- **Checklist de Tarefas:**
  - [ ] Criar `MissaService` com mock de dados mensais e integração HTTP.
  - [ ] Implementar componente de exibição em Lista e Modo Grade Mensal (Toggle Lista / Calendário).
  - [ ] Destacar missas solenes com selo visual dourado e missas esporádicas.
  - [ ] Exibir contadores de vagas por missa (ex: "Coroinhas: 0/4", "Acólitos: 0/2").
  - [ ] Filtro por período, pastoral e dias da semana.
- **Critérios de Aceite:**
  - Usuário consegue navegar entre os dias do mês e visualizar as missas agendadas.
  - Responsivo e claro para uso em celulares e tablets.

---

### Issue #S2-BE-03: [Backend] CRUD de Missas Manuais e Missas Esporádicas de Última Hora com Convocação Direta
- **Responsável:** Equipe Backend
- **Casos de Uso:** U.C 4.2 (Cadastrar Manualmente), U.C 4.3 (Editar), U.C 4.5 (Excluir), U.C 4.6 (Missa de Última Hora)
- **Contexto:** O Pároco ou Coordenadores podem adicionar celebrações avulsas (ex: missa de sétimo dia, casamento, missa solene fora da grade). Caso uma missa surja de última hora após a publicação da escala, o Pároco pode cadastrá-la e convocar diretamente os membros disponíveis ou desejados.
- **Contrato de API:**
  - `POST /api/missas/` (Pároco ou Admin)
    - Request:
      ```json
      {
        "calendario_id": 3,
        "data_hora": "2026-11-15T20:00:00Z",
        "titulo": "Missa de Sétimo Dia - Família Rocha",
        "is_solene": false,
        "esporadica": true,
        "vagas_coroinhas": 2,
        "vagas_acolitos": 2
      }
      ```
    - Response (201): `{"id": 150, "titulo": "Missa de Sétimo Dia", "esporadica": true}`
  - `PUT /api/missas/{id}/` e `DELETE /api/missas/{id}/`
  - `POST /api/missas/{id}/convocar-ultima-hora/` (Pároco ou Admin)
    - Request:
      ```json
      {
        "membros_ids": [10, 14],
        "mensagem_personalizada": "Urgente: Convocação para missa de última hora amanhã às 20h."
      }
      ```
    - Response (200):
      ```json
      {
        "mensagem": "2 convocações enviadas com sucesso.",
        "convocados": [{"membro_id": 10, "nome": "Pedro Henrique", "status_envio": "ENVIADO"}]
      }
      ```
- **Checklist de Tarefas:**
  - [ ] Implementar validação: missas já pertencentes a escalas homologadas não podem ter data alterada sem aviso prévio.
  - [ ] Implementar action `convocar-ultima-hora`: cria escalações diretamente com flag `convocacao_direta=True` e aciona o serviço de mensageria WhatsApp.
  - [ ] Restringir exclusão de missas com membros já escalados (exigir confirmação ou desescalar primeiro).
  - [ ] Testes unitários para convocação direta e regras de concorrência.
- **Critérios de Aceite:**
  - Missa esporádica criada com sucesso e identificada com a flag `esporadica=true`.
  - Convocação direta associa os membros e agenda disparo de WhatsApp.

---

### Issue #S2-FE-03: [Frontend] Formulário de Missa Manual/Esporádica e Modal de Convocação Rápida de Última Hora

- **Casos de Uso:** UC4.2, UC4.3, UC4.5 e UC4.6.
- **Escopo revisado — decisão do mantenedor em 25/10/2026:** página própria de cadastro, edição e convocação, seguindo a composição do protótipo; exclusão com confirmação. Solenidade e vagas por pastoral substituem categoria e total editável de servidores. A decisão substitui o modal do checklist original.
- **Permissões:** Pároco ou Administrador, inclusive perfis combinados; Coordenador mantém apenas a consulta de missas.
- **Fluxo:** cadastro isolado ou seguido de convocação direta; mensagem opcional de urgência; seleção por vagas de Coroinhas/Acólitos, sem exigir disponibilidade prévia. Após falha no envio, preservar cadastro e seleção. Envios são explicitamente simulados no mock.
- **Proteções:** datas futuras, título obrigatório, vagas inteiras não negativas com total positivo; calendário do mês existente. Bloquear exclusão com escalados ou após realização, horário de escala publicada e mudanças de vagas que exijam notificar escalados; impedir vagas abaixo da ocupação.
- **Dados:** mock compartilhado entre consulta e formulário, com edições, exclusões e alocações em memória. Gestão de celebrações do calendário permanece independente. HTTP preparado, com capacidades pendentes desabilitadas e sem fallback para mock.
- **Referência de contrato e limites:** [Missas manuais e convocação](../contracts/missas-manuais.md), incluindo divergência do teste antigo que proíbe convocação por Admin e dependências futuras de backend.

**Critérios de aceite frontend:**

- Validar campos obrigatórios, data/hora futura e vagas por pastoral.
- Pároco e Admin criam, editam, excluem quando permitido e convocam com feedback individual no mock explícito.
- Cadastro bem-sucedido não é repetido quando a convocação falha; não repetir automaticamente envios com resultado incerto.
- Exibir missas esporádicas na consulta e atualizar os totais após operações bem-sucedidas.
- Seguir tokens e composição do protótipo em desktop e celular, com busca, foco, teclado e mensagens acessíveis.
- No HTTP, informar indisponibilidade das capacidades pendentes sem chamadas inventadas, gravação fictícia ou fallback.

A validação frontend não comprova persistência real, fila, autorização no servidor ou entrega de WhatsApp. Checklists de planejamento não substituem execução dos testes.
