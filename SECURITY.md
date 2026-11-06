# Segurança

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
  (`MFA_EMAIL`). Os perfis são combináveis e a permissão depende da ação; o acesso do
  coordenador é restrito à sua pastoral onde aplicável. Verifique tanto listagens
  quanto operações por ID e mudanças de vínculo.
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
