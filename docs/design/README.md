# Design e protótipo

Referência visual do Paróquia em Rede. O protótipo é a fonte da verdade para as telas do frontend: quem implementa uma tela segue a versão publicada na `develop`.

| Arquivo | Conteúdo |
|---|---|
| [`prototipo/index.html`](prototipo/index.html) | Protótipo navegável com todas as telas e perfis simulados (Pároco, Coordenador, Admin) |
| [`DESIGN.md`](DESIGN.md) | Design system: cores, tipografia, espaçamentos, componentes e regras de uso. Os tokens mapeiam direto para o Tailwind |
| [`PRODUCT.md`](PRODUCT.md) | Usuários, propósito, contexto de uso e princípios do produto |

## Versão publicada

**https://davirsuassuna.github.io/Paroquia-Em-Rede/prototipo/**

Atualiza sozinha a cada merge na `develop` que altere esta pasta (workflow `.github/workflows/prototipo-pages.yml`).

### Link direto para cada tela

Use estes links nas issues. Eles sempre abrem a versão mais recente da tela.

| Tela | Link |
|---|---|
| Índice | [`#inicio`](https://davirsuassuna.github.io/Paroquia-Em-Rede/prototipo/) |
| Login administrativo | [`#login`](https://davirsuassuna.github.io/Paroquia-Em-Rede/prototipo/#login) |
| Painel geral | [`#painel`](https://davirsuassuna.github.io/Paroquia-Em-Rede/prototipo/#painel) |
| Gestão de membros | [`#membros`](https://davirsuassuna.github.io/Paroquia-Em-Rede/prototipo/#membros) |
| Cadastro / edição de membro | [`#cadastro`](https://davirsuassuna.github.io/Paroquia-Em-Rede/prototipo/#cadastro) |
| Perfil do membro | [`#perfil`](https://davirsuassuna.github.io/Paroquia-Em-Rede/prototipo/#perfil) |
| Homologar cadastro | [`#homologar`](https://davirsuassuna.github.io/Paroquia-Em-Rede/prototipo/#homologar) |
| Escalas litúrgicas | [`#escalas`](https://davirsuassuna.github.io/Paroquia-Em-Rede/prototipo/#escalas) |
| Missas | [`#calendario`](https://davirsuassuna.github.io/Paroquia-Em-Rede/prototipo/#calendario) |
| Missa de última hora | [`#missa-ultima-hora`](https://davirsuassuna.github.io/Paroquia-Em-Rede/prototipo/#missa-ultima-hora) |
| Perfis de acesso | [`#perfis`](https://davirsuassuna.github.io/Paroquia-Em-Rede/prototipo/#perfis) |
| Formulário de disponibilidade (responsivo) | [`#disponibilidade`](https://davirsuassuna.github.io/Paroquia-Em-Rede/prototipo/#disponibilidade) |
| Confirmação de ciência (responsivo) | [`#ciencia`](https://davirsuassuna.github.io/Paroquia-Em-Rede/prototipo/#ciencia) |

O que um perfil não pode usar não aparece para ele: telas fora do alcance somem do menu e ações sem permissão somem da tela, em vez de aparecer bloqueadas. Para o Coordenador, ficam ocultos Missas, Missa de última hora, Perfis de acesso, Homologar cadastro e "Aprovar e publicar" em Escalas. O link direto para uma tela exclusiva de Pároco/Admin abre o protótipo como Pároco; troque o perfil em "Simular perfil" no índice.

## Como alterar o protótipo

1. Crie uma branch a partir da `develop` e edite os arquivos desta pasta.
2. Teste localmente (abaixo).
3. Se mudar cor, fonte, espaçamento ou componente, atualize também o `DESIGN.md`.
4. Abra o PR para a `develop`. Depois do merge, a versão publicada é atualizada.

Uma tela que já está em implementação segue a versão da `develop` do momento em que a issue foi pega. Mudança de design depois disso vira issue nova.

## Como testar localmente

Abra `prototipo/index.html` no navegador (duplo clique). É preciso estar com internet: o protótipo carrega React e Babel do unpkg.

Se a página ficar em branco, sirva a pasta por HTTP:

```bash
npx serve docs/design/prototipo
```

e abra o endereço que aparecer no terminal.

## Cuidados

- **O site publicado é público**, mesmo com o repositório privado. Use só dados fictícios no protótipo; nunca nomes, telefones ou documentos reais de membros.
- Não existe logotipo oficial. A identidade é o wordmark em texto ("Paróquia em Rede" + "Santuário N. Sra. de Fátima"), conforme o `DESIGN.md`.

## Configuração do GitHub Pages (uma vez, pelo admin do repositório)

1. **Settings → Pages → Build and deployment → Source:** GitHub Actions.
2. **Settings → Environments → github-pages → Deployment branches and tags:** adicionar a regra `develop`. Por padrão o ambiente só aceita a branch padrão (`master`), e o deploy a partir da `develop` seria bloqueado.
3. Em **Actions → prototipo → Run workflow**, rodar uma vez na `develop` para a primeira publicação.
