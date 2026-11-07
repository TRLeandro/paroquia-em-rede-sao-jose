# UC 2.2 — Configurar permissões e alcances

> Especificação aprovada em 05/11/2026; implementado nesta branch. RF 2 substitui promoção/rebaixamento. Referências: [regras](../../REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo), [contrato](../../contracts/frontend-auth.md) e [modelo de dados](../../diagramas/administrativo.plantuml).

## Atores e condições

- Ator: conta raiz ou usuário com acessos.gerenciar; essa permissão não concede outras funcionalidades. Quem tem só acessos.consultar vê contas, grupos e permissões, sem gravar.
- Pré-condições: conta comum existente ou formulário de modelo.
- Sucesso: configuração efetiva atualizada; a interface reflete a perda de acesso sem depender de novo login.

## Fluxo

| Passo | Ação | Resposta |
| --- | --- | --- |
| 1 | Edita uma ação | Mostra Permitir/Negar exclusivos e alcance fixo ou seletor por pastoral |
| 2 | Seleciona pastorais | Etiquetas com ×; Todas inclui futuras; seleção nominal não inclui |
| 3 | Permite edição | Inclui e explica consultas dependentes no alcance necessário |
| 4 | Usa Permitir tudo ou Negar tudo | Altera formulário sem gravar: Permitir tudo marca Todas nas ações por pastoral; Negar tudo preserva alcances |
| 5 | Salva inclusive o próprio acesso | Valida configuração/versão; se perder a própria gestão, exige confirmação explícita |

## Exceções e critérios de aceite

- Sem concessão e novas permissões significam negar, exceto raiz.
- Falta de pastoral obrigatória impede salvar.
- Gerenciar usuários não concede as demais ações automaticamente.
- Retirar de si a gestão é permitido; depois só outro gestor ou raiz restaura.
- Cancelar confirmação não altera acesso. Dependências não podem produzir configuração contraditória.

Mudanças de autorização valem na API com sessão aberta. Dados e mensagens dos testes são fictícios. Não afirmar execução integral enquanto a implementação não existir.
