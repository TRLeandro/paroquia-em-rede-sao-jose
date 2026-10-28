# Frontend do MVP

## Execução e integração

- Mantidos Angular 22 standalone/zoneless e Node 24 já presentes na branch.
- `npm start` e `npm run start:mock` usam dados simulados. Em
  `src/environments/environment.development.ts`, `useMock = false` seleciona HTTP
  também na autenticação e nos cadastros. Produção usa HTTP, sem providers/fixtures
  de mock e sem fallback quando a API falha.
- Base `/api/`. O adaptador `core/services/mvp-api.ts` cobre o contrato fornecido,
  sem traduzir os nomes dos campos ou mudar métodos/rotas. Datas de gravação usam
  offset `-03:00`; horários semanais usam `HH:MM`. Endpoints públicos não recebem JWT.
- Substituídos os modelos/serviços/telas antigos de calendário e missas, que usavam
  `calendarios/`, `titulo`, `data_hora` e vagas fixas. Os testes desses fluxos foram
  substituídos pelos testes do contrato e pelos cenários novos de navegador.
- `/missas` é o destino do menu; `/calendario` mantém acesso à mesma tela com a
  mesma restrição a Pároco/Admin. `/missa-ultima-hora/:id` permite retomar a consulta
  de ciências. `/d/:token` e `/c/:token` são públicos, inclusive com sessão aberta.

## Decisões de interface e permissões

- Fonte: protótipo local e contrato desta tarefa. Sem Relatórios e Minhas escalas.
- Sidebar de 240px; até 760px, menu abre pela barra superior e fecha ao navegar.
  Conta e sino ficam no rodapé. Não existe seletor de pastoral na sidebar.
- Trocar perfil permite somente perfis já concedidos à conta. A escolha restringe
  a interface durante a sessão, sem conceder permissões nem alterar a conta na API.
  A restauração consulta `/auth/me/` como antes. Não há endpoint de notificações
  neste contrato; o sino informa que não há novas notificações, sem fabricar dados.
- Pároco/Admin podem cadastrar, editar e avisar membros, conforme o protótipo e a
  permissão “fazem tudo” desta tarefa. Isso substitui a restrição histórica do
  contrato frontend-auth que reservava essas operações a Admin/Coordenador.
  Coordenador permanece restrito à própria pastoral. Pode abrir a coleta, gerar
  a prévia e montar/enviar a escala; publicar continua exclusivo a Pároco/Admin.
- Em Perfis, chips filtram coordenadores pelo vínculo da conta. Pessoas elegíveis
  sem conta continuam disponíveis para promoção: `pessoas/` não informa uma pastoral
  dessas pessoas, e a pastoral de destino é escolhida no diálogo de promoção.
- Vagas são geradas para todas as pastorais do catálogo, inclusive Cerimoniários.
  Zero significa não participação. COMUM = Missa Semanal; DOMINICAL = Missa
  Dominical, ou Vigília Dominical aos sábados; SOLENE = Solenidade.
- Ações definitivas usam confirmação Não/Sim. Diálogos nativos mantêm o foco e
  usam scrim de 48%, ou 32% quando há outro diálogo aberto.
- Toasts duram seis segundos, no canto inferior direito. Uma mensagem nova
  substitui a anterior para não cobrir a interface no celular.
- Disponibilidade usa 720/1024px e container query de 540px. O rodapé público fica
  sticky e passa a barra flutuante no desktop. A seleção usa button role=checkbox.
- Ajuda por tela fica no layout administrativo. Nada de instruções técnicas ou
  menções a sprints futuras nos fluxos novos.

## Limites do contrato e dos dados

- O resumo existente de `membros/` não fornece data de início nem tempo de serviço.
  A coluna pedida é exibida como “Não informado”; não se inventou data nem se
  adicionou um campo ao contrato. Para preenchê-la, é necessária definição futura
  de um dado de origem na API.
- A resposta de `escala/` não inclui `cor_liturgica`: nessa grade, os slots sem
  essa informação usam fundo neutro; o filete de solenidade deriva de `tipo_missa`.
  A grade de Missas usa todas as cores litúrgicas do contrato.
- O dashboard usa os indicadores de `dashboard/`; próximas celebrações são lidas
  do mês e de sua escala. Contagens de cadastro pendente e ciências por missa não
  são inventadas quando não constam do dashboard. A consulta de ciência está no
  fluxo de última hora, conforme o escopo.
- Fixtures fictícias em memória reiniciam ao recarregar o navegador. Pároco/Admin
  começam com o mês vazio para exercitar criação e homologação; Coordenador recebe
  um mês simulado em montagem para exercitar sua própria pastoral. O PDF mock é
  um documento marcado “Dados simulados”; o HTTP baixa o PDF entregue pela API.
- Links de demonstração: `/d/demo`, `/c/demo`. Tokens `invalido`, `encerrado` e
  `indisponivel` exercitam 404, 410 e falha de rede no mock. Somente a API valida
  tokens reais, validade, escopo e entrega de mensagens/PDFs.
- Não foi feita integração com o backend real da outra branch/máquina. Os E2E
  HTTP interceptam respostas e verificam os pedidos enviados pelo build de produção.

## Validação

- Sem dependências novas. `npm run lint` verifica formatação com o Prettier já
  instalado; o build executa as verificações de tipos e templates do Angular.
- Comandos: `npm run lint`, `npm test -- --watch=false`, `npm run build`,
  `npm run test:e2e:mock` e `npm run test:e2e:http`.
- As suítes incluem métodos/corpos/filtros do contrato, ausência de fallback,
  permissões, fluxo mensal, última hora, teclado, estados públicos e responsividade.
- Resultado final em 28/10/2026: lint e build de produção aprovados; 241 testes
  unitários (29 arquivos), 60 E2E mock e 27 E2E HTTP aprovados.
- Neste ambiente, os E2E usaram Chromium já instalado e execução em série:
  `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/opt/google/chrome/chrome npm run test:e2e:mock -- --workers=1`
  e o equivalente com `test:e2e:http`. Rodadas simultâneas com compilação tiveram
  timeouts por carga; a rodada final completa foi sequencial e passou.
- Conferidos `git diff --check`, branch `feat/mvp-frontend`, escopo somente
  `frontend/` e ausência de relatórios/dependências no índice do Git.
  Nenhuma ação remota foi executada.
