# UC 2.4 — Desativar, reativar e excluir contas

> Especificação aprovada em 05/11/2026; implementado nesta branch. RF 2 substitui promoção/rebaixamento. Referências: [regras](../../REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo), [contrato](../../contracts/frontend-auth.md) e [modelo de dados](../../diagramas/administrativo.plantuml).

## Atores e condições

- Ator: conta raiz ou usuário com acessos.gerenciar; essa permissão não concede outras funcionalidades. Quem tem só acessos.consultar vê contas, grupos e permissões, sem gravar.
- Pré-condições: conta comum alvo; não é a própria conta.
- Sucesso: atividade da conta ou existência alterada sem apagar cadastro de Pessoa.

## Fluxo

| Passo | Ação | Resposta |
| --- | --- | --- |
| 1 | Seleciona a conta e operação | Explica diferença entre desativar e excluir |
| 2 | Confirma | Valida autorização atual, alvo e versão; grava a operação |
| 3 | Alvo tenta usar sessão anterior | API nega conta desativada/excluída |
| 4 | Reativa conta desativada | Acesso volta conforme configurações vigentes, sem alterar Membro |

## Exceções e critérios de aceite

- API proíbe autoexclusão e autodesativação, independentemente da interface.
- Raiz não pode ser alvo; nem a própria raiz faz essas operações sobre si pela web.
- Excluir Usuario preserva Pessoa, Membro e histórico e remove concessões da conta.
- Desativar Membro não desativa conta; anonimizar Pessoa remove conta, salvo proteção da raiz.

Mudanças de autorização valem na API com sessão aberta. Dados e mensagens dos testes são fictícios. Não afirmar execução integral enquanto a implementação não existir.
