# Revisão de pull requests com Codex

## Arquivos do repositório

- [`AGENTS.md`](../AGENTS.md): contexto, autorização e regras gerais.
- [`backend/AGENTS.md`](../backend/AGENTS.md): regras e validação da API.
- [`frontend/AGENTS.md`](../frontend/AGENTS.md): regras e validação da interface.
- [`SECURITY.md`](../SECURITY.md): reporte privado e contexto de ameaças.

As seções `Code Review Rules` orientam as revisões dos arquivos cobertos pelo
`AGENTS.md` da raiz e pelo arquivo específico da área. Mantenha as regras curtas,
com risco concreto e caminho seguro. Formatação e lint ficam no CI.

## Ativação pelo mantenedor

Adicionar esses arquivos não ativa a integração. Nas configurações do Codex:

1. Conecte o repositório GitHub `DaviRSuassuna/Paroquia-Em-Rede`.
2. Selecione o repositório e mantenha a revisão automática desabilitada.
3. Solicite a revisão rápida manualmente quando desejar, pelo comando abaixo.
   Confira nas configurações da conta quem pode solicitar reviews e como o consumo
   é atribuído antes de habilitar a integração para colaboradores.

Os nomes e opções da interface podem mudar. Consulte a
[documentação oficial da integração](https://learn.chatgpt.com/docs/third-party/github).
O destino habitual deste projeto é `develop`; as regras versionadas não configuram
filtros de branch, permissões do GitHub ou gatilhos na conta.

## Escopo da revisão rápida

Quando houver issue vinculada, a prioridade é conferir os requisitos e critérios
de aceite contra a implementação. A revisão também procura defeitos e regressões.
Sem issue vinculada, a avaliação de aceite é dispensada. Leitura do código e testes
executados são evidências diferentes: o review rápido não garante execução integral.

`SECURITY.md` fornece contexto de segurança. Este projeto não configura Security
Review automático, GitHub Action com Codex nem chave de API paga para essa revisão.

## Uso e interpretação

Para solicitar uma revisão manual, o mantenedor ou colaborador autorizado pode
publicar no PR:

```text
@codex review
```

Esses comandos solicitam revisões no GitHub. Agentes não devem publicar os
comentários sem autorização explícita do usuário. Pedir alterações locais não
autoriza commit, push, criação de PR, publicação de review ou merge.

Analise cada apontamento pelo cenário e impacto. A ausência de comentários não
garante ausência de defeitos: confira se a tarefa terminou e os limites de reporte.
Comentários do Codex não substituem testes nem aprovação humana; não habilite merge
automático como parte desta configuração.

## Validação inicial e manutenção

Após a ativação, use um PR de teste com dados fictícios para verificar uma violação
clara de regra, um exemplo seguro e uma alteração sem relação com ela. Confira se
o review encontra o problema sem gerar comentários nos outros casos. Ajuste regras
que produzam ruído; não introduza vulnerabilidades na branch de destino para testar.

No backend, o CI exige as etiquetas em `backend/tests/issues-entregues.txt`; a suíte
inteira inclui funcionalidades futuras. No frontend, o CI executa unitários, build
e E2E com mock/HTTP interceptado. Consulte os workflows para o estado atual.

A proteção observada na preparação desta documentação exige `lint` e `testes` na
`develop`. Tornar o check do frontend obrigatório exige antes ajustar seu filtro de
gatilho para que PRs sem mudanças no frontend não fiquem aguardando um check que
nunca será publicado. Essa alteração de CI e qualquer mudança na proteção da branch
ficam fora desta configuração documental.

## Revisão detalhada local

A revisão detalhada é iniciada pelo mantenedor em sua sessão do Codex na máquina
virtual. Ferramentas auxiliares, cópias dos PRs, prints, traces e logs
ficam em `.local-review/`, ignorada pelo Git e não distribuída aos colaboradores.
Os relatórios ficam na raiz, como `review-pr-45.md`, também ignorados pelo Git,
com links para as evidências. Novas execuções preservam relatórios anteriores.
Os scripts locais não são parte do projeto versionado e não são pré-requisito do CI.

O agente obtém a issue e o commit do PR, prepara um ambiente isolado com dados
fictícios, tenta executar testes de API e navegador e produz um relatório por
critério: atendido, parcialmente atendido, não atendido ou não verificado. Registra
comandos, resultados e limitações; falha de infraestrutura não equivale a defeito
funcional. Evidências visuais incluem prints e traces; falhas de API incluem respostas
e logs. Integração real exige backend e frontend juntos, sem interceptar a API.

Build de produção em ambiente de testes não comprova funcionamento do site publicado.
Não use banco ou credenciais de produção. A análise é feita na sessão do mantenedor,
sem API paga nos scripts, publicação no GitHub ou correções automáticas no PR.
