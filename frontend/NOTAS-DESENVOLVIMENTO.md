# Frontend integrado do MVP

> **Transição de acesso aprovada em 05/11/2026.** Menções abaixo a perfis fixos, promoção/rebaixamento, pastoral única ou aprovação pelo Pároco registram o sistema/planejamento anterior; não são requisitos do novo modelo. A referência atual é [usuários, permissões e modelos de grupo](../docs/REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo). Implementação local concluída em 06/11/2026; comandos/resultados históricos abaixo não substituem as validações desta entrega.

## Execução local com Podman

Na raiz, prepare o backend (veja `../backend/NOTAS-DESENVOLVIMENTO.md`):

```bash
cd backend
cp .env.example .env # somente se ainda não existir; preserve as configurações locais
# DJANGO_DEBUG=true, CELERY_TASK_ALWAYS_EAGER=true, WHATSAPP_BACKEND=console
docker compose up -d db redis   # ou podman compose
python3 -m venv .venv
. .venv/bin/activate
pip install -r requirements-dev.txt
python manage.py migrate
python manage.py seed_dev
python manage.py runserver 127.0.0.1:8000
```

Em outro terminal, a partir de `frontend/`:

```bash
npm ci
npm start -- --host 127.0.0.1
```

O proxy encaminha `/api` para `127.0.0.1:8000`. Desenvolvimento e produção usam
HTTP. `npm run start:mock` é a opção explícita de demonstração; não há fallback
para mocks em caso de erro. Toasts duram seis segundos. Erros de carregamento
mantêm nova tentativa e erros de validação permanecem no formulário.

## Contas de desenvolvimento

O seed atual cria dados de domínio fictícios, sem contas ou modelos. Crie a raiz pelo terminal com `python manage.py criar_administrador` e configure contas comuns pela gestão. Contas de exemplo do modo mock estão em `core/auth/mock-data.ts`; contas da suíte real são fixtures exclusivas de `paroquia_e2e`. O registro de login de 28/10/2026 é histórico e não comprova o estado atual de uma conta local.

## Decisões da integração

- As rotas administrativas têm componentes próprios. Missas e Escalas compartilham o
  controlador mensal. A missa de última hora é um pop-up em Missas (terceira opção de
  "Nova missa"); Usuários em Membros é a gestão simplificada por modelos autorizados. Usuários e grupos tem página própria. Configurações reúne
  pastorais, calendário litúrgico, funções e mensagens conforme as permissões.
  Disponibilidade e Ciência também têm componentes/templates separados.
- Sidebar de 240px, sem barra superior desktop; até 760px há menu na faixa
  superior. Conta, menu para cima e sino ficam no rodapé. A identidade não tem pastoral única de coordenação; destinos e ações dependem das permissões.
- O catálogo real de pastorais gera chips e uma linha de vagas para cada
  pastoral (hoje Coroinhas e Acólitos). Zero significa não participação.
- Categoria: Missa Semanal = COMUM; Missa Dominical/Vigília = DOMINICAL;
  Solenidade = SOLENE. A API não persiste uma distinção adicional entre Vigília
  e Missa Dominical; o rótulo de DOMINICAL aos sábados é Vigília Dominical.
- Homologação trava as operações comuns do calendário. Missas posteriores
  entram pela convocação de última hora. A geração preserva instantes existentes.
- Abrir coleta exige coleta.abrir global. Prévia e montagem respeitam permissões e alcances por pastoral após o prazo. Enviar para aprovação e publicar exigem ações globais próprias; a mesma conta pode montar e publicar quando autorizada. A interface atualiza a disponibilidade da montagem quando o prazo termina.
- Links enviados pelo backend usam `/d/:token` e `/c/:token`. Os endereços longos
  antigos redirecionam para as rotas canônicas. Ciência existe somente na última
  hora; não é exigida na coleta nem nos lembretes regulares.
- Salvar disponibilidade fica abaixo do calendário na coluna lateral a partir
  de 720px; no celular há ação fixa. Breakpoint desktop 1024px e container query
  de 540px. Os dias com missa no calendário são botões (`aria-pressed` para 1
  missa, `aria-expanded` com seletor rápido inline para 2+ missas),
  sincronizados com as linhas da lista (`button role="checkbox"`, com Espaço e
  Enter nativos).
- Tabelas largas de membros rolam dentro do painel, inclusive no celular.
  O formulário fica bloqueado durante a carga para não sobrescrever digitação
  com uma resposta atrasada da API.
- Relatórios e Minhas escalas estão fora deste MVP.
- Calendário litúrgico: a grade de Missas mostra a celebração padrão de cada dia
  ("+N" quando há opções). No pop-up da missa, "Celebração do dia" lista as opções e
  "Personalizada"; com celebração escolhida, título e cor ficam travados.

## Diferenças deliberadas em relação aos dados do protótipo

- A identidade e as contagens vêm da API; não aparecem dados simulados no modo
  HTTP. O protótipo tem dados fixos de setembro/outubro de 2026 e duas pastorais;
  a aplicação consulta o mês aberto e todo o catálogo real.
- Não há no contrato data de início/tempo de serviço, histórico individual de
  serviço, log de acessos ou formação. Esses dados não são fabricados. O termo
  LGPD é o PDF em `public/termos/`. O cadastro não registra consentimento pelo operador.
- O resumo de painel não inclui cadastros pendentes nem ciências por missa.
  A tela usa os indicadores disponíveis; a ciência é consultada na última hora.
- O endpoint de escala não fornece cor litúrgica; a grade usa ocupação e marca
  solenidades pelo tipo.
- Ajuda fica no canto do cabeçalho; não há dicas fixas sobre permissões/sprints.
  O atalho de homologação fica visível no menu para as contas autorizadas.

## Testes reais isolados

```bash
npx playwright install --with-deps chromium
npm run test:e2e:real
```

O `webServer` consulta/inicia serviços com Podman, recria **somente** o banco
`paroquia_e2e`, migra, semeia e inicia Django em loopback na 8000 e Angular na
4202 com configuração `development` (`useMock=false`). Não reutiliza servidores
existentes. Se 8000 estiver ocupada, preserve o processo e use:

```bash
E2E_API_PORT=8002 npm run test:e2e:real
```

O proxy da suíte acompanha essa porta. Nenhum endpoint de teste foi adicionado
à aplicação. Ajustes de prazo/FIFO usam um script de fixtures que fixa o nome
do banco descartável; o restante usa navegador e HTTP reais. A conta manual
é reproduzida apenas como fixture fictícia no banco E2E, sem ler/copiar seu cadastro.

Se Chromium já estiver instalado, é possível usar
`PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/opt/google/chrome/chrome`. Nesta máquina,
`install --with-deps` não terminou por exigir senha de sudo; os testes usam esse
Chromium existente. Logs de e-mail/WhatsApp, relatórios e capturas temporárias
ficam ignorados pelo Git. Contêm apenas dados fictícios da suíte e tokens locais.

A suíte consulta a API após gravações, cobre o ciclo mensal, permissões, membros,
perfis, senha, disponibilidade, ciência e PDF. Axe verifica violações sérias ou
críticas e todas as telas são verificadas em 360, 390, 768, 1024 e 1440px.
Os E2E antigos mock e HTTP interceptado continuam separados dos testes reais.

Persistência conferida manualmente no ambiente de desenvolvimento: login pela
interface com a conta existente, cadastro de “Persistência fictícia do frontend”,
encerramento de `ng serve`, novo processo de frontend e consulta do cadastro
pela tela de membros. O registro permaneceu no PostgreSQL; não foi usado mock.

## Evidência visual e limite de aceite

A conferência detalhada e as pendências de fidelidade estão em
`e2e/visual/README.md`. Baselines verificam regressões da implementação; não
substituem a comparação do protótipo com a mesma massa de dados. Essa comparação
ainda precisa ser concluída, incluindo o padrão de abas/filtros de Membros.

O E2E fixa o relógio somente nos processos descartáveis e no navegador em
`2026-10-28T12:00:00-03:00` (variável `E2E_NOW`). O Django/PostgreSQL são reais.
A instalação de `@axe-core/playwright` está registrada no package.json/lock.

A sidebar permanece com 240px também em 768/1024px, seguindo a exigência
expressa deste pedido. O protótipo reduz a sidebar nessas larguras; essa diferença
é intencional. Até 760px, a navegação usa a barra superior e menu móvel.

## Validação executada nesta integração

- `npm run lint`: aprovado.
- `npm test -- --watch=false`: 241 testes aprovados, em 29 arquivos.
- `npm run build`: aprovado.
- `npm run test:e2e:real`: 14 cenários aprovados, com 75 baselines comparadas
  sem atualização, auditoria axe séria/crítica limpa e ausência de overflow nas
  telas em 360, 390, 768, 1024 e 1440px.
- `python -m pytest -q` no backend: 281 testes e 29 subtestes aprovados;
  Ruff limpo e `makemigrations --check --dry-run` sem mudanças.

Os números acima são evidência executada, não aceite da pendência de fidelidade
com dados iguais ao protótipo. As suítes mock/HTTP têm seus resultados registrados
separadamente ao concluir a regressão.

Regressão concluída: `test:e2e:mock` passou em 60/60 cenários e `test:e2e:http`
passou em 27/27. Todas as suítes de navegador usaram Chromium local e um worker.
A rodada real final comparou as referências sem `--update-snapshots` e passou
em 14/14 cenários; há 75 imagens de referência em `e2e/visual/baselines/chromium/`.

## Gestão de acessos: validação de 06/11/2026

217 testes unitários aprovados (26 arquivos), build de produção aprovado. E2E específico de gestão: dois cenários mock desktop/celular e um cenário com API real aprovados. Suítes E2E legadas completas e baselines históricos não revalidados. Novo fluxo em `/usuarios`, entre Missas e Configurações; `/perfis` redireciona para gestão.

## 06/11/2026: Coordenadores em Membros

Nova janela orientada por coordenacoes.gerenciar (por pastoral), independente da gestão completa de acessos. Gestores configuram vários modelos por pastoral. Nomeação com prévia e convite para conta nova; retirada preserva conta e acessos de outras origens. Api e mock estão em features/membros/coordenacoes.api.ts e mock-coordenacoes.api.ts, com UI em coordenadores.ts. O editor de usuários continua alterando acessos diretos e informa nomeações adicionais. As permissões da identidade são efetivas, unindo as origens.

A implementação usa a migration backend 0020. O mock não envia convites reais; testes usam dados fictícios. Configurações não têm modelos iniciais. Modelos com gestão de acessos ou de coordenação são inelegíveis; ações globais autorizadas são explicitadas na prévia.

Generalização posterior: a janela é Usuários em Membros e aceita Pessoas sem Membro, inclusive nova Pessoa criada junto da conta na confirmação. Capacidade coordenacoes.gerenciar e rotas legadas permanecem estáveis; migration 0021 altera o rótulo para Gerenciar usuários em Membros. O cabeçalho não redireciona mais a Usuários e grupos.


Revisão de 06/11/2026 (substitui o fluxo anterior por pastoral): a janela Usuários em Membros não solicita nem exibe pastoral. Configurar modelos libera uma lista geral; operadores podem aplicar qualquer modelo autorizado, com cópia exata de seus alcances, inclusive fora das pastorais do operador. Configuração exige gestão completa; modelos administrativos continuam bloqueados. Migration 0022 preserva concessões antigas e inicia a lista geral vazia, para liberação explícita pelo administrador. Ver regras 2.8 e contrato frontend-auth para o fluxo atual.


## Autenticação por cookies: 08/11/2026

Substitui as descrições anteriores de tokens em JSON/localStorage e logout limitado ao refresh. Contrato atual em [autenticação](../docs/contracts/frontend-auth.md#autenticação-por-cookies-e-sessão-revogável). Aplicar migration 0024 e refazer login; nenhuma conta ou permissão é removida. Não armazenar credenciais no JavaScript. Mudanças de senha/e-mail/atividade revogam sessões e reconhecimentos permanentemente. Domínios, CSRF e cookies precisam ser implantados juntos com frontend e API.


Preferências de entrada revisadas em 08/11/2026: e-mail lembrado somente por opt-in e separado por modo, sem senha; dispensa do código por sete dias também desmarcada por padrão. Logout preserva preferências e encerra a sessão. Ver [contrato](../docs/contracts/frontend-auth.md#preferências-de-entrada). Google e expiração por inatividade não fazem parte desta etapa.

Segurança da conta em /seguranca pelo menu do usuário: lista sessões próprias e permite encerrar as outras/remover todos os reconhecimentos. Inatividade usa cliques reais em controles e links, agrupados em dez segundos; GET/polling/refresh não contam. Aos 28 minutos abre aviso, aos 30 confirma o prazo no servidor antes de sair. Ações sensíveis com 403 confirmacao_necessaria abrem diálogo de senha/código e só repetem a requisição após confirmação válida da mesma sessão. Mock usa dados fictícios e simulação explícita; não prova controles do backend. Google permanece fora do escopo.
