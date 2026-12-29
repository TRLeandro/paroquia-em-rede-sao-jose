# Deploy em produção

## Monitoramento externo: desenvolvimento primeiro

Contrato em [monitoramento](../docs/contracts/monitoramento.md). Esta entrega não
altera a VM nem cria monitores externos. Testar primeiro localmente com dados fictícios.

### Testes automatizados locais

Com Podman ativo e dependências Python instaladas, na raiz do repositório:

```powershell
./deploy/test-monitoramento.ps1
```

O script inicia dois Caddy efêmeros nas portas de loopback 18085/18087, compartilha
o mesmo controle de acesso da produção e simula somente a resposta da API. Usa
senha fictícia fixa exclusivamente nos testes e remove seus containers ao terminar.
Confere 200, 401, 403, 405, ausência de cache e cabeçalhos de IP falsificados.
Não confere Cloudflare/NSG ou o banco real. Para testar Django/PostgreSQL, execute
`python manage.py test tests.api.test_health` em banco local de teste, seguindo
as instruções do backend, sem usar produção.

### Teste manual com o Django de desenvolvimento

Gere uma senha exclusiva; não a envie no chat nem a salve no Git. Gere o hash
interativamente: `podman run --rm -it caddy:2-alpine caddy hash-password`.
O ambiente abaixo sobe Django, Caddy e banco descartável na mesma rede, sem usar
o banco do projeto ou `.env`. Execute na raiz, em PowerShell:

```powershell
$env:HEALTH_BASIC_HASH = Read-Host 'Cole o hash gerado pelo Caddy'
podman compose -p paroquia-monitoramento-dev -f deploy/docker-compose.monitoramento-dev.yml up --build
```

Em outro terminal: `curl.exe --user monitoramento http://127.0.0.1:8085/api/health/`
(curl pede a senha). Sem credencial deve retornar 401. Ao terminar, use
`podman compose -p paroquia-monitoramento-dev -f deploy/docker-compose.monitoramento-dev.yml down`.
Docker Compose também pode ser usado substituindo `podman` por `docker`.
O banco é temporário e não contém cadastros: este ambiente valida somente saúde.
HTTP e `private_ranges` são exclusivos desse teste publicado no loopback.
UptimeRobot externo não alcança localhost: validar o monitor real exige ambiente
de homologação acessível por HTTPS ou a futura implantação autorizada.

### Aplicação futura em produção

1. Preencha `HEALTH_BASIC_USER`, `HEALTH_BASIC_HASH` e `HEALTH_ALLOWED_IPS` no
   `deploy/.env` protegido. Use a lista atual de IPv4 **e** IPv6 de
   [origens oficiais](https://uptimerobot.com/help/locations/), separadas por espaço.
   Nunca use `private_ranges`, `0.0.0.0/0` ou `::/0`. Revise periodicamente; IPs
   mudam e lista antiga pode gerar alerta falso. Não atualize a lista durante requests.
2. Compose exige essas variáveis; prepare-as **antes** do próximo deploy. O novo
   snippet precisa acompanhar o Caddyfile. Valide a configuração no ambiente de destino.
   A checagem interna Docker/deploy continua sem senha em `127.0.0.1:8000`.
3. Na Cloudflare, mantenha DNS proxied, SSL Full (strict), NSG somente Cloudflare
   e porta 8000 interna. Adicione regra de bloqueio para IPs não autorizados no
   host da API e caminhos `/api/health`, `/api/health/` e descendentes. Não crie
   liberação ampla nem desative WAF do site inteiro. Impedir cache nesse caminho.
4. No UptimeRobot, monitor HTTP(S), GET, URL HTTPS `/api/health/`, Basic Auth
   exclusivo e sucesso 200. Selecione alertas de queda e recuperação por e-mail/push.
   A senha original vai no monitor, o hash vai no Caddy; nenhum acesso ao Azure ou
   token de usuário é necessário. Não coloque senha na URL nem aceite 401/403 como UP.
5. Confira bloqueio por origem não autorizada, rejeição de senha errada, sucesso
   autorizado e saúde interna. Teste alertas com monitor temporário apontando para
   um caminho inexistente e depois correto, sem parar produção. Registre os resultados.

> **Gestão de acessos implementada localmente.** Exemplos históricos de perfis não concedem acesso no modelo atual. Consulte [regras](../docs/REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo) e [contrato](../docs/contracts/frontend-auth.md). Não tratar resultados históricos como validação da mudança.

| Parte | Onde | Como atualiza |
|---|---|---|
| Frontend (Angular) | Cloudflare Pages | Automático a cada push na `master` |
| API, Celery, Redis, Evolution, Caddy | VM no Azure (Docker Compose) | `.github/workflows/deploy.yml` a cada push na `master` |
| Banco | Azure Database for PostgreSQL | Backups automáticos do Azure (7 dias) |

## 1. Azure

1. **PostgreSQL Flexible Server** (North Central US, B1ms; Brazil South sem capacidade para a conta de estudante). Rede: acesso público só do IP da VM. SSL obrigatório.
   Crie o banco e usuário principal (no Cloud Shell ou `psql`); `evolution_app` e `evolution` só são necessários quando `WHATSAPP_BACKEND=evolution`:
   ```sql
   CREATE USER paroquia_app WITH PASSWORD '...';
   CREATE DATABASE paroquia OWNER paroquia_app;
   -- Apenas se usar WHATSAPP_BACKEND=evolution:
   CREATE USER evolution_app WITH PASSWORD '...';
   CREATE DATABASE evolution OWNER evolution_app;
   ```
   Senhas só com letras e números (vão dentro de uma URL na Evolution).
2. **VM** Ubuntu 24.04 (North Central US, B2ats v2) com o cloud-init do roteiro (Docker + swap de 4 GB).
3. **NSG**: 80 e 443 só dos IPs do Cloudflare; 22 só do seu IP. Nunca abrir 5432, 6379, 8000 ou 8080.
4. **DNS** (`paroquiaemrede.com.br`): no registro.br, troque os servidores DNS para os do Cloudflare
   (o Cloudflare mostra os dois nomes ao adicionar o site). No painel DNS do Cloudflare:
   - `A  api  → IP estático da VM`, com a **nuvem laranja (Proxied)**;
   - o domínio raiz e o `www` são criados sozinhos ao ligar o domínio personalizado no Pages.

## 2. Primeira subida na VM

```bash
sudo mkdir -p /opt/paroquia && sudo chown azureuser: /opt/paroquia
git clone git@github.com:DaviRSuassuna/Paroquia-Em-Rede.git /opt/paroquia   # deploy key só de leitura
cd /opt/paroquia
cp deploy/.env.example deploy/.env && nano deploy/.env    # preencha tudo
chmod 600 deploy/.env
mkdir -p deploy/certs && nano deploy/certs/origin.pem && nano deploy/certs/origin-key.pem && chmod 600 deploy/certs/*
# Modo manual (WHATSAPP_BACKEND=manual, sem evolution-api):
docker compose -f deploy/docker-compose.prod.yml --env-file deploy/.env up -d --build
# Modo automático (WHATSAPP_BACKEND=evolution, sobe também evolution-api):
docker compose -f deploy/docker-compose.prod.yml --env-file deploy/.env --profile evolution up -d --build
docker compose -f deploy/docker-compose.prod.yml --env-file deploy/.env exec api python manage.py criar_pastorais
docker compose -f deploy/docker-compose.prod.yml --env-file deploy/.env exec api python manage.py criar_administrador
docker compose -f deploy/docker-compose.prod.yml --env-file deploy/.env exec api python -c "import urllib.request;print(urllib.request.urlopen('http://127.0.0.1:8000/api/health/').read())"
```

**Conectar o WhatsApp** (apenas quando `WHATSAPP_BACKEND=evolution`; painel da Evolution não fica público): do seu PC,
`ssh -L 8080:localhost:8080 azureuser@IP_DA_VM`, abra `http://localhost:8080/manager`,
use a `EVOLUTION_API_KEY`, crie a instância `paroquia` e leia o QR Code com o celular do sistema.

## Segurança da VM (fazer uma vez)

```bash
sudo apt install -y unattended-upgrades fail2ban     # atualizações de segurança automáticas e bloqueio de força bruta no SSH
sudo dpkg-reconfigure -plow unattended-upgrades
sudo sed -i 's/^#\?PasswordAuthentication.*/PasswordAuthentication no/' /etc/ssh/sshd_config && sudo systemctl restart ssh
```

## 3. Cloudflare Pages

| Campo | Valor |
|---|---|
| Repositório / branch | `Paroquia-Em-Rede` / `master` |
| Diretório raiz | `frontend` |
| Comando de build | `npm ci && npm run build:cloudflare` |
| Diretório de saída | `dist/frontend/browser` |
| Variável de ambiente | `NODE_VERSION` = valor de `frontend/.nvmrc` |
| Variável de ambiente (opcional) | `API_URL` (ex.: `https://api-saojose.paroquiaemrede.com.br/api`; omitida usa `https://api.paroquiaemrede.com.br/api`) |

Depois do primeiro build: **Custom domains** > adicione `paroquiaemrede.com.br` e `www.paroquiaemrede.com.br` (ou o subdomínio da paróquia, como `saojose.paroquiaemrede.com.br`).
O endereço padrão da API fica em `frontend/src/environments/environment.cloudflare.ts` e pode ser sobrescrito por `API_URL` no painel do Cloudflare Pages (aceita URL `https://...` ou caminho relativo same-origin como `/api`), permitindo hospedar outras paróquias em projetos Pages separados sem editar código. No plano gratuito da Cloudflare, use subdomínio de 1º nível para a API (ex.: `api-saojose.paroquiaemrede.com.br`, nunca `api.saojose.paroquiaemrede.com.br`).

## 4. GitHub

Secrets (Settings > Secrets and variables > Actions): `SSH_HOST`, `SSH_USER` (=azureuser), `SSH_PRIVATE_KEY`
(chave exclusiva do Actions). Crie o environment `producao` e proteja a `master` (merge só com CI verde).

## Comandos úteis na VM

```bash
cd /opt/paroquia
alias dc='docker compose -f deploy/docker-compose.prod.yml --env-file deploy/.env'
dc ps                    # situação dos containers
dc logs -f api           # logs da API
dc exec api python manage.py enviar_links_lgpd --simular
dc restart worker        # reinicia Celery (worker + agendador)
```
No modo `evolution`, inclua `--profile evolution` ao subir ou reiniciar o serviço `evolution-api`.


### Avisos de login

Cada login concluído agenda um e-mail com IP, navegador resumido e horário de Brasília, inclusive quando o navegador dispensa MFA. Não usa localização por cidade nem requer serviço adicional. Configure SMTP, mantenha o worker Celery e o broker disponíveis e use EMAIL_TIMEOUT (padrão 10 segundos por operação SMTP). O aviso não impede login se fila ou envio falhar; consulte os avisos genéricos de falha nos logs. Não há outbox ou reenvio automático. Não faça login real em nome de usuários para testar envio; utilize conta fictícia em desenvolvimento com backend de e-mail locmem/console.

NUM_PROXIES=1 pressupõe o caminho Cloudflare → Caddy → API interna; preserve header_up X-Forwarded-For {client_ip} no Caddy e não publique a porta do Django. Para conexão local direta, NUM_PROXIES=0 ignora cabeçalhos fornecidos pelo cliente. Nunca use metadados do e-mail como prova de identidade. O aviso captura o horário do evento mesmo se o worker processar depois. Mais detalhes no [contrato](../docs/contracts/frontend-auth.md#aviso-de-login-por-e-mail) e em [segurança](../SECURITY.md).


### Migração para cookies de autenticação (0024)

Implantar API e frontend coordenadamente e executar `python manage.py migrate`. A migration só adiciona SessaoUsuario/NavegadorConfiavel; sessões antigas precisam fazer novo login. Produção exige AUTH_COOKIE_SECURE=true e HTTPS, CORS_ALLOWED_ORIGINS e CSRF_TRUSTED_ORIGINS com as origens exatas do frontend. CORS aceita credenciais; não usar wildcard. Preservar cookies host-only e SameSite=Lax: frontend em paroquiaemrede.com.br/www e API no subdomínio configurado. Previews pages.dev não são equivalentes; usar domínio próprio de teste ou proxy, sem desligar Secure em produção. Não colocar cache nas rotas /api/auth/ e preservar no-store/private. Documentação do fluxo e limites no [contrato](../docs/contracts/frontend-auth.md#autenticação-por-cookies-e-sessão-revogável).


Preferências de entrada: configurar MFA_DISPOSITIVO_HORAS=720 para dispensar apenas o código por 30 dias, sem mudar JWT_REFRESH_HORAS=12. Variável existente no ambiente prevalece sobre o novo padrão; revisar exemplos ao atualizar. Não há migration adicional. Reconhecimentos previamente emitidos mantêm sua expiração original e novos logins não prolongam o prazo. O e-mail lembrado é preferência local opt-in, independente da sessão e do reconhecimento.

Reforço de autenticação (migration 0025): CACHE_REDIS_URL é obrigatório com DJANGO_DEBUG=false, sem fallback para cache local. Aplicar as migrations pelo procedimento de deploy existente; sessões antigas conservam expiração absoluta e precisam confirmar identidade para gestão sensível. Inatividade de 30 minutos e confirmação recente de cinco minutos são políticas do código. Manter Beat/worker ativos para expirar contadores de falhas após um dia. Endpoints de sessão e saída têm limites próprios; não desabilitar CSRF nem enfraquecer os cookies para habilitar essas rotas.

## 5. Provisionamento White-Label na VPS (same-origin e multi-instância)

Para hospedar paróquias independentes em VPS (sem Cloudflare Pages separado), o repositório inclui a stack completa `deploy/docker-compose.vps.yml`, o proxy `deploy/Caddyfile.vps`, o build do frontend `deploy/Dockerfile.frontend` e o script de backup `deploy/scripts/backup-postgres.sh`.

### Arquitetura same-origin (`Caddyfile.vps`)

- Apenas o serviço `caddy` expõe as portas `80` e `443`. PostgreSQL, Redis, API Django, worker Celery, Evolution API e o servidor estático do frontend permanecem na rede interna Docker.
- O `deploy/Dockerfile.frontend` compila o Angular com `environment.ts` padrão (`apiUrl: '/api'`), mantendo frontend e API no mesmo domínio (`APP_DOMAIN`). Isso preserva cookies `HttpOnly`, `SameSite=Lax`, `Secure` e proteção CSRF sem dependência de CORS cross-site.
- O `deploy/Caddyfile.vps` preserva `deploy/health.caddy` (`proteger_health`), `trusted_proxies` da Cloudflare (`CF-Connecting-IP`), cabeçalhos de segurança (`Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: same-origin`, `X-Robots-Tag: noindex, nofollow`), Basic Auth em `/{$DJANGO_ADMIN_URL}*`, cache imutável para assets hashados (`*.js`, `*.css`, fontes e imagens) e `Cache-Control: no-cache` para rotas SPA e `/termos/termo-lgpd-v2.pdf`, preservando os cabeçalhos `ETag`/`Cache-Control` emitidos pela API em `/api/*`.

### Provisionar uma nova paróquia

Se várias instâncias compartilharem o mesmo servidor, use um diretório e `COMPOSE_PROJECT_NAME` distintos por paróquia e exponha apenas um Caddy frontal nas portas 80/443 (ou uma VPS dedicada por paróquia, alterando `EVOLUTION_PORT` em loopback quando coexistirem no mesmo host):

1. **DNS e certificado na Cloudflare:**
   - Crie o registro `A` de `APP_DOMAIN` (ex.: `escalas.suaparoquia.org.br`) apontando para o IP da VPS com nuvem laranja (**Proxied**) e SSL **Full (strict)**.
   - Restrinja no firewall/NSG as portas `80`/`443` aos IPs da Cloudflare e a porta `22` ao IP administrativo.
   - Gere um Cloudflare Origin Certificate e salve em `deploy/certs/origin.pem` e `deploy/certs/origin-key.pem` com permissão `600`.
2. **Clonar e configurar variáveis (`deploy/.env`):**
   ```bash
   sudo mkdir -p /opt/paroquia-matriz && sudo chown "$USER": /opt/paroquia-matriz
   git clone <URL_DO_REPOSITORIO> /opt/paroquia-matriz
   cd /opt/paroquia-matriz
   cp deploy/.env.example deploy/.env && chmod 600 deploy/.env
   ```
   Preencha no `deploy/.env` (nunca commitar):
   - `COMPOSE_PROJECT_NAME` único (ex.: `paroquia_matriz`) e, se usar o modo `evolution`, `EVOLUTION_PORT` único em loopback (ex.: `8080`, `8081`...).
   - `APP_DOMAIN`, `DJANGO_ALLOWED_HOSTS` (igual a `APP_DOMAIN`), `FRONTEND_URL=https://<APP_DOMAIN>`, `CSRF_TRUSTED_ORIGINS=https://<APP_DOMAIN>` e `CORS_ALLOWED_ORIGINS=https://<APP_DOMAIN>`.
   - `DJANGO_SECRET_KEY`, `DJANGO_ADMIN_URL`, `ADMIN_BASIC_USER`/`ADMIN_BASIC_HASH`, `HEALTH_BASIC_USER`/`HEALTH_BASIC_HASH`/`HEALTH_ALLOWED_IPS` (hashes gerados com `caddy hash-password` e cada `$` escapado como `$$` no `.env`).
   - `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `WHATSAPP_BACKEND` (`manual` ou `evolution`), `EVOLUTION_API_KEY` (obrigatória apenas quando `WHATSAPP_BACKEND=evolution`), credenciais SMTP (`EMAIL_*`) e fallbacks iniciais `PAROQUIA_SISTEMA_NOME`, `PAROQUIA_NOME_CURTO`, `PAROQUIA_NOME_COMPLETO`, `PAROQUIA_SECRETARIA_LABEL`, `PAROQUIA_SECRETARIA_CONTATO`, `PAROQUIA_LGPD_ARMAZENAMENTO`, `PAROQUIA_COR_PRIMARIA` e `PAROQUIA_PDF_MODELO` (depois ajustáveis pela interface em Configurações).
3. **Subir os containers e criar a conta raiz:**
   - **Modo manual (enxuto, -350 MB RAM, sem chip dedicado):** configure `WHATSAPP_BACKEND=manual` no `deploy/.env` e use o comando padrão (não sobe `evolution-api`):
     ```bash
     docker compose -f deploy/docker-compose.vps.yml --env-file deploy/.env up -d --build
     ```
   - **Modo automático (com Evolution API):** configure `WHATSAPP_BACKEND=evolution` e preencha `EVOLUTION_API_KEY` no `deploy/.env`, subindo com `--profile evolution`:
     ```bash
     docker compose -f deploy/docker-compose.vps.yml --env-file deploy/.env --profile evolution up -d --build
     ```
   Em seguida, inicialize os dados e valide a saúde da API:
   ```bash
   docker compose -f deploy/docker-compose.vps.yml --env-file deploy/.env exec api python manage.py criar_pastorais
   docker compose -f deploy/docker-compose.vps.yml --env-file deploy/.env exec api python manage.py criar_administrador
   docker compose -f deploy/docker-compose.vps.yml --env-file deploy/.env exec api python -c "import urllib.request; print(urllib.request.urlopen('http://127.0.0.1:8000/api/health/').read())"
   ```
   A migration inicial aplicada pelo entrypoint já registra as permissões de instituição e comunidades no catálogo.
4. **Parear o WhatsApp da instância (aplica-se apenas ao modo `evolution`):**
   No modo `manual`, este passo não se aplica (os envios usam links `wa.me` diretamente na interface).
   No modo `evolution`, abra um túnel SSH na porta configurada em `EVOLUTION_PORT`:
   ```bash
   ssh -L 8080:localhost:8080 usuario@IP_DA_VPS
   ```
   Acesse `http://localhost:8080/manager`, informe `EVOLUTION_API_KEY`, crie a instância definida em `EVOLUTION_API_INSTANCE` e leia o QR Code no celular da paróquia.

### Backup automatizado e off-site (`deploy/scripts/backup-postgres.sh`)

O script `deploy/scripts/backup-postgres.sh` executa `pg_dump -Fc --no-owner --no-privileges` no container `postgres`, compacta com `gzip -9`, aplica criptografia opcional AES-256-CBC (`-pbkdf2`) se `BACKUP_ENCRYPTION_KEY` estiver definida, envia para destino remoto (`BACKUP_RCLONE_REMOTE` via `rclone` e/ou `BACKUP_RSYNC_TARGET` via `rsync`) e remove arquivos locais mais antigos que `BACKUP_RETENCAO_DIAS` (padrão 14 dias).

1. Torne o script executável e teste manualmente uma execução:
   ```bash
   chmod +x /opt/paroquia-matriz/deploy/scripts/backup-postgres.sh
   /opt/paroquia-matriz/deploy/scripts/backup-postgres.sh /opt/paroquia-matriz/deploy/.env
   ```
2. Agende no `cron` (ex.: todo dia às 03:15):
   ```cron
   15 3 * * * /opt/paroquia-matriz/deploy/scripts/backup-postgres.sh /opt/paroquia-matriz/deploy/.env >> /var/log/paroquia-backup.log 2>&1
   ```
3. Para restaurar um backup criptografado em uma instância limpa (validando previamente em ambiente de teste):
   ```bash
   openssl enc -d -aes-256-cbc -pbkdf2 -pass env:BACKUP_ENCRYPTION_KEY -in arquivo.dump.gz.enc \
     | gunzip -c \
     | docker compose -f deploy/docker-compose.vps.yml --env-file deploy/.env exec -T postgres \
       pg_restore -U "$DB_USER" -d "$DB_NAME" --clean --if-exists
   ```
