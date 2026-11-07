# Monitoramento de disponibilidade

`GET /api/health/` e `HEAD /api/health/`. Sem parâmetros ou sessão de usuário.
Verifica PostgreSQL com `SELECT 1`, em transação com `statement_timeout` local
de dois segundos. O estabelecimento da conexão segue o timeout de cinco segundos
do backend; o limite de SQL não é um limite total de duração da requisição.

| HTTP | Resposta GET | Significado |
| --- | --- | --- |
| 200 | `{"status":"ok"}` | API e consulta básica ao PostgreSQL disponíveis |
| 503 | `{"detail":"Serviço temporariamente indisponível.","code":"servico_indisponivel"}` | Erro de banco sem detalhes internos |
| 429 | Formato de erro padrão da API | Limite de saúde excedido |
| 405 | Erro de método | Método diferente de GET/HEAD |

HEAD tem os mesmos estados, sem corpo. Respostas usam `Cache-Control: no-store, private`.
Não comprova Redis, Celery, Evolution, entrega de mensagens, disco, CPU ou
funcionamento integral dos fluxos.

## Entrada externa

O Caddy protege `/api/health`, `/api/health/` e seus subcaminhos: IP autorizado
**e** Basic Auth exclusivo são obrigatórios antes do encaminhamento.
IP fora da lista recebe 403; credencial ausente/incorreta recebe 401; método de
escrita recebe 405. Erros do proxy não seguem o JSON da aplicação.

`HEALTH_ALLOWED_IPS` contém IPs/CIDRs oficiais revisados, separados por espaço.
Usuário em `HEALTH_BASIC_USER` e hash em `HEALTH_BASIC_HASH`; senha somente no
monitor e no armazenamento seguro do operador. HTTPS obrigatório em produção.
Credencial não é uma conta Django e não concede acesso a outras rotas.

Cloudflare é o único proxy confiável de produção; `client_ip` é derivado do
`CF-Connecting-IP` apenas quando o par remoto pertence à rede confiável. A porta
8000 permanece interna. A checagem Docker usa loopback diretamente, sem Basic Auth.

Limite adicional no Django: 60 requisições/minuto por origem, por processo,
armazenado em memória e independente do Redis. Loopback real do container é isento;
cabeçalhos não concedem essa isenção. Não é proteção distribuída contra DDoS.

Consulte [deploy](../../deploy/README.md#monitoramento-externo--desenvolvimento-primeiro).
Use monitor HTTP(S), método GET, sucesso 200 e alertas de queda/recuperação.
Não habilite 401/403 como sucesso e não use credenciais na URL.
