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
- Contas administrativas, senhas, tokens JWT, links de redefinição de senha e,
  quando implementados, Magic Links dos membros.
- Integridade de cadastros, perfis, homologações, disponibilidades e escalas.
- Credenciais do banco, e-mail e futuros serviços externos de mensagens.

### Fronteiras de confiança

- O navegador, os parâmetros de URL, os filtros e todos os campos enviados pelo
  cliente são entradas não confiáveis. Validação e autorização devem ocorrer na API.
- A API usa JWT para usuários autenticados. Os perfis são combináveis e a permissão
  depende da ação; o acesso do coordenador é restrito à sua pastoral onde aplicável.
  Verifique tanto listagens quanto operações por ID e mudanças de vínculo.
- Recuperação/definição de senha são entradas públicas. Preserve validação de token,
  validade e uso previsto, sem revelar se uma conta existe na resposta de recuperação.
- Magic Links são uma funcionalidade planejada. Quando entregues, devem conceder
  somente a operação e o contexto previstos, com validade e proteção contra reuso
  indevido; não devem expor identificadores sequenciais como credencial de acesso.
- PostgreSQL e segredos pertencem ao servidor; o bundle Angular e o protótipo
  publicado não podem carregar credenciais. CORS não substitui autorização.
- Mensagens enviadas a serviços externos saem do domínio da aplicação. Limite os
  dados ao necessário e confira o destinatário; avisos de menores são dirigidos ao
  responsável. Use falsos/interceptação nos testes, sem envios reais.

### Regras de proteção e riscos a procurar

- Não aceitar perfis, aprovação ou consentimento atribuídos pelo cliente em operações
  que não autorizem expressamente sua alteração. O cadastro administrativo não coleta
  consentimento: `data_consentimento_lgpd` começa vazia; o aceite está previsto no
  Magic Link pelo membro ou responsável.
- Evitar vazamento de dados, senhas ou tokens em respostas, logs, URLs de terceiros,
  traces de navegador e artefatos de CI. Protótipos e fixtures devem usar dados fictícios.
- Manter credenciais em variáveis de ambiente. Exemplos locais não autorizam uso de
  segredos de desenvolvimento em produção nem `DEBUG` ligado com dados reais.
- Revisar migrations destrutivas, alterações que contornem o controle de versão e
  efeitos externos disparados antes do commit. Não presumir que uma futura base
  hospedada seja descartável por existirem limpezas antigas de dados de teste.

### Estado atual e limites

O gateway de WhatsApp atual é um cliente de console que imprime destinatário e
mensagem. Ele é destinado ao desenvolvimento com dados fictícios; isso não define
uma política aceitável de logs para produção. A integração real de mensagens,
Magic Links e outras partes do planejamento precisam de revisão quando entregues.
Não trate essas funcionalidades futuras como controles já existentes.

Revisões automatizadas complementam testes, proteção de branch e aprovação humana.
Não há garantia de ausência de vulnerabilidades quando uma revisão não gera comentários.
