# Deploy em produção

> **Nova gestão de acesso: especificação aprovada, implementação pendente.** Exemplos de perfis e contas deste guia ainda pertencem ao código anterior. Para o alvo sem perfis fixos, consulte [regras](../docs/REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo) e [contrato](../docs/contracts/frontend-auth.md). Não tratar resultados históricos como validação da mudança.

| Parte | Onde | Como atualiza |
|---|---|---|
| Frontend (Angular) | Cloudflare Pages | Automático a cada push na `master` |
| API, Celery, Redis, Evolution, Caddy | VM no Azure (Docker Compose) | `.github/workflows/deploy.yml` a cada push na `master` |
| Banco | Azure Database for PostgreSQL | Backups automáticos do Azure (7 dias) |

## 1. Azure

1. **PostgreSQL Flexible Server** (North Central US, B1ms; Brazil South sem capacidade para a conta de estudante). Rede: acesso público só do IP da VM. SSL obrigatório.
   Crie os dois bancos e usuários (no Cloud Shell ou `psql`):
   ```sql
   CREATE USER paroquia_app WITH PASSWORD '...';
   CREATE DATABASE paroquia OWNER paroquia_app;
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
docker compose -f deploy/docker-compose.prod.yml --env-file deploy/.env up -d --build
docker compose -f deploy/docker-compose.prod.yml exec api python manage.py criar_pastorais
docker compose -f deploy/docker-compose.prod.yml exec api python manage.py criar_administrador
docker compose -f deploy/docker-compose.prod.yml exec api python -c "import urllib.request;print(urllib.request.urlopen('http://127.0.0.1:8000/api/health/').read())"
```

**Conectar o WhatsApp** (painel da Evolution não fica público): do seu PC,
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

Depois do primeiro build: **Custom domains** > adicione `paroquiaemrede.com.br` e `www.paroquiaemrede.com.br`.
O endereço da API está em `frontend/src/environments/environment.cloudflare.ts` (`https://api.paroquiaemrede.com.br/api`).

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
