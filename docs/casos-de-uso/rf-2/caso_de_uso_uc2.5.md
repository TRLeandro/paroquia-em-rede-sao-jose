# UC 2.5 — Criar e manter a conta raiz

> Especificação aprovada em 05/11/2026; implementado nesta branch. RF 2 substitui promoção/rebaixamento. Referências: [regras](../../REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo), [contrato](../../contracts/frontend-auth.md) e [modelo de dados](../../diagramas/administrativo.plantuml).

## Atores e condições

- Ator: operador autorizado do terminal do backend.
- Pré-condições: acesso autorizado ao terminal do backend; não existe segunda raiz.
- Sucesso: raiz única disponível para recuperação; manutenção exclusivamente pelo terminal.

## Fluxo

| Passo | Ação | Resposta |
| --- | --- | --- |
| 1 | Executa comando administrativo | Cria primeira raiz com Pessoa e senha protegida |
| 2 | Executa manutenção pelo terminal | Permite recuperação sem depender de gestor comum |
| 3 | Acessa a aplicação | Tem todas as permissões atuais e futuras, independentemente de concessões |

## Exceções e critérios de aceite

- Nome final e argumentos do comando serão definidos junto da implementação; não executar comandos inventados.
- Garantir unicidade e impedir elevação a raiz pela web.
- Raiz oculta na gestão, mas identificada na própria sessão.
- API, Django Admin, Pessoa vinculada e operações em lote não podem alterar, desativar ou excluir raiz.
- Nenhum modelo inicial é criado automaticamente.

Mudanças de autorização valem na API com sessão aberta. Dados e mensagens dos testes são fictícios. Não afirmar execução integral enquanto a implementação não existir.
