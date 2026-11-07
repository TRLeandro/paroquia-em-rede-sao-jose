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
  (`MFA_EMAIL`). A evolução aprovada substitui perfis fixos por permissões e alcances por ação,
  ainda pendentes de implementação. Verifique listagens, IDs, agregações e mudanças de vínculo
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
  consentimento: `data_consentimento_lgpd` começa vazia; o aceite é feito pelo membro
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

O envio de WhatsApp tem dois clientes, escolhidos por `WHATSAPP_BACKEND`. `evolution`
envia pelo gateway Evolution API e é o valor de exemplo para produção. `console`
imprime e registra em log o destinatário e a mensagem completa, inclusive Magic Links
válidos: é só para desenvolvimento com dados fictícios, nunca para produção.

Limites conhecidos dos controles atuais:

- Magic Links não são de uso único: quem obtiver o link pode usá-lo até ele expirar.
  Eles trafegam na URL e passam pelo WhatsApp.
- Trocar `SECRET_KEY` invalida os links já enviados.
- Tokens da sessão ficam no `localStorage`, acessível por JavaScript em caso de XSS.
- Não há outbox nem garantia de entrega: falha do Redis ou do gateway exige reenvio.

Este arquivo descreve o estado conferido no código, não uma auditoria. Funcionalidades
ainda planejadas, como relatórios de assiduidade, precisam de revisão quando entregues.

Revisões automatizadas complementam testes, proteção de branch e aprovação humana.
Não há garantia de ausência de vulnerabilidades quando uma revisão não gera comentários.

## Autorização-alvo aprovada — implementado nesta branch

Referência normativa: [regras, seção 2](docs/REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo). Não considerar os controles abaixo implementados antes da entrega e de seus testes.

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

- Definir ou redefinir senha, trocar o e-mail, desativar ou excluir a conta colocam na lista de bloqueio todos os refresh tokens emitidos. Access tokens já emitidos duram no máximo 30 minutos e são recusados na hora quando a conta fica inativa, porque a conta é conferida a cada requisição.
- Navegador lembrado no segundo fator: token assinado (`MFA_DISPOSITIVO_HORAS`, padrão 24 h, 0 desativa) que não dispensa a senha, vale só para a conta que o gerou e cai ao trocar senha, e-mail ou atividade. Fica no localStorage; a CSP é a proteção contra leitura por script injetado.
- Reenvio do código: espera de 60 s, até 3 por desafio, código anterior invalidado e limite de requisições do escopo `login`.
- Troca de e-mail pela gestão avisa o endereço antigo.



Revisão de 07/11/2026, autorizada pelo mantenedor: editar dados pessoais de um responsável legal pela conta exige `acessos.gerenciar` e `membros.editar` em todas as pastorais dos membros vinculados, inclusive se a Pessoa também for Membro (nesse caso, exige também edição na própria pastoral). Sem alcance completo, a API retorna 403 e não grava nenhuma parte da edição. Responsável sem membros vinculados segue a regra de Pessoa sem Membro. Trocar somente o e-mail da conta não altera dados pessoais do responsável.
