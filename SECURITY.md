# Segurança

## Monitoramento externo

A entrada externa de `/api/health/` exige lista de IPs e Basic Auth no Caddy,
com segredo exclusivo e hash fora do Git. Compose exige as variáveis de configuração;
não reutilize credencial administrativa. IPs do UptimeRobot são compartilhados entre
clientes e não substituem autenticação. Não autentique por User-Agent.

Preserve o NSG restrito à Cloudflare e a porta do Django interna. Caddy só confia
no IP encaminhado por proxies Cloudflare conhecidos. Não use `private_ranges` como
lista de clientes ou proxies em produção. Regra Cloudflare adicional deve bloquear
IPs fora da lista apenas no caminho de saúde, sem liberar o provedor para toda API.
Manter a lista revisada e ignorar cache para esse caminho são passos operacionais.

A rota retorna apenas saúde geral, sem dados pessoais ou erros internos; limita
SQL a dois segundos, aceita GET/HEAD e tem limite local de 60/min por origem/processo,
independente de Redis. Loopback real é isento para preservar Docker. Erros 401/403
do proxy e 429/503 da aplicação precisam ser tratados como falha pelo monitor.
Os limites não substituem controles de carga da Cloudflare. A configuração local
não comprova a regra de firewall nem o estado de produção. Detalhes no
[contrato](docs/contracts/monitoramento.md). Authenticated Origin Pulls não foi ativado.

## Reporte de vulnerabilidades

Comunique suspeitas de vulnerabilidade ao mantenedor por um canal privado já
combinado com ele. Se a opção de reporte privado estiver habilitada no GitHub,
ela também pode ser utilizada. Não publique dados pessoais, tokens, credenciais
ou passos de exploração contendo dados reais em issues ou comentários de PR.

Inclua a referência do commit/branch, a área afetada, o impacto e passos mínimos
de reprodução com dados fictícios. Não envie senhas, arquivos `.env` ou cópias do
banco. O projeto está em desenvolvimento incremental; este documento não promete
prazos de atendimento nem suporte a versões antigas.

## Contexto para revisão de segurança

Este arquivo também serve de contexto de ameaças para revisões. Ele descreve os
limites esperados, não certifica que todos os controles estejam implementados.

### Ativos protegidos

- Dados pessoais dos membros e responsáveis, incluindo nomes, nascimento,
  telefones, vínculo com a pastoral e registro de consentimento.
- Contas administrativas, senhas, tokens JWT, códigos do segundo fator, links de
  redefinição de senha e Magic Links dos membros (disponibilidade, ciência e LGPD).
- Integridade de cadastros, perfis, homologações, disponibilidades e escalas.
- Credenciais do banco, do e-mail e da Evolution API, e a sessão do WhatsApp pareado.

### Fronteiras de confiança

- O navegador, os parâmetros de URL, os filtros e todos os campos enviados pelo
  cliente são entradas não confiáveis. Validação e autorização devem ocorrer na API.
- A API usa JWT para usuários autenticados, com refresh rotativo e cancelado no logout.
  Com `DJANGO_DEBUG=false`, o login exige por padrão um código enviado por e-mail
  (`MFA_EMAIL`). A autorização implementada usa permissões e alcances por ação,
  consultados no servidor a cada requisição. Verifique listagens, IDs, agregações e mudanças de vínculo
  contra a concessão atual no servidor, sem confiar em claims antigas.
- Recuperação/definição de senha são entradas públicas. Preserve validação de token,
  validade e uso previsto, sem revelar se uma conta existe na resposta de recuperação.
- Magic Links são entradas públicas, sem sessão e com limite de requisições. Cada token
  é assinado com `SECRET_KEY` e tem finalidade própria, e só concede a operação e o
  contexto dela. A disponibilidade vale até o fim da coleta; a ciência, até o início da
  missa, deixando de valer se a escalação for removida; o aceite LGPD, por 30 dias.
  A assinatura é a credencial: o ID do membro vai legível no token e não pode bastar
  para acessar nada. Revalide sempre a situação do membro ao usar o link.
- PostgreSQL e segredos pertencem ao servidor; o bundle Angular e o protótipo
  publicado não podem carregar credenciais. CORS não substitui autorização.
- Mensagens enviadas a serviços externos saem do domínio da aplicação. Limite os
  dados ao necessário e confira o destinatário; avisos de menores são dirigidos ao
  responsável. Use falsos/interceptação nos testes, sem envios reais.

### Regras de proteção e riscos a procurar

- Não aceitar perfis, aprovação ou consentimento atribuídos pelo cliente em operações
  que não autorizem expressamente sua alteração. O cadastro administrativo não coleta
  consentimento: `data_consentimento_lgpd` começa vazia para Pessoa nova; reutilizar Pessoa preserva o aceite existente. Um novo aceite é feito pelo membro
  ou responsável no Magic Link de LGPD.
- Evitar vazamento de dados, senhas ou tokens em respostas, logs, URLs de terceiros,
  traces de navegador e artefatos de CI. Protótipos e fixtures devem usar dados fictícios.
- Manter credenciais em variáveis de ambiente. Exemplos locais não autorizam uso de
  segredos de desenvolvimento em produção nem `DEBUG` ligado com dados reais.
- Revisar migrations destrutivas, alterações que contornem o controle de versão e
  efeitos externos disparados antes do commit. Não presumir que a base hospedada
  seja descartável por existirem limpezas antigas de dados de teste.
- Rotinas de anonimização apagam dados pessoais de forma definitiva e devem preservar
  o histórico de escalas sem deixar dado identificável.

### Estado atual e limites

O envio de WhatsApp tem três clientes, escolhidos por `WHATSAPP_BACKEND`. `evolution`
envia pelo gateway Evolution API (serviço opcional sob `profiles: ["evolution"]` no
`deploy/docker-compose.vps.yml`). `manual` usa `ManualWhatsAppClient`, sem chamadas de
rede nem registro de mensagens, telefones ou tokens em logs, e delega o envio ao
operador via links `wa.me`. `console` imprime e registra em log o destinatário e a
mensagem completa, inclusive Magic Links válidos: é só para desenvolvimento com dados
fictícios, nunca para produção.

Superfície e mitigações das rotas autenticadas do modo manual (`GET /api/escalas-mes/{id}/links-coleta/`, `GET /api/membros/links-lgpd/`, `GET /api/membros/{id}/link-lgpd/` e `POST /api/membros/{id}/enviar-aviso/` em `WHATSAPP_BACKEND=manual`):

- **Autorização e alcance:** exigem `disponibilidades.consultar`, `lgpd.reenviar` ou `membros.enviar_aviso`, sempre filtrados pelo alcance por pastoral do usuário autenticado. Parâmetro `?pastoral=` fora do alcance retorna `403`, e parâmetro inválido (incluindo dígitos não-ASCII em `links-lgpd`) retorna `400`.
- **Proteção contra cache e persistência:** todas essas respostas enviam `Cache-Control: no-store, private`. No frontend, `memoriaTelasInterceptor` exclui `links-coleta`, `links-lgpd`, `link-lgpd` e `whatsapp` do cache em memória. Nenhum token, link, mensagem, nome ou telefone é gravado em `localStorage` ou logs (a marcação "Link enviado" guarda apenas IDs numéricos inteiros).
- **Abertura segura de links externos:** `urlWhatsappSegura()` exige protocolo `https:` e hostname exato `wa.me` antes de abrir a conversa, e todas as chamadas `window.open` usam `noopener,noreferrer`.
- **Menores e ausência de telefone:** menores de 18 anos recebem `para_responsavel: true` com nome e telefone do responsável legal; sem telefone válido, a API retorna `sem_telefone: true` e `wa_url: ""`. Contrato completo em [whatsapp-manual.md](docs/contracts/whatsapp-manual.md).

Limites conhecidos dos controles atuais:

- Magic Links não são de uso único: quem obtiver o link pode usá-lo até ele expirar.
  Eles trafegam na URL e passam pelo WhatsApp.
- Trocar `SECRET_KEY` invalida os links já enviados.
- Sessão e reconhecimento do navegador usam cookies HttpOnly; CSRF é exigido nas mutações da API. XSS ainda pode executar ações no navegador, embora não consiga ler diretamente esses cookies.
- Não há outbox nem garantia de entrega: falha do Redis ou do gateway exige reenvio.

Este arquivo descreve o estado conferido no código, não uma auditoria. Funcionalidades
ainda planejadas, como relatórios de assiduidade, precisam de revisão quando entregues.

Revisões automatizadas complementam testes, proteção de branch e aprovação humana.
Não há garantia de ausência de vulnerabilidades quando uma revisão não gera comentários.

## Autorização implementada

Referência normativa: [regras, seção 2](docs/REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo). Os controles abaixo estão presentes no código local; essa leitura não equivale a uma auditoria ou implantação.

- Uma única raiz, com todas as ações atuais/futuras, criada e mantida pelo terminal. Não expor na gestão nem permitir manutenção por API, Django Admin, Pessoa vinculada, lote ou tentativas diretas de ID. Impedir criação de segunda raiz e elevação pela interface.
- Contas comuns usam concessões explícitas por ação. Gerenciar usuários e grupos é poder de conceder qualquer ação, inclusive a si mesmo; não é liberação automática de outras áreas. Essa capacidade deve ser tratada como altamente privilegiada.
- Grupos são modelos copiados, sem herança. Prévia/confirmar substitui integralmente com validação de versão; mudança posterior do modelo não revoga nem acrescenta acessos anteriores.
- Negar por padrão; novas permissões negadas, exceto raiz. Todas as pastorais é alcance explícito por ação e inclui futuras; lista nominal não inclui.
- Validar dependências e alcance em API, filtros, IDs, destino de edição, PDFs e agregações. Leitura auxiliar de gestão não autoriza consulta operacional de membros.
- Atividade da conta independente do membro. Revogação, desativação e exclusão valem em sessões abertas. Não permitir respostas concorrentes restaurarem acessos antigos.
- Gestor pode retirar sua própria gestão após confirmação; proibir autoexclusão/autodesativação. Raiz é recuperação administrativa.
- Primeiro acesso por link de senha, sem senha do gestor; contas comuns aceitam termo e somente raiz é isenta. Preservar MFA e limites existentes.
- Exclusão de conta preserva Pessoa/Membro; anonimização de Pessoa remove conta e deve respeitar proteção da raiz. Nenhum reset, envio real ou acesso a produção foi executado nesta etapa documental.

### Delegação de coordenação

A capacidade coordenacoes.gerenciar (sem pastoral) habilita a gestão simplificada. O operador não concede nem retira acesso da própria conta e só escolhe pessoas que já têm conta, pessoas sem vínculo de membro ou membros das pastorais em que consulta membros. Por decisão explícita do mantenedor, o operador pode aplicar qualquer modelo da lista geral autorizada, mesmo fora das próprias pastorais. Não recebe gestão completa nem novas consultas operacionais. Somente acessos.gerenciar configura a lista geral. O servidor ignora concessões enviadas pelo operador: deriva a cópia exclusivamente de um modelo atualmente autorizado e rejeita modelos com gestão de acessos ou de coordenação. Ações globais devem ser autorizadas pelo administrador e exibidas como globais na prévia, incluindo consultas amplas necessárias.

Prévia assinada, vinculada ao operador e às versões dos objetos, validade de cinco minutos e nova autorização na confirmação. Bloquear a política geral, modelo, Pessoa e conta para serializar alterações; aplicar versão na configuração e retirada. Excluir a raiz dos candidatos e negar nomeação por ID, bem como alteração de conta existente por essa rota. Novas contas usam convite após commit, sem senha exposta ao operador. Listagens fornecem apenas nomes e dados de estado necessários, não e-mails existentes.

As cópias ficam em NomeacaoCoordenacao e as concessões diretas em PermissaoUsuario. A autorização usa a união por requisição, sem confiar em permissões antigas do JWT. Retirar uma nomeação não edita a concessão direta nem exclui a conta. O editor administrativo informa as origens adicionais; negar uma concessão direta não bloqueia uma fonte de coordenação ainda vigente.

A gestão simplificada é apresentada como Usuários em Membros e aceita Pessoas sem Membro. A autoridade de listagem desses dados mínimos decorre da capacidade de delegação no alcance escolhido; não expor contatos ou nascimento de Pessoas existentes. Não tratar um membro pendente, inativo ou fora do alcance como pessoa sem Membro para contornar a verificação. Raiz continua excluída e bloqueada por ID. Novos dados pessoais são validados na API e vinculados à prévia por hash, com criação atômica somente na confirmação. Não criar filiação de Membro automaticamente nem permitir editar dados pessoais existentes por essa rota.


A edição de dados pessoais na gestão completa exige acessos.gerenciar e, para Membros, membros.editar na pastoral, mantém raiz protegida e não transfere vínculo de Pessoa. Nascimento, telefone e versão pessoal são retornados somente no detalhe autorizado e na resposta de edição, sem ampliar a listagem. A API bloqueia e confere a versão de Pessoa, reutiliza as validações de Membro e reverte integralmente erros junto da conta.

A cópia simplificada conserva os alcances exatos do modelo, sem recorte ou ampliação. A nova política geral inicia vazia, preservando dados antigos sem migrar liberações locais para uma autorização mais ampla. Concessão alvo deve pertencer à Pessoa escolhida; não confiar no ID enviado pelo cliente.

## Sessões e segundo fator (revisão de 06/11/2026)

- Trocar senha/e-mail, desativar ou excluir conta revoga sessões e navegadores no banco. Access e refresh anteriores passam a ser rejeitados, inclusive após reativação. Tokens JWT precisam de sid de sessão vigente.
- Reconhecimento do navegador usa cookie HttpOnly e segredo aleatório cujo hash é guardado no banco. Continua exigindo senha e dura por padrão sete dias; logout preserva reconhecimento, mas Sair e remover acesso o revoga.
- Reenvio do código: espera de 60 s, até 3 por desafio, código anterior invalidado e limite de requisições do escopo `login`.
- Troca de e-mail pela gestão avisa o endereço antigo.



Revisão de 07/11/2026, autorizada pelo mantenedor: editar dados pessoais de um responsável legal pela conta exige `acessos.gerenciar` e `membros.editar` em todas as pastorais dos membros vinculados, inclusive se a Pessoa também for Membro (nesse caso, exige também edição na própria pastoral). Sem alcance completo, a API retorna 403 e não grava nenhuma parte da edição. Responsável sem membros vinculados segue a regra de Pessoa sem Membro. Trocar somente o e-mail da conta não altera dados pessoais do responsável.


## Cookies, revogação e CSRF: 08/11/2026

Sessões e navegadores reconhecidos foram migrados para cookies host-only HttpOnly, SameSite=Lax e Secure em produção. A migration 0024 preserva dados existentes, mas não aceita JWTs ou confiança anteriores. Remover credenciais legadas no frontend; não retorná-las em JSON nem armazená-las no localStorage. O marcador de comunicação entre abas não contém credenciais e não autoriza ninguém. Detalhes e formatos no [contrato](docs/contracts/frontend-auth.md#autenticação-por-cookies-e-sessão-revogável).

Cada requisição confere sessão não revogada, prazo absoluto, atividade e vínculo com a credencial atual. Logout revoga no banco antes de apagar cookies, rejeitando cópias do access. Trocar senha/e-mail ou atividade serializa a alteração da conta e revoga sessões/reconhecimentos. Reativação não restaura nenhum deles. O segredo do navegador tem 256 bits aleatórios e somente seu hash SHA-256 é persistido. Reconhecimento não é vínculo físico com equipamento: cópia do cookie mais senha ainda é risco. Não usar confiança em computador compartilhado.

CSRF protege todas as mutações da API administrativa e de autenticação, inclusive login/logout, independentemente de cookies ou Bearer. Validar token e Origin/Referer; somente links públicos assinados são exceção. Cookies não têm Domain amplo. A API não pode ficar exposta fora do proxy esperado; produzir Secure=false ou liberar origens indiscriminadamente enfraquece o controle. O frontend público e a API devem usar os domínios de produção do mesmo site. Previews pages.dev são cross-site e não são suportados pelo SameSite=Lax; usar proxy de desenvolvimento ou domínio de teste próprio, sem enfraquecer cookies de produção.

Web Locks serializa operações de autenticação entre abas nos navegadores que suportam a API; fallback serial por aba. O servidor aceita o refresh anterior por cinco segundos para concorrência, emitindo apenas access nessa repetição para não sobrescrever o refresh atual. Esse intervalo é uma tolerância explícita de replay, não detecção de roubo. Cookies HttpOnly não impedem XSS de executar ações autenticadas; preservar CSP, escape e validação de entrada. Falha de rede no logout impede prometer revogação: a interface informa o erro e permite tentar sair novamente.

Avisos de login continuam assíncronos após commit, sem geolocalização ou credenciais no conteúdo. IP segue NUM_PROXIES e o Caddy; navegador é nome resumido não confiável. Metadados transitam por broker e SMTP: restringir acesso e retenção. Não há outbox/reenvio automático ou garantia de entrega. EMAIL_TIMEOUT limita operações SMTP (padrão dez segundos). Testes usam dados fictícios, locmem e broker em memória; produção não foi alterada.


### Preferências de entrada: sete dias

A configuração padrão de reconhecimento passa para 168 horas, com seleção explícita. É dispensa somente do código, sem sessão de sete dias: cada sessão continua limitada a 12 horas e cada novo login exige senha. O prazo do reconhecimento não desliza com logins ou refreshes. Logout preserva reconhecimento; Sair e remover acesso, troca de senha/e-mail ou desativação continuam revogando-o. Ao atualizar, rever MFA_DISPOSITIVO_HORAS no ambiente; a mudança do padrão no código não sobrescreve uma configuração existente de 24 horas nem prolonga reconhecimentos já emitidos.

Lembrar meu e-mail guarda exclusivamente endereço válido por escolha do titular no localStorage separado por modo. É dado pessoal acessível ao JavaScript e a quem usar esse perfil do navegador, não uma credencial; recomendar não marcar em dispositivo compartilhado. Desmarcar remove o valor; logout preserva a preferência. Não guardar senha, código, tokens ou identidade completa junto do endereço. Google permanece adiado; a decisão posterior de inatividade está descrita na seção Reforço de sessão.

## Reforço de sessão: 08/11/2026

Inatividade de 30 minutos é validada no servidor por atividade explícita; polling/GET/refresh não prolongam o prazo, nem o máximo absoluto de 12 horas. O aviso aos 28 minutos é auxiliar; não confiar no relógio local para autorizar. Outras abas consultam o prazo do servidor antes de revogar a sessão. Não há comprovação de presença física nem proteção de inatividade contra XSS que execute na própria origem.

Gestão de contas/modelos/coordenações e revogação de acessos próprios exigem confirmação recente (cinco minutos), por senha e código quando MFA ligado. O reconhecimento de sete dias não dispensa essa confirmação. Desafios possuem finalidade e sessão; não servem para login. Recuperação por link conserva sua prova própria. A tela /seguranca só retorna sessões e contagem de navegadores do titular, sem segredos, IP bruto ou acesso a dados de outra conta.

Advisory locks PostgreSQL serializam MFA e contadores de falhas. Redis compartilhado é obrigatório em produção; ausência impede inicialização. Reenvio e consumo do código são exclusivos; erro não renova validade. Contadores de falhas por conta/IP guardam somente chaves HMAC e expiram pela rotina horária após um dia; não armazenar credenciais nem imprimir identificadores nos logs. Reutilização de refresh fora da tolerância revoga a sessão e gera aviso sem credenciais. Sessões concorrentes legítimas continuam usando a janela de cinco segundos e Web Locks. Detalhes e limites no contrato de autenticação.

Encerramento individual: API limita o alvo ao titular autenticado e exige confirmação recente, com mesma resposta 404 para sessão inexistente ou alheia. Somente o alvo é revogado; access/refresh são apagados se o alvo é a sessão chamadora. A confiança do navegador continua independente.

Reutilização de Pessoa no cadastro de membro exige membros.cadastrar e acessos.gerenciar. Lista mínima de ID/nome, detalhe restrito à seleção elegível, raiz excluída e responsáveis de membros fora do alcance não expostos. A API não confia em campos somente de leitura do frontend: valida ID/versão, bloqueia a Pessoa e revalida antes de criar a filiação. Telefone ausente de responsável só pode mudar com membros.editar em todas as pastorais relacionadas. Não transfere vínculo nem concede consentimento pelo cliente.

## Identidade White-Label, logotipo e comunidades

- **Controle de acesso:** `instituicao.consultar` e `instituicao.editar` (`SEM_PASTORAL`) e `comunidades.consultar`, `comunidades.cadastrar`, `comunidades.editar` e `comunidades.excluir` (`GLOBAL`) nascem negadas por padrão em todas as contas comuns e `GrupoModelo`; apenas a conta raiz recebe acesso automático. A rota auxiliar `GET /api/comunidades/escolha/` exige conta autenticada com pelo menos uma permissão operacional aplicável e retorna apenas ID, nome e sigla de comunidades ativas.
- **Rota pública sem PII:** `GET /api/publico/instituicao/` é pública (`AllowAny`, throttle `publico`) e retorna exclusivamente textos institucionais, cor, modelo de PDF, `logo_url` e o booleano `usa_comunidades`, sem dados pessoais. `PATCH /api/configuracoes/instituicao/` exige `version` para bloqueio otimista (`409 conflito_versao`).
- **Upload e entrega segura de logotipo:** `POST /api/configuracoes/instituicao/logo/` aceita apenas upload `multipart/form-data` (sem URL externa, evitando SSRF) de `PNG`, `JPEG` ou `WEBP` até 256 KB (`262.144` bytes) e dimensões de origem até `4096×4096`. O servidor verifica a imagem com `Pillow`, redimensiona para no máximo `512×512` e gera uma cópia limpa apenas dos pixels (removendo EXIF, comentários, perfis ICC e chunks auxiliares). SVG, HTML e arquivos inválidos são rejeitados com `400` (anti-XSS). `GET /api/publico/instituicao/logo/` responde com o `Content-Type` da imagem re-encodada, `Content-Disposition: inline`, `ETag` e `X-Content-Type-Options: nosniff`.
- **Tokens visuais e LGPD:** `cor_primaria` é validada no servidor e no cliente no formato `#RRGGBB` com razão de contraste WCAG AA `>= 4,5:1` contra branco; o frontend preserva `security.autoCsp: true` ao aplicar variáveis CSS. O termo jurídico `/termos/termo-lgpd-v2.pdf` permanece estático; apenas os textos explicativos da interface são parametrizáveis.
- **Isolamento em PDF e proteção contra marcação:** textos dinâmicos da instituição e comunidades passam por `xml.sax.saxutils.escape()` antes de entrar no ReportLab. No modelo `grade_pastorais`, as colunas de pastorais, missas e escalações são filtradas estritamente pelo alcance autorizado de `escalas.exportar_pdf` (e `?pastoral=`); o PDF individual enviado por WhatsApp mantém sempre o layout compacto com apenas as participações do próprio membro.
