# Orientações para agentes

## Projeto e referências

Paróquia em Rede é um monorepo de gestão de pastorais: backend Django REST com
PostgreSQL 16 e frontend Angular standalone. O desenvolvimento é incremental,
organizado por issues e sprints; o planejamento não significa funcionalidade entregue.

- Consulte o contrato da issue e os testes relacionados à mudança.
- Para autenticação e perfis, consulte `docs/contracts/frontend-auth.md`.
- Para regras de negócio, consulte `docs/sprints/`, `docs/casos-de-uso/` e
  `docs/diagramas/administrativo.plantuml`; para telas, `docs/design/README.md`
  e `docs/design/DESIGN.md`.
- Há documentos históricos e conflitos de requisitos. Confira as decisões atuais,
  o código e os testes da área; registre divergências sem inventar uma regra nova
  nem tratar o comportamento existente como prova de que ele está correto.
- Consulte `SECURITY.md` para os limites de confiança e cuidados com os dados.

## Fluxo de trabalho e autorização

- Prepare alterações localmente para análise do mantenedor.
- Não faça push, crie PRs, publique comentários/reviews, altere issues, configurações
  ou qualquer outro estado no GitHub sem autorização explícita do usuário para a ação.
  A preferência do mantenedor é fazer pessoalmente o envio após analisar as mudanças.
- A autorização para editar arquivos locais não autoriza commit nem publicação.
- Preserve alterações de terceiros. O destino habitual dos PRs é `develop`.
- Não execute limpeza de banco, remoção de volumes ou outras ações destrutivas
  sem autorização explícita.
- Uma solicitação explícita de review no GitHub autoriza publicar o resultado desse
  review naquele PR; não autoriza enviar correções ou fazer merge.

## Validação

Siga os comandos dos `AGENTS.md` de cada área e os workflows em `.github/workflows/`.
Execute verificações proporcionais à mudança e informe o que foi executado e o
que não pôde ser validado. Para alterações apenas de documentação, confira links,
caminhos, comandos e `git diff --check`; não é necessário executar toda a aplicação.

## Code Review Rules

### Atendimento à issue

- Quando houver issue vinculada, leia seus requisitos, critérios de aceite e decisões
  relevantes e compare cada critério com o diff. Aponte critérios não implementados
  ou implementados incorretamente, além de regressões. Não considere um checkbox
  marcado ou a descrição do PR como prova de funcionamento.
- Se a issue não estiver acessível ou houver vínculos ambíguos, declare a limitação.
  Sem issue vinculada, dispense a avaliação de aceite e mantenha a revisão de defeitos.
- Diferencie evidência de leitura do código de teste executado. A revisão rápida
  não comprova execução integral, integração real ou funcionamento em produção.

### Contratos e dados

- Aponte alterações de contrato HTTP que quebrem consumidores existentes, incluindo
  nomes de campos, formatos, perfis e códigos de erro. Caminho seguro: manter
  compatibilidade ou atualizar de forma coordenada API, consumidor, contrato e testes.
- Aponte novas exposições de dados pessoais, credenciais ou tokens em código,
  logs, artefatos e protótipos. Use dados fictícios e limite as respostas ao necessário
  para a operação autorizada; veja `SECURITY.md`.

### Evidência e escopo

- Revise os problemas introduzidos ou agravados pelo diff, com cenário concreto,
  impacto e localização precisa. Escreva em português e priorize defeitos funcionais,
  segurança, perda de dados e regressões; deixe formatação e lint para o CI.
- Não cobre funcionalidades de sprints futuras em PRs que não as implementam.
  Diferencie falha nova de limitação existente e conflito de requisito documentado.
  Não afirme que testes passaram sem evidência de execução.
