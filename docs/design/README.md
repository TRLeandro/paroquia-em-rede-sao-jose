# Design e protótipo

Referência visual do Paróquia em Rede. **O protótipo é o próprio frontend**: o mesmo código do sistema, publicado no modo de demonstração (dados fictícios em memória, sem backend). O workflow compila a `develop`; a versão atualmente publicada não foi consultada nesta revisão local.

| Arquivo | Conteúdo |
|---|---|
| [`DESIGN.md`](DESIGN.md) | Design system: cores, tipografia, espaçamentos, componentes e regras de uso |
| [`PRODUCT.md`](PRODUCT.md) | Usuários, propósito, contexto de uso e princípios do produto |

## Versão publicada

**https://davirsuassuna.github.io/Paroquia-Em-Rede/prototipo/**

Atualiza sozinha a cada merge na `develop` que altere o `frontend/` (workflow `.github/workflows/prototipo-pages.yml`).

**Entrar:** `padre@paroquia.org` (conta comum com concessões amplas), `admin@paroquia.org` (raiz) ou `coord@paroquia.org` (conta comum com ações por pastoral em Coroinhas), todos com a senha `Senha-Forte-2026`. Os dados são fictícios e voltam ao estado inicial ao recarregar a página.

### Link direto para cada tela

| Tela | Link |
|---|---|
| Login administrativo | [`/login`](https://davirsuassuna.github.io/Paroquia-Em-Rede/prototipo/login) |
| Painel geral | [`/dashboard`](https://davirsuassuna.github.io/Paroquia-Em-Rede/prototipo/dashboard) |
| Gestão de membros | [`/membros`](https://davirsuassuna.github.io/Paroquia-Em-Rede/prototipo/membros) |
| Cadastro de membro | [`/membros/novo`](https://davirsuassuna.github.io/Paroquia-Em-Rede/prototipo/membros/novo) |
| Perfil do membro (desativar, desligar, revogar) | [`/membros/1`](https://davirsuassuna.github.io/Paroquia-Em-Rede/prototipo/membros/1) |
| Usuários e grupos | [`/usuarios`](https://davirsuassuna.github.io/Paroquia-Em-Rede/prototipo/usuarios) |
| Segurança da conta | [`/seguranca`](https://davirsuassuna.github.io/Paroquia-Em-Rede/prototipo/seguranca) |
| Homologar cadastro | [`/homologacao`](https://davirsuassuna.github.io/Paroquia-Em-Rede/prototipo/homologacao) |
| Escalas litúrgicas | [`/escalas`](https://davirsuassuna.github.io/Paroquia-Em-Rede/prototipo/escalas) |
| Missas (inclui missa de última hora) | [`/missas`](https://davirsuassuna.github.io/Paroquia-Em-Rede/prototipo/missas) |
| Configurações (conforme permissões: pastorais, calendário litúrgico, funções e mensagens) | [`/configuracoes`](https://davirsuassuna.github.io/Paroquia-Em-Rede/prototipo/configuracoes) |
| Formulário de disponibilidade (link do WhatsApp) | [`/d/demonstracao`](https://davirsuassuna.github.io/Paroquia-Em-Rede/prototipo/d/demonstracao) |
| Confirmação de ciência (link do WhatsApp) | [`/c/demonstracao`](https://davirsuassuna.github.io/Paroquia-Em-Rede/prototipo/c/demonstracao) |

As telas internas pedem login primeiro e depois abrem a tela do link. No código atual, o que a conta não pode usar não aparece para ela: telas fora do alcance somem do menu e ações sem permissão somem da tela. Para ver como Coordenador, saia e entre com `coord@paroquia.org`.

O aceite do termo LGPD por link (`/l/...`) e o código de acesso por e-mail dependem do backend e não funcionam no modo de demonstração.

## Como alterar o protótipo

Alterar o protótipo é alterar o frontend:

1. Crie uma branch a partir da `develop` e mude as telas em `frontend/`.
2. Teste localmente com dados fictícios: `cd frontend && npm run start:mock`.
3. Se mudar cor, fonte, espaçamento ou componente, atualize também o `DESIGN.md`.
4. Abra o PR para a `develop`. Depois do merge, a versão publicada é atualizada.

## Cuidados

- **O site publicado é público**, mesmo com o repositório privado. Os dados do modo de demonstração ficam em `frontend/src/app/core/auth/mock-data.ts` e afins: use só dados fictícios, nunca nomes, telefones ou documentos reais.
- O protótipo não se conecta à API de produção nem a nenhum banco.

## Configuração do GitHub Pages (uma vez, pelo admin do repositório)

1. **Settings → Pages → Build and deployment → Source:** GitHub Actions.
2. **Settings → Environments → github-pages → Deployment branches and tags:** adicionar a regra `develop`. Por padrão o ambiente só aceita a branch padrão (`master`), e o deploy a partir da `develop` seria bloqueado.
3. Em **Actions → prototipo → Run workflow**, rodar uma vez na `develop` para a primeira publicação.

## Navegação implementada

No código local: Painel geral → Membros → Escalas → Missas → **Usuários e grupos** → **Configurações**. Configurações permanece a última. Consultar a gestão exige acessos.consultar e gravar exige acessos.gerenciar; demais itens e ações dependem de suas capacidades. As contas de demonstração usam concessões fictícias do catálogo, sem perfis fixos. Seguir [DESIGN.md](DESIGN.md) e o [catálogo](../REGRAS_NEGOCIO.md#27-catálogo-de-planejamento).
