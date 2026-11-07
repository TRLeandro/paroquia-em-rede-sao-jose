# Orientações para agentes

> **Transição aprovada (05/11/2026):** implementar usuários/permissões/modelos conforme [regras](docs/REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo) e [contrato](docs/contracts/frontend-auth.md). O código ainda tem perfis antigos; a autorização explícita do mantenedor permite substituí-los. Não exigir nova confirmação das decisões já registradas. Não confundir especificação-alvo com entrega.

Vale para todo o repositório. `backend/AGENTS.md` e `frontend/AGENTS.md` acrescentam
o que é específico de cada área e não repetem o que está aqui.

## 1. Contexto do projeto

Paróquia em Rede informatiza as escalas litúrgicas do Santuário Nossa Senhora de
Fátima. É um monorepo com API Django/PostgreSQL e interface Angular.

Leia `docs/README.md` para localizar a documentação. Visão, stack, arquitetura,
funcionalidades entregues e pendências ficam em `docs/CONTEXTO_PROJETO.md`.
Os comandos específicos de cada área ficam nos respectivos `AGENTS.md`.

## 2. Avaliação antes de alterar

Antes de implementar qualquer mudança, apresente ao mantenedor uma avaliação breve:

- o comportamento que será alterado e os documentos afetados;
- se a solicitação respeita as regras vigentes, permissões, contratos e limites de
  segurança, citando arquivo e seção quando houver conflito;
- quais validações serão usadas para conferir a mudança.

Se houver conflito com uma regra ou decisão vigente, explique o efeito e aguarde a
decisão do mantenedor antes de implementar a parte conflitante. Se a alteração já
foi autorizada explicitamente na conversa, registre essa autorização e prossiga;
não peça a mesma confirmação outra vez. Sem conflito, prossiga com o trabalho.
Não é necessário chamar outra IA ou serviço externo para fazer essa avaliação.

## 3. Regras de negócio

A referência consolidada é `docs/REGRAS_NEGOCIO.md`; leia as seções afetadas antes
de alterar o domínio. Formatos HTTP ficam em `docs/contracts/`, e entidades,
campos e restrições em `docs/diagramas/administrativo.plantuml`.

Não mantenha uma segunda lista de regras neste arquivo. Uma nova regra ou mudança
de comportamento exige decisão do mantenedor e atualização coordenada de API,
consumidor, contrato, testes e documentação. Não transforme uma divergência
identificada em autorização para modificar o sistema.

## 4. Convenções de código

- Domínio, mensagens, documentação e commits em português. Termos técnicos do
  framework seguem o padrão dele.
- Commits no padrão `tipo(escopo): descrição`, por exemplo `feat(backend): ...`.
- Branches `feat/...`, `fix/...` ou as criadas pela issue (`N-issue-...`); o destino
  habitual dos PRs é `develop`.
- Dados de testes, fixtures e mocks são sempre fictícios.
- Convenções de cada linguagem estão nos `AGENTS.md` de área.

## 5. Testes e validação

Siga os comandos dos `AGENTS.md` de cada área e os workflows em `.github/workflows/`.
Execute verificações proporcionais à mudança e informe o que foi executado e o que
não pôde ser validado.

Uma mudança está pronta quando atende aos critérios da issue, tem testes da regra
alterada e não enfraquece testes existentes. Alteração de contrato também exige o
documento em `docs/contracts/` atualizado.

Para alterações apenas de documentação, confira links, caminhos, comandos e
`git diff --check`; não é necessário executar toda a aplicação.

## 6. Fontes de verdade e manutenção

| Assunto | Fonte |
| --- | --- |
| Visão, arquitetura, estado atual e pendências | `docs/CONTEXTO_PROJETO.md` |
| Regras de domínio consolidadas | `docs/REGRAS_NEGOCIO.md` |
| Modelo de dados (alvo aprovado de acesso; demais entidades existentes) | `docs/diagramas/administrativo.plantuml` |
| Requisitos levantados | `docs/contexto.md`, `docs/PRD-Paroquia-Em-Rede.md` |
| Fluxos atuais por ator | `docs/casos-de-uso/` |
| Planejamento histórico (não comprova entrega) | `docs/historias-de-usuario/`, `docs/sprints/` |
| Autenticação e perfis | `docs/contracts/frontend-auth.md` |
| Outros contratos | `docs/contracts/` |
| Decisões do MVP | `backend/NOTAS-DESENVOLVIMENTO.md`, `frontend/NOTAS-DESENVOLVIMENTO.md` |
| Telas | `docs/design/README.md`, `docs/design/DESIGN.md`, `docs/design/PRODUCT.md` |
| Segurança | `SECURITY.md` |
| Revisão por Codex | `docs/codex-review.md` |

Consulte `docs/CONTEXTO_PROJETO.md`, `docs/REGRAS_NEGOCIO.md` e `docs/diagramas/administrativo.plantuml`
antes de qualquer nova implementação, e mantenha-os sincronizados no mesmo trabalho
que alterar o que eles descrevem:

| Mudança | Arquivo a atualizar |
| --- | --- |
| Regra, fluxo, status, permissão, validação ou código de erro | `docs/REGRAS_NEGOCIO.md` |
| Entidade, campo, tipo, restrição, relacionamento ou migration | `docs/diagramas/administrativo.plantuml` e, se afetar regras, `docs/REGRAS_NEGOCIO.md` |
| Funcionalidade entregue ou retirada, pendência, stack, deploy ou decisão de arquitetura | `docs/CONTEXTO_PROJETO.md` |

Atualize a documentação afetada durante a própria tarefa, antes de considerar a
mudança pronta, para que código e documentação sejam entregues juntos. Não deixe
uma atualização documental obrigatória para uma tarefa ou commit posterior.
Isso não autoriza executar `git commit`.

Além da tabela acima:

- altere o contrato quando mudar uma rota, entrada, resposta ou código de erro;
- altere os casos de uso e seus diagramas quando mudar ator, pré-condição ou fluxo;
- altere `SECURITY.md` quando mudar um controle ou limite de segurança;
- altere README, notas operacionais e design quando as instruções ou telas mudarem;
- altere este `AGENTS.md` e os de área quando mudar uma orientação que eles contêm,
  como comandos, caminhos ou processo. Não os edite apenas para repetir regras de domínio;
- atualize o SVG junto com seu PlantUML quando houver versão renderizada;
- preserve o planejamento histórico como histórico e aponte para a referência atual;
- use links para detalhes já existentes, em vez de criar documentos ou diagramas duplicados.

Há documentos históricos e conflitos de requisitos. Confira as decisões atuais, o
código e os testes da área; registre divergências sem inventar uma regra nova nem
tratar o comportamento existente como prova de que ele está correto.

Divergências conhecidas:

- `backend/NOTAS-DESENVOLVIMENTO.md` substitui os contratos históricos das sprints 2–4 nos pontos
  que lista, como a escala única por mês e o prazo por `fim_coleta` em vez de 5 dias.
- Limites atuais de concorrência e aceite administrativo estão na seção 12 de
  `docs/REGRAS_NEGOCIO.md`. Não os trate como controles já implementados.

## 7. Segurança e limites

Consulte `SECURITY.md` para os limites de confiança e cuidados com os dados.

- O sistema trata dados pessoais, inclusive de menores. Use dados fictícios e limite
  respostas, logs e mensagens ao necessário para a operação autorizada.
- Não leia, copie nem publique `.env`, senhas, tokens, chaves ou cópias do banco.
- Toda entrada do cliente é não confiável; autorização e validação ocorrem na API.
- Não dispare mensagens reais de WhatsApp ou e-mail, nem use banco ou credenciais
  de produção, em testes e desenvolvimento.

Ações proibidas sem autorização explícita do usuário para aquela ação:

- Commit, push, PR, comentário, review ou qualquer alteração de issues, configurações
  e outro estado do GitHub. A autorização para editar arquivos locais não autoriza
  commit nem publicação.
- Merge, deploy ou acesso à VM e aos serviços de produção.
- Limpeza de banco, remoção de volumes e outras ações destrutivas.

## 8. Fluxo de trabalho

Antes de implementar:

1. Leia o contrato da issue, as seções relevantes de `docs/REGRAS_NEGOCIO.md` e os testes da área.
2. Consulte `docs/CONTEXTO_PROJETO.md`, `docs/REGRAS_NEGOCIO.md`, `docs/diagramas/administrativo.plantuml`
   e as demais fontes da seção 6; apresente a avaliação da seção 2.
3. Se a mudança alterar uma regra de negócio ou um contrato HTTP sem decisão registrada,
   pergunte ao mantenedor antes de seguir.

Ao implementar e testar:

4. Prepare as alterações localmente e preserve alterações de terceiros.
5. Mantenha a mudança no escopo da issue e valide conforme a seção 5.
6. Em mudança de domínio, altere de forma coordenada modelo e migration, API, frontend,
   mock, contrato e testes.

Ao concluir:

7. Atualize todos os documentos afetados conforme a seção 6, na mesma tarefa.
   Confira links, comandos e coerência entre regra, contrato, caso de uso e diagrama.
8. Informe o que mudou no código e na documentação, quais regras foram conferidas,
   o que foi validado e o que ficou pendente. Se não houver impacto documental, diga por quê.
   O mantenedor prefere fazer pessoalmente o envio após analisar as mudanças.

Uma solicitação explícita de review no GitHub autoriza publicar o resultado desse
review naquele PR; não autoriza enviar correções ou fazer merge.

## 9. Skills e ferramentas aplicáveis

O repositório não versiona skills próprias. Use o procedimento equivalente do seu
agente, quando existir:

| Situação | Procedimento |
| --- | --- |
| Revisar diff ou PR | Revisão de código, seguindo as `Code Review Rules` abaixo |
| Mudança em autenticação, permissões, tokens ou dados pessoais | Revisão de segurança, com `SECURITY.md` |
| Limpar código já funcional, sem mudar comportamento | Simplificação |
| Confirmar comportamento na aplicação real | Execução local com dados fictícios |
| Tela nova ou mudança visual | Skills de design e acessibilidade, subordinadas a `docs/design/DESIGN.md` |

Revisões por Codex são manuais e seguem `docs/codex-review.md`.

Os scripts `sync_github_sprints.py`, `vincular_testes_issues.py` e
`vincular_prototipo_issues.py` alteram o GitHub, e `evolution_parear.py` conecta o
WhatsApp real: execute-os só com autorização explícita.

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
