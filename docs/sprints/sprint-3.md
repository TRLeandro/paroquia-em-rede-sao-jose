# Sprint 3 — Coleta de Disponibilidade (Magic Link) e Motor de Escalas

> **Transição de acesso aprovada em 05/11/2026.** Menções abaixo a perfis fixos, promoção/rebaixamento, pastoral única ou aprovação pelo Pároco registram o sistema/planejamento anterior; não são requisitos do novo modelo. A referência atual é [usuários, permissões e modelos de grupo](../REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo). Implementação local concluída em 06/11/2026; comandos/resultados históricos abaixo não substituem as validações desta entrega.

> **Documento histórico.** Registra o planejamento original e não acompanha todas as decisões atuais (ex.: coleta com prazo livre em vez de 5 dias, sem relatórios de assiduidade, missa de última hora e perfis de acesso em pop-up, funções na escala, calendário litúrgico importado, hospedagem no Azure e Cloudflare). O comportamento vigente está no código, no [diagrama de classes](../diagramas/administrativo.plantuml), nos [contratos](../contracts/) e nas notas `backend/NOTAS-DESENVOLVIMENTO.md` e `frontend/NOTAS-DESENVOLVIMENTO.md`.

**Período:** 12/10/2026 a 18/10/2026
**Objetivo da Sprint:** Construir a experiência de coleta de disponibilidade sem senha por *Magic Link* mobile-first para voluntários e pais, o motor de geração de escala prévia baseado em equilíbrio (rodízio e desempate FIFO), a ferramenta de escalação assistida/forçada pelo coordenador e o fluxo formal de homologação em duas etapas.
**Requisitos Cobertos:** RF 5 (UC 5.1 a UC 5.6), RF 6 (UC 6.1 a UC 6.4), RNF 1.1, RNF 1.2, RNF 1.4, RNF 3.1, RNF 4.1, RNF 4.2.

---

## Índice de Issues da Sprint 3

| ID da Issue | Frente | Título | Estimativa | Casos de Uso |
| :--- | :---: | :--- | :---: | :--- |
| **#S3-BE-01** | Backend | Serviço de Token Criptográfico (Magic Link), Janela de 5 Dias e Endpoints Públicos | 14h | RF 6 (UC 6.1, 6.4), RNF 1.1, 1.2, 1.4 |
| **#S3-FE-01** | Frontend | Tela Pública Mobile-First de Disponibilidade via Magic Link em Grid de Calendário | 14h | RF 6 (UC 6.1, 6.4), RNF 3.1, 4.1 |
| **#S3-BE-02** | Backend | Consolidação de Disponibilidades e Escalação à Força com Bloqueio de Duplicidade | 12h | RF 6 (UC 6.2, 6.3), RNF 4.2 |
| **#S3-FE-02** | Frontend | Painel de Montagem de Escala: Visualização de Disponíveis por Missa e Alocação à Força | 14h | RF 6 (UC 6.2, 6.3) |
| **#S3-BE-03** | Backend | Algoritmo de Escala Prévia (Rodízio de Menor Histórico + FIFO) e Homologação | 16h | RF 5 (UC 5.1 a 5.6) |
| **#S3-FE-03** | Frontend | Visualização da Escala Prévia, Revisão do Coordenador e Tela de Homologação do Pároco | 12h | RF 5 (UC 5.1 a 5.6) |

---

## Detalhamento das Issues

### Issue #S3-BE-01: [Backend] Serviço de Token Criptográfico (Magic Link), Janela de 5 Dias e Endpoints Públicos
- **Responsável:** Equipe Backend
- **Casos de Uso:** U.C 6.1 (Enviar Disponibilidades), U.C 6.4 (Editar Disponibilidades), RNF 1.1, RNF 1.2, RNF 1.4
- **Contexto:** Gerar links únicos com token criptográfico seguro assinado (sem exigência de login ou senha) enviados via WhatsApp para cada membro e responsável. A vigência é rigorosamente de 5 dias corridos após o envio ou até que a escala seja homologada/publicada. Dentro desse prazo, o membro pode acessar e alterar suas marcações quantas vezes desejar.
- **Contrato de API (Público via Token):**
  - `GET /api/public/disponibilidade/{token}/`
    - Response (200):
      ```json
      {
        "membro": {
          "id": 10,
          "nome": "Pedro Henrique",
          "pastoral": "Coroinhas"
        },
        "escala_mes": "11/2026",
        "prazo_expiracao": "2026-10-17T23:59:59Z",
        "dias_restantes": 3,
        "is_expirado": false,
        "missas": [
          {
            "id": 101,
            "data_hora": "2026-11-01T07:00:00Z",
            "titulo": "Missa Dominical",
            "selecionado": true
          },
          {
            "id": 102,
            "data_hora": "2026-11-01T19:00:00Z",
            "titulo": "Missa Dominical",
            "selecionado": false
          }
        ]
      }
      ```
    - Response (410 Gone / 403 Forbidden):
      ```json
      {"detail": "Este link expirou em 17/10/2026 ou o formulário foi encerrado."}
      ```
  - `POST /api/public/disponibilidade/{token}/`
    - Request:
      ```json
      {
        "missas_ids": [101, 105, 112]
      }
      ```
    - Response (200):
      ```json
      {
        "status": "SUCESSO",
        "mensagem": "Sua disponibilidade foi salva com sucesso! Você pode editar até 17/10/2026.",
        "missas_salvas": 3,
        "data_resposta": "2026-10-13T15:20:10Z"
      }
      ```
- **Checklist de Tarefas:**
  - [ ] Implementar gerador e validador de token criptográfico assinado (`django.core.signing` ou token único em banco de dados).
  - [ ] Criar modelo `Disponibilidade` (`membro`, `missa`, `data_resposta`, `origem`: MAGIC_LINK | FORCADO).
  - [ ] Implementar validação de prazo: se data atual > data criação + 5 dias OU escala do mês != 'RASCUNHO', rejeitar com HTTP 410.
  - [ ] Garantir que endpoints públicos `/api/public/*` não tenham permissão para listar dados administrativos ou de outros membros.
  - [ ] Testes unitários para envio dentro do prazo (200), após 5 dias (410), e substituição de respostas anteriores (idempotência de edição).
- **Critérios de Aceite:**
  - Token inválido retorna 404; expirado retorna 410 com mensagem amigável.
  - O membro consegue enviar, voltar horas depois e atualizar as missas marcadas.

---

### Issue #S3-FE-01: [Frontend] Tela Pública Mobile-First de Disponibilidade via Magic Link em Grid de Calendário
- **Responsável:** Equipe Frontend
- **Casos de Uso:** U.C 6.1, U.C 6.4, RNF 3.1, RNF 4.1
- **Contexto:** Tela aberta no navegador do smartphone pelo voluntário ou pai/mãe ao clicar no link do WhatsApp. Não exige login. Apresenta o cabeçalho com o nome do membro, contador regressivo do prazo (ex: "Faltam 2 dias para o fechamento"), grid simplificado por dia com botões de seleção de horário e botão fixo de salvar na parte inferior da tela.
- **Checklist de Tarefas:**
  - [ ] Criar rota pública `/disponibilidade/:token` (desconectada do layout administrativo).
  - [ ] Implementar carregamento rápido e leve (sem bundles desnecessários, carregamento < 3s).
  - [ ] Renderizar grid por dia da semana (ex: Domingo 01/11 $\rightarrow$ botões `[07:00]`, `[09:00]`, `[19:00]`).
  - [ ] Adicionar feedback tátil visual nos botões de horário (verde selecionado / cinza neutro).
  - [ ] Botão fixo no rodapé ("Salvar Minha Disponibilidade") com estado de salvando e toast de sucesso.
  - [ ] Tela de estado expirado quando a API responder 410 ("Prazo de Envio Encerrado").
- **Critérios de Aceite:**
  - Perfeita usabilidade no celular em telas pequenas.
  - O membro consegue marcar e desmarcar horários facilmente.
  - Mensagem de sucesso clara confirmando que a resposta foi registrada.

---

### Issue #S3-BE-02: [Backend] Consolidação de Disponibilidades e Escalação à Força com Bloqueio de Duplicidade
- **Responsável:** Equipe Backend
- **Casos de Uso:** U.C 6.2 (Receber Disponibilidades), U.C 6.3 (Escalar à Força / Remover Membro), RNF 4.2
- **Contexto:** Fornecer visão consolidada para os coordenadores das disponibilidades recebidas por missa. Permitir que o coordenador adicione qualquer membro ativo ("à força") mesmo que este não tenha respondido ao formulário, ou remova um membro alocado. Garantir integridade transacional no banco: um membro NUNCA pode ser alocado mais de uma vez na mesma missa.
- **Contrato de API:**
  - `GET /api/missas/{id}/candidatos/` (Coordenador ou Pároco)
    - Response (200):
      ```json
      {
        "missa_id": 101,
        "titulo": "Missa Dominical - 01/11 07:00",
        "vagas_totais": 4,
        "escalados": [
          {"id": 10, "nome": "Pedro Henrique", "tipo_alocacao": "RODIZIO_FIFO"}
        ],
        "disponiveis_nao_escalados": [
          {"id": 12, "nome": "Lucas Lima", "historico_escalacoes": 1, "data_envio": "2026-10-11T12:00:00Z"}
        ],
        "demais_membros_pastoral": [
          {"id": 15, "nome": "Gabriel Alves", "motivo": "Não informou disponibilidade"}
        ]
      }
      ```
  - `POST /api/missas/{id}/escalar-forca/` (Coordenador ou Pároco)
    - Request: `{"membro_id": 15, "justificativa": "Combinado verbalmente para suprir vaga"}`
    - Response (201): `{"status": "ALOCADO", "membro": "Gabriel Alves", "tipo_alocacao": "FORCADO"}`
    - Response (409 Conflict): `{"detail": "Membro já está alocado nesta celebração."}`
  - `DELETE /api/missas/{id}/remover-escalacao/{membro_id}/`
    - Response (200): `{"status": "REMOVIDO"}`
- **Checklist de Tarefas:**
  - [ ] Implementar modelo `Escalacao` (`missa`, `membro`, `tipo_alocacao`: AUTOMATICA | MANUAL | FORCADO, `data_ciencia`).
  - [ ] Criar restrição no banco de dados `models.UniqueConstraint(fields=['missa', 'membro'], name='unique_membro_missa')` (RNF 4.2).
  - [ ] Implementar endpoint de escalação forçada com transação atômica (`transaction.atomic`).
  - [ ] Testes de concorrência garantindo que duas requisições simultâneas não dupliquem o mesmo membro.
- **Critérios de Aceite:**
  - Tentativa de duplicar membro na mesma missa retorna 409 Conflict.
  - Coordenador consegue remover membro alocado e adicionar outro membro de imediato.

---

### Issue #S3-FE-02: [Frontend] Painel de Montagem de Escala: Visualização de Disponíveis por Missa e Alocação à Força
- **Responsável:** Equipe Frontend
- **Casos de Uso:** U.C 6.2, U.C 6.3
- **Contexto:** Interface interativa para o coordenador revisar a composição de cada missa do mês, com sinalização de vagas em aberto, lista suspensa de voluntários disponíveis e opção de busca geral de membros da pastoral para alocação direta.
- **Checklist de Tarefas:**
  - [ ] Criar tela de "Revisão e Ajustes da Escala" com listagem das missas do mês.
  - [ ] Em cada missa, exibir cards dos membros escalados com botão de remoção (`X`).
  - [ ] Exibir indicador visual de preenchimento (ex: "2 de 4 vagas" ou "Equipe Completa").
  - [ ] Botão "+ Adicionar Membro":
    - Aba 1: Membros que deram disponibilidade para este horário (com indicador de histórico).
    - Aba 2: Outros membros da pastoral (Escalação à força com aviso).
  - [ ] Feedback imediato na UI ao adicionar ou remover membro sem recarregar a tela inteira.
- **Critérios de Aceite:**
  - O coordenador consegue alterar a equipe de qualquer missa com poucos cliques.
  - Interface alerta claramente caso tente adicionar alguém já escalado na mesma missa.

---

### Issue #S3-BE-03: [Backend] Algoritmo de Escala Prévia (Rodízio de Menor Histórico + FIFO) e Homologação
- **Responsável:** Equipe Backend
- **Casos de Uso:** U.C 5.1 (Cadastrar Escala), U.C 5.2 (Gerar Escala Prévia), U.C 5.3 (Status), U.C 5.4 (Homologar Escala), U.C 5.5 (Visualizar), U.C 5.6 (Excluir)
- **Contexto:** Ao encerrar o prazo de coleta de disponibilidades (5 dias), o sistema executa o algoritmo de geração de escala prévia. Regra de negócio: preenche as vagas de cada missa selecionando os disponíveis ordenados por: 1) menor número de escalações já acumuladas no histórico (garantindo rodízio e justiça); 2) critério de desempate por ordem cronológica de preenchimento do formulário (FIFO). Em seguida, a escala entra em validação pelo Coordenador e é submetida ao Pároco para publicação oficial.
- **Contrato de API:**
  - `POST /api/escalas/` (Coordenador cria rascunho da escala do mês)
    - Request: `{"calendario_id": 3, "pastoral_id": 1}`
    - Response (201): `{"id": 7, "mes_ano": "11/2026", "status": "RASCUNHO"}`
  - `POST /api/escalas/{id}/gerar-previa/` (Gatilho automático ou manual pelo coordenador)
    - Response (200):
      ```json
      {
        "mensagem": "Escala prévia gerada com sucesso.",
        "total_missas": 36,
        "total_vagas": 144,
        "vagas_preenchidas": 138,
        "missas_incompletas": 3
      }
      ```
  - `PATCH /api/escalas/{id}/submeter/` (Coordenador envia para o Pároco)
    - Response (200): `{"id": 7, "status": "PENDENTE_HOMOLOGACAO"}`
  - `PATCH /api/escalas/{id}/homologar/` (Pároco ou Admin)
    - Request: `{"acao": "PUBLICAR"}`
    - Response (200): `{"id": 7, "status": "PUBLICADA", "homologado_em": "2026-10-18T18:00:00Z"}`
  - `GET /api/escalas/{id}/`
- **Checklist de Tarefas:**
  - [ ] Implementar modelo `EscalaMes` (`calendario`, `pastoral`, `status`: RASCUNHO, PENDENTE_HOMOLOGACAO, PUBLICADA, CANCELADA).
  - [ ] Implementar o algoritmo de ordenação:
    - Para cada missa do mês:
      - Obter voluntários disponíveis que pertençam à pastoral.
      - Ordenar por `(contagem_historico_escalacoes ASC, data_envio_disponibilidade ASC)`.
      - Preencher até o limite de vagas da missa.
  - [ ] Ao mudar status para `PUBLICADA`, disparar evento/sinal para bloquear novos envios no formulário de disponibilidade daquele mês.
  - [ ] Testes automatizados com cenários de teste simulando empate de disponibilidade e verificando critério FIFO.
- **Critérios de Aceite:**
  - Membros com menos participações anteriores são priorizados.
  - Em caso de empate de histórico, o membro que respondeu primeiro pelo WhatsApp ganha a vaga.
  - Apenas o Pároco ou o Admin consegue homologar a escala para o status `PUBLICADA`.

---

### Issue #S3-FE-03: [Frontend] Visualização da Escala Prévia, Revisão do Coordenador e Tela de Homologação do Pároco
- **Responsável:** Equipe Frontend
- **Casos de Uso:** U.C 5.1 a U.C 5.6
- **Contexto:** Fluxo de homologação em duas etapas na interface. O Coordenador visualiza a escala prévia gerada pelo algoritmo, faz ajustes finos e clica em "Submeter ao Pároco". O Pároco tem visão integrada de todas as pastorais, com resumo de vagas atendidas e botão de homologação final que publica a escala.
- **Checklist de Tarefas:**
  - [ ] Criar `EscalaService` com chamadas para gerar prévia, submeter e homologar.
  - [ ] Criar visualizador da escala em formato mensal (com opção de filtrar por pastoral: Coroinhas / Acólitos).
  - [ ] Criar banner de alerta para missas com déficit de servidores (ex: "Atenção: 3 missas estão com vagas pendentes").
  - [ ] Ação de "Submeter para o Padre" visível para o Coordenador.
  - [ ] Tela do Pároco: botão de destaque "Homologar e Publicar Escala Oficial" com modal de confirmação.
- **Critérios de Aceite:**
  - O Coordenador não tem permissão para publicar a escala diretamente.
  - Após a publicação pelo Pároco, o status visual passa para "Oficial / Publicada" e as opções de edição ficam restritas a missas de última hora.
