# Contrato de autenticação, usuários e modelos de grupo

> Contrato implementado localmente em 06/11/2026. Não há perfis fixos, pastoral única de coordenação ou promoção/rebaixamento. Regras e catálogo estão em [REGRAS_NEGOCIO.md, seção 2](../REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo); entidades conceituais no [diagrama](../diagramas/administrativo.plantuml).

## Identidade e concessões

A identidade autenticada precisa identificar Usuario e Pessoa sem confundir os IDs e informar nome, e-mail, atividade da conta, condição de raiz, necessidade de aceite inicial e permissões atuais com seus alcances. Eliminar perfis fixos e pastoral única de coordenação como fontes de autorização. A raiz é reconhecida pela própria sessão, mas fica fora das consultas da gestão.

Cada configuração identifica uma permissão do catálogo, permitir/negar e, somente para alcance por pastoral, Todas ou IDs selecionados. Ausência significa negar; catálogo fornece tipo fixo e dependências. Não confiar em nomes de grupo ou claims antigas. Leituras auxiliares da gestão retornam dados mínimos e não substituem autorização operacional de membros.

Identidade: `{id,pessoa_id,nome_completo,email,raiz,conta_ativa,permissoes,precisa_aceitar_lgpd,whatsapp_modo}`. O campo `whatsapp_modo?: "manual" | "automatico"` é devolvido por `GET /api/auth/me/` e pelas respostas `{"user": ...}` de login (`POST /api/auth/login/` e `POST /api/auth/login/codigo/`), indicando se o envio pelo WhatsApp opera em modo manual (`WHATSAPP_BACKEND=manual`) ou automático (`evolution`/`console`). No mesmo padrão, `GET /api/whatsapp/status/` inclui o campo `modo` (`"manual" | "automatico"`), retornando `estado: "manual"` e `conectado: true` em modo manual; ver [whatsapp-manual.md](whatsapp-manual.md). Cada concessão contém `{codigo,permitido,todas_pastorais,pastorais:[id]}`. A resposta de gestão usa `nome_completo`, acrescenta `version`, `ultimo_modelo_id` (ID histórico anulável, somente leitura), `ultimo_modelo_nome` e `ultimo_modelo_aplicado_em`.

## Autenticação por cookies e sessão revogável

Decisão aprovada em 08/11/2026. A migration 0024 é aditiva; não importa sessões ou navegadores antigos. Clientes devem fazer novo login. A API não retorna access, refresh ou segredo de navegador em JSON. Tokens JWT anteriores, sem sid de sessão, são rejeitados. A identidade pública preserva seu formato.

| Método e rota | Entrada e resposta |
| --- | --- |
| GET `/api/auth/csrf/` | `{csrfToken}` e cookie CSRF; token mascarado mantido apenas em memória no Angular |
| POST `/api/auth/login/` | `{email,password}`; `{user}` com cookies ou desafio MFA |
| POST `/api/auth/login/codigo/` | `{desafio,codigo,lembrar?}`; `{user}` com cookies; lembrar emite reconhecimento do navegador |
| POST `/api/auth/login/codigo/reenviar/` | `{desafio}`; espera de 60 s, até 3 reenvios; erros preservados |
| GET `/api/auth/me/` | Identidade atual; valida assinatura, validade, atividade, vínculo da credencial e sessão não revogada |
| POST `/api/auth/refresh/` | `{}`; cookie refresh obrigatório; `{detail}` e novos cookies |
| POST `/api/auth/logout/` | `{}`; revoga a sessão identificada pelos cookies e apaga access/refresh; idempotente |
| POST `/api/auth/dispositivo/revogar/` | `{}`; revoga somente o reconhecimento apresentado, apaga seu cookie e retorna `{detail}` |
| POST `/api/auth/recuperar-senha/` | `{email}`; resposta genérica, sem revelar cadastro |
| POST `/api/auth/definir-senha/` | `{uid,token,password}`; validação de senha e token, revoga sessões e reconhecimentos anteriores |
| POST `/api/auth/aceitar-lgpd/` | Aceite inicial da conta comum; somente raiz isenta |

Cookies host-only: `paroquia_access` em `/api/` (30 minutos), `paroquia_refresh` em `/api/auth/` (sessão de até 12 horas, limite absoluto), `paroquia_navegador` em `/api/auth/` (MFA_DISPOSITIVO_HORAS, padrão 720 horas/30 dias; zero desativa). Todos HttpOnly e SameSite=Lax; Secure obrigatório em produção, desligado apenas em desenvolvimento HTTP local. O cookie de confiança é um segredo aleatório; somente seu SHA-256 é guardado no banco. O vínculo inclui senha, e-mail e atividade. Não é identificação física do navegador.

Refresh é rotativo com transação/bloqueio da sessão. O anterior tem tolerância de cinco segundos para requisições simultâneas: pode renovar access, mas não altera o cookie refresh novo. Fora dessa janela é rejeitado. A sessão no banco é verificada em todas as requisições, inclusive Bearer com sid válido usado por clientes de teste; não há aceitação de JWT sem sessão. Sair revoga somente aquela sessão. Trocar senha/e-mail, desativar ou excluir conta revoga todas; reativar não restaura sessões ou reconhecimentos. Logout preserva a confiança até sua expiração; Sair e remover acesso, no menu da conta, revoga esse reconhecimento e, após sucesso, encerra a sessão.

CSRF é exigido em todas as mutações de `/api/`, inclusive login, código, refresh, logout e recuperação. Exceção: links assinados de `/api/publico/`, que mantêm seu controle próprio. Enviar `X-CSRFToken` obtido em `/auth/csrf/` junto aos cookies; token/origem inválidos retornam 403 `csrf_falhou`. As origens do frontend devem estar explicitamente em CORS_ALLOWED_ORIGINS e CSRF_TRUSTED_ORIGINS. Não usar wildcard nem confiar em CORS como autorização. Respostas de `/auth/` têm Cache-Control private/no-store.

Angular mantém apenas identidade em memória, consulta `/me/` na restauração e após refresh e usa guards para navegação. O interceptor restringe cookies/CSRF à API configurada, sem acrescentar Bearer ou credenciais a terceiros/links públicos. Remove chaves legadas de tokens ao inicializar. O evento de sincronização no localStorage em HTTP é um marcador aleatório de login/logout, sem identidade ou credenciais, para sincronizar abas. Operações de login, código, me, refresh e logout são serializadas por Web Locks entre abas quando disponível; fallback serial por aba. A versão local da sessão impede respostas antigas de restaurarem identidade; a geração de refresh evita renovações duplicadas em 401 atrasados. Uma falha de rede no logout mantém a restauração bloqueada naquela aba até nova tentativa ou login explícito e oferece Tentar sair novamente; sem confirmação do servidor não se promete revogação.

Mock explícito guarda apenas o ID fictício em localStorage para sobreviver a reload; não usa tokens nem simula a segurança de cookies. HTTP nunca recorre ao mock. O backend continua sendo a autoridade de permissões, independentemente dos guards. Login com e-mail/código mantém limites da seção 2.6 das regras; desafios antigos são vinculados à credencial e o cache serializa seu consumo.

### Preferências de entrada

A dispensa de MFA é opt-in, desmarcada por padrão. MFA_DISPOSITIVO_HORAS=720 corresponde a 30 dias fixos desde a confirmação; login e refresh posteriores não renovam esse reconhecimento. A sessão continua com prazo absoluto de 12 horas. Logout revoga a sessão e exige senha no próximo acesso, preservando reconhecimento ainda válido; navegador diferente ou reconhecimento expirado exige senha e código. Sair e remover acesso revoga o reconhecimento e então encerra a sessão. O desafio mantém lembrar_horas por compatibilidade e a interface apresenta o período em dias quando múltiplo de 24.

Lembrar meu e-mail é independente e não altera o contrato HTTP. Chave localStorage `paroquia.email-lembrado.v1.<modo>`: somente string de e-mail válido, até 254 caracteres, normalizada sem espaços externos e em minúsculas. Começa desmarcada quando não existe preferência. Ao marcar, guarda o endereço válido informado; enquanto marcada, alterações válidas atualizam a preferência, e valores inválidos removem o salvo. Desmarcar remove imediatamente. Ao abrir o login, valida o salvo antes de preencher, nunca preenche a senha nem marca a dispensa do código. Armazenamento indisponível não impede login. Logout não apaga a escolha; não registrar esse dado em logs. Conta raiz com identificador legado continua podendo autenticar; esta preferência não amplia a validação do cadastro.

### Aviso de login por e-mail

Decisão do mantenedor em 08/11/2026: cada login concluído agenda um aviso ao endereço da conta, inclusive com navegador confiável ou MFA desativado. Enviar somente após emissão da sessão e commit; desafio/código pendente ou inválido, reenvio de código, refresh e restauração da sessão não geram esse aviso. O e-mail contém data e hora do evento em America/Sao_Paulo (horário de Brasília), IP e nome resumido do navegador, além da orientação para redefinir senha e procurar a secretaria se o acesso não for reconhecido. Não consultar cidade ou geolocalização; não incluir senha, códigos, tokens ou cabeçalho User-Agent bruto.

O aviso é assíncrono, pelo Celery e pelo e-mail já configurados. Falha de fila/SMTP não desfaz o login nem expõe metadados nos logs de falha; não há outbox, reenvio automático ou garantia de entrega. O horário é capturado na autenticação, não no processamento do worker. IP segue NUM_PROXIES do DRF: 0 usa a conexão direta; em produção, 1 pressupõe API interna e Caddy sobrescrevendo X-Forwarded-For com client_ip validado. IP inválido/ausente e navegador desconhecido têm indicação de indisponibilidade. Os metadados não autorizam acesso e não provam identidade ou localização.

## Reforço de autenticação: 08/11/2026

Implementação local autorizada pelo mantenedor: inatividade de 30 minutos e confirmação recente de cinco minutos. A sessão continua limitada a 12 horas. GET, polling, refresh e restauração não renovam atividade. O frontend registra cliques reais em botões, links e seletores, agrupados em até dez segundos, por POST explícito; digitação, movimento do mouse e simples permanência na página não renovam. O servidor é a autoridade do prazo; uma chamada não comprova presença física e scripts na origem comprometida podem simular atividade.

| Método e rota | Contrato |
| --- | --- |
| GET `/api/auth/atividade/` | `{agora,inativa_em,expira_em}`; consulta sem prorrogação |
| POST `/api/auth/atividade/` | `{}`; registra interação e retorna os mesmos prazos; nunca reativa sessão vencida |
| POST `/api/auth/confirmar/` | `{password}` → `{detail}` ou desafio MFA; depois `{desafio,codigo}` → `{detail}`. Não cria sessão nem confiança nova |
| GET `/api/auth/seguranca/` | `{sessoes:[{id,atual,navegador,criada_em,atividade_em,expira_em}],navegadores_confiaveis}`; somente dados do titular e acessos vigentes |
| POST `/api/auth/seguranca/` | `{operacao:"encerrar_outras"}` revoga outras sessões; `{operacao:"remover_navegadores"}` revoga todos os reconhecimentos e apaga o cookie apresentado, preservando sessões abertas |

Gravações em `/usuarios/`, `/grupos/`, `/acessos/` e `/coordenacoes/` e alterações da segurança própria exigem confirmação recente. Consultas GET não exigem essa confirmação. Sem ela: 403 `confirmacao_necessaria`. O frontend abre diálogo de senha e, com MFA habilitado, código mesmo em navegador confiável; somente após sucesso repete a operação uma vez, desde que a sessão não tenha mudado. Cancelar não executa a operação. Links de recuperação continuam com prova própria e sem exigir sessão anterior. Permissões e alcances continuam obrigatórios. A confirmação começa válida no login concluído e dura cinco minutos, sem ser renovada por atividade ou refresh. Desafios de confirmação são vinculados à sessão e não servem para login nem para confirmar outra sessão.

A interface avisa aos 28 minutos, com contagem e Continuar conectado. Fechar não renova. No vencimento, consulta o servidor antes de sair, pois outra aba pode ter registrado atividade; falha de rede no vencimento bloqueia a sessão local. Falha ao renovar antes do vencimento não altera o prazo. O limite absoluto de 12 horas prevalece, mesmo após Continuar conectado.

Confirmação e reenvio de MFA são serializados por desafio com advisory lock transacional PostgreSQL. Erro preserva a expiração original; reenvio válido cria código novo, com dez minutos próprios. Redis compartilhado é obrigatório em produção para desafios/throttle; a aplicação recusa configuração ausente. Não há renovação de código por tentativas incorretas.

Falhas de senha são contadas atomicamente por IP e identificador normalizado da conta, com chaves HMAC sem identificadores em claro. Janela de 15 minutos: a partir de cinco falhas, espera de 1s, 2s, 4s etc., até 300s, retornando 429 e Retry-After. Sucesso da senha limpa o contador da conta, preservando o IP. Não há bloqueio permanente. O limite do DRF continua adicional: login/código 10/min, sessão/refresh/atividade 120/min e saída/revogação do navegador 60/min, configuráveis nos escopos existentes onde aplicável.

Refresh substituído fora da tolerância de cinco segundos revoga a sessão, retorna 401 `refresh_reutilizado` e registra aviso sem tokens, IP ou destinatário. A tolerância mantém a regra de não sobrescrever o refresh mais novo. A revogação não afeta outras sessões da conta.

Migration `0025_seguranca_conta`: atividade, confirmação e nome resumido do navegador em SessaoUsuario; LimiteAutenticacao para contadores compartilhados. Sessões existentes recebem atividade no momento da migração, preservando expiração absoluta, e confirmação vazia. Google permanece fora do escopo. Nenhum endpoint retorna tokens ou segredos dos navegadores.

## Operações da gestão implementadas

Leituras (GET) exigem `acessos.consultar`; gravações exigem `acessos.gerenciar`; ambas sem pastoral, ou raiz. Isso não concede as demais permissões. O detalhe da conta inclui `acessos_por_nomeacao` (somente leitura).

| Operação | Contrato funcional |
| --- | --- |
| Consultar catálogo | Ações detalhadas, tipo fixo, dependências e textos em português |
| Listar contas | Somente contas comuns; não expor a raiz nem dados pessoais desnecessários |
| Selecionar Pessoa | Pessoa existente ou nova, sem obrigar Membro; uma conta por Pessoa |
| Criar conta | E-mail válido/único, Pessoa e configuração explícita; link inicial de senha |
| Editar conta/permissões | Substituir configuração validada, conferindo versão; raiz rejeitada por ID |
| Desativar/reativar | Atividade da conta independente de Membro; revogação imediata de acesso |
| Excluir conta | Preservar Pessoa e histórico; remover concessões da conta |
| Criar/editar/excluir modelo | Não alterar acessos de usuários já configurados; sem modelos iniciais |
| Prévia de aplicação | Mostrar mudanças reais de permitir/negar e alcance, sem persistir |
| Confirmar aplicação | Substituir integralmente e atomicamente permissões/alcances pela versão confirmada |

Prévia não autoriza aplicar uma configuração diferente em silêncio: conferir versões de usuário/modelo e reavaliar autorização no momento da confirmação. Mostrar Último modelo aplicado como histórico, inclusive após edição individual; exclusão do modelo não revoga a cópia.

Autoedição é permitida. Perda da própria gestão exige confirmação explícita na interface, também por aplicação ou Negar tudo; depois de salvar, retirar a gestão da interface e negar requisições subsequentes. Autoexclusão e autodesativação são proibidas na API. Não criar endpoints para manutenção web da raiz nem permitir esse efeito por Pessoa, Django Admin ou lote.

## Editor e alcance

Tabela com Permissão, Permitir, Negar e Pastoral/alcance. Sem pastoral: Não se aplica. Global: Todas as pastorais: ação global. Por pastoral: seletor múltiplo com etiquetas removíveis e opção Todas incluindo futuras. Não aceitar ação permitida sem alcance obrigatório, IDs inexistentes, códigos desconhecidos ou combinações inconsistentes.

Permitir tudo/Negar tudo só editam o formulário. Permitir tudo marca Todas as pastorais nas ações POR_PASTORAL e limpa suas seleções nominais; não concede ações futuras. As demais ações mantêm seu alcance fixo. Negar tudo preserva alcances. Dependências de consulta são selecionadas e explicadas no mesmo alcance; a API valida. Cancelar não grava.

## Transição e compatibilidade

- A rota antiga `PATCH /api/pessoas/{pessoa_id}/alterar-perfil/` e o pop-up Perfis de acesso foram removidos; não reintroduzir promoção/rebaixamento ou associação permanente a grupo.
- GET `/api/pessoas/` foi removido (migration 0023 / revisão de segurança). Pessoas sem conta aparecem só no catálogo da gestão.
- As rotas de pastorais continuam sendo catálogo de domínio; acesso passa a depender das permissões específicas, sem inferência de grupo ou conta administrativa.
- As permissões White-Label e de comunidades (`instituicao.consultar`, `instituicao.editar`, ambas `SEM_PASTORAL`, e `comunidades.consultar`, `comunidades.cadastrar`, `comunidades.editar`, `comunidades.excluir`, todas `GLOBAL`) seguem o mesmo princípio de negar por padrão para contas comuns e `GrupoModelo`, liberando automaticamente apenas para a conta raiz; ver [instituicao-comunidades.md](instituicao-comunidades.md).
- API, consumidor HTTP, mock, testes e documentação foram atualizados juntos. Falha HTTP não ativa mock nem simula sucesso.
- Não há exigência de preservar acessos antigos nos dados de teste; não executar limpeza como efeito de consultar a gestão ou iniciar sessão.

## Erros e validação

Preservar formato de erro do projeto: 400 validação, 401 sessão inválida, 403 ação/alcance negado, 404 recurso inexistente e 409 conflito de versão. A proteção de consulta da raiz deve evitar sua exposição e retorna 404 na gestão por ID.

Validar criação sem Membro, duplicidade de Pessoa/e-mail, raiz por ID e Pessoa, autoexclusão, autodesativação, autoedição, perda imediata de gestão, exclusão preservando Pessoa, aplicação concorrente, alcances por ação e permissão futura negada. Cobrir JWT real no backend, unitários frontend, mock, HTTP e E2E real relevantes. Execuções futuras não são comprovadas por este documento.

## Rotas e corpos da gestão

| Método/rota | Entrada e resposta |
| --- | --- |
| GET `/api/acessos/catalogo/` | `{permissoes:[{codigo,nome,alcance,dependencias}],pastorais:[{id,nome}],pessoas:[{id,nome_completo}]}`; pessoas sem conta, não anonimizadas e sem raiz |
| GET `/api/usuarios/` e GET `/api/usuarios/{id}/` | Lista sem paginação e objeto de conta, respectivamente |
| POST `/api/usuarios/` | `{email,pessoa_id,permissoes}` ou `{email,pessoa:{nome_completo,data_nascimento,telefone},permissoes}`; pessoa existente e nova são exclusivos; retorna conta |
| PATCH `/api/usuarios/{id}/` | `{version,email?,dados_pessoais?,pessoa_version?,permissoes?,confirmar_perda_gestao?}`; não transfere Pessoa. Dados pessoais exigem a versão da Pessoa e os alcances descritos abaixo. `membros.ocultar` permitido não vale para quem já é Membro (400) |
| DELETE `/api/usuarios/{id}/` | Corpo `{version}`; 204 |
| POST `/api/usuarios/{id}/atividade/` | `{version,conta_ativa}`; retorna conta |
| POST `/api/usuarios/{id}/aplicar-grupo/` | `{grupo_id}` gera prévia com antes/depois e token `previa`; repetir com `{grupo_id,previa,confirmar_perda_gestao?}` confirma e retorna conta |
| GET/POST `/api/grupos/` | Lista; criação `{nome,permissoes}` |
| PATCH/DELETE `/api/grupos/{id}/` | Edição `{version,nome?,permissoes?}` ou exclusão `{version}` |

Prévia assinada expira em dez minutos e confere versões da conta e modelo; alteração posterior exige nova prévia (409). Concessões são substituídas integralmente quando enviadas. Códigos duplicados/desconhecidos, tipos incorretos, alcance vazio permitido e dependências insuficientes retornam 400. Raiz retorna 404 nas operações da gestão. Versão ausente: 400; versão desatualizada: 409.

## Operação local e migração

Executar `python manage.py migrate`, depois `python manage.py criar_administrador`. A migration 0018 preserva pessoas/contas, remove perfis antigos, desmarca superusuários anteriores e cria o catálogo sem conceder acessos comuns ou criar modelos. Recuperação exclusiva pelo terminal: `python manage.py criar_administrador --redefinir`. Somente a raiz recebe `is_staff` para o Django Admin; esse painel também não permite manutenção web da raiz.

O e-mail inicial é enviado depois do commit, com senha inutilizável até definição pelo titular. Falha de envio não reverte a conta; não há outbox ou garantia de entrega. O fluxo de recuperação permite solicitar novo link para conta comum ativa.

A coluna Usuários dos modelos conta as contas comuns carregadas com ultimo_modelo_id igual ao ID do grupo, incluindo desativadas. Não representa membros permanentes do grupo. Excluir modelo anula o ID e preserva o nome histórico.

## Gestão simplificada de usuários em Membros

Contrato revisado em 06/11/2026, migration 0022. Códigos técnicos `coordenacoes.*` permanecem por compatibilidade, sem papéis fixos. A autorização exige `coordenacoes.gerenciar` (sem pastoral desde a migration 0023) ou `acessos.gerenciar`; a delegação usa a lista geral liberada pelo administrador. Na gestão simplificada, `GET /api/coordenacoes/` e a prévia só aceitam pessoas que já têm conta, pessoas sem vínculo de membro ou membros das pastorais em que o operador tem `membros.consultar` (fora disso, 404); conceder ou retirar acesso da própria conta retorna 403. A gestão completa de conta continua exigindo `acessos.gerenciar`.

| Rota | Entrada e resposta |
| --- | --- |
| GET /api/coordenacoes/ | Retorna `pode_configurar`, `pastorais:[{id,nome}]` como catálogo de rótulos para a prévia (sem campo seletor), `configuracoes:[{pastoral_id:null,version,modelos:[{id,nome}]}]`, `pessoas:[{id,nome,pastoral_id,tem_conta,conta_ativa}]`, `nomeacoes:[{id,version,usuario_id,pessoa_id,membro_id,nome,pastoral_id,modelo_nome}]`. A configuração tem um único item geral. Pastoral de Pessoa identifica vínculo de Membro quando houver; nas novas concessões é null e nas legadas é preservada. Campos membros/membro_id são legados e não representam filtros. |
| PUT /api/coordenacoes/configuracao/ | Apenas gestor completo/raiz. `{version,grupos:[id]}` confere versão da configuração geral. 200 com version e detail. Versão inicial 0, sem modelos liberados automaticamente. |
| PUT /api/coordenacoes/configuracoes/{pastoral_id}/ | Rota antiga rejeitada com 400 e orientação para recarregar. Não altera nenhuma configuração. |
| POST /api/coordenacoes/previa/ | Exatamente uma origem: `pessoa_id`, `pessoa:{nome_completo,data_nascimento,telefone?}` ou `membro_id` legado. Demais campos: `grupo_id,email?,nomeacao_id?`. E-mail exigido só para conta nova. `nomeacao_id` identifica a origem existente que será substituída e deve pertencer à Pessoa escolhida. Sem ID, usa/cria a origem geral da conta. Campo pastoral_id não é aceito (400: recarregar). Retorna `{previa,nome,modelo_nome,cria_conta,permissoes}` com cópia exata dos alcances do modelo. |
| POST /api/coordenacoes/nomear/ | Mesma entrada e token `previa`. Revalida política/modelo/versões, cria Pessoa e conta se necessário e substitui somente a origem selecionada. 200 com detail. Nenhum dado parcial nem convite em caso de falha. |
| POST /api/coordenacoes/{id}/retirar/ | `{version}`, confirma e remove só a origem identificada. Preserva conta e demais concessões. |

401 para sessão inválida; 403 para falta de capacidade, modelo não autorizado ou conta protegida/desativada; 404 para Pessoa, política, modelo ou concessão indisponível; 400 para dados inválidos, origem ambígua, entrada antiga, modelo administrativo bloqueado ou prévia inválida/expirada; 409 para prévia/versão desatualizada. Modelos vazios são válidos e não concedem ações operacionais. Nome e nascimento são obrigatórios para nova Pessoa; data futura é inválida.

Cópias existentes não herdam edições ou exclusão de modelos. A identidade autenticada retorna permissões efetivas; a gestão completa retorna permissões diretas e `coordenacoes` para distinguir origens. Migration 0022 preserva concessões e configurações antigas, mas a nova lista geral começa vazia para liberação explícita de alcances potencialmente mais amplos. Tokens da versão anterior não são reutilizados.

POST /api/usuarios/ aceita grupo_id opcional na criação, exclusivo de permissoes. A API bloqueia o modelo, copia os acessos e registra ultimo_modelo_id/nome/data na mesma transação da Pessoa e conta. Modelo inexistente retorna 404; combinar modelo e permissões retorna 400. PATCH não aceita grupo_id: contas existentes usam a aplicação com prévia. Criação sem modelo continua compatível com consumidores anteriores.


GET /api/usuarios/{id}/ e PATCH bem-sucedido acrescentam data_nascimento, telefone e pessoa_version para o formulário pessoal; a listagem permanece sem esses dados. PATCH aceita dados_pessoais:{nome_completo,data_nascimento,telefone?}, acompanhado de pessoa_version e version da conta. A edição não transfere pessoa_id. Versão pessoal desatualizada retorna 409; ausente retorna 400. Dados de Membro usam as validações existentes de telefone e responsável. Gravar exige acessos.gerenciar ou raiz; se a Pessoa for Membro, alterar dados_pessoais exige também membros.editar na pastoral dele (403 sem isso). A conta raiz permanece indisponível por ID. Trocar o e-mail avisa o endereço antigo e encerra as sessões da conta. Modelo é opcional no cadastro administrativo; sem grupo_id a conta nasce sem concessões.


Revisão de 07/11/2026, autorizada pelo mantenedor: editar dados pessoais de um responsável legal pela conta exige `acessos.gerenciar` e `membros.editar` em todas as pastorais dos membros vinculados, inclusive se a Pessoa também for Membro (nesse caso, exige também edição na própria pastoral). Sem alcance completo, a API retorna 403 e não grava nenhuma parte da edição. Responsável sem membros vinculados segue a regra de Pessoa sem Membro. Trocar somente o e-mail da conta não altera dados pessoais do responsável.

PATCH `/api/usuarios/{id}/`: e-mail já utilizado retorna HTTP 400 (`code=invalid`, `campos.email`), inclusive se a colisão ocorrer após a consulta preventiva. A edição inteira é revertida, incluindo dados pessoais e permissões; nenhum aviso de troca é enviado.

O e-mail de MFA apresenta o código de seis dígitos isolado em uma linha no início do corpo, para facilitar seleção e reconhecimento por leitores de e-mail. O botão nativo de copiar depende do aplicativo destinatário; não há garantia de exibição. O assunto não contém o código. O campo da interface mantém autocomplete=one-time-code, sem leitura automática da caixa de entrada.

### Encerramento individual de sessão

Revisão aprovada em 08/11/2026: POST /api/auth/seguranca/ também aceita {operacao:"encerrar_sessao",sessao_id:inteiro positivo}. Exige a mesma confirmação recente; revoga somente a sessão indicada pertencente ao titular. ID inválido retorna 400; inexistente ou de outra conta retorna 404 com a mesma mensagem. Encerramento repetido da própria sessão-alvo é idempotente enquanto a sessão chamadora estiver válida. Se o alvo é a sessão chamadora, apaga os cookies access/refresh. Não revoga confiança nem modifica outras sessões.

A tela /seguranca exibe somente sessões, com ação individual por linha. Na atual, Sair usa o logout existente. O bloco de navegadores confiáveis e a ação em lote saem da interface. As operações anteriores da API são preservadas por compatibilidade. Não houve alteração de modelo ou migration nesta revisão.
