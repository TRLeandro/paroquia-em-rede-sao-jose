# UC 2.3: Criar e aplicar modelos de grupo

> Implementação local do modelo de acesso aprovado em 05/11/2026. RF 2 substitui promoção/rebaixamento. Referências: [regras](../../REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo), [contrato](../../contracts/frontend-auth.md) e [modelo de dados](../../diagramas/administrativo.plantuml).

## Atores e condições

- Ator: conta raiz ou usuário com acessos.gerenciar; essa permissão não concede outras funcionalidades. Quem tem só acessos.consultar vê contas, grupos e permissões, sem gravar.
- Pré-condições: gestor autenticado; nenhum modelo inicial obrigatório.
- Sucesso: permissões e alcances são copiados para a conta, sem vínculo de autorização com o modelo.

## Fluxo

| Passo | Ação | Resposta |
| --- | --- | --- |
| 1 | Cria ou edita modelo | Usa o mesmo editor de ações e alcances de contas |
| 2 | Escolhe Aplicar grupo em uma conta | Mostra prévia completa das alterações e substituição |
| 3 | Confirma | Confere autorização e versões, substitui configuração integralmente |
| 4 | Consulta conta | Mostra Último modelo aplicado como informação histórica |

## Exceções e critérios de aceite

- Cancelar prévia não grava. Mudança concorrente exige nova conferência, sem aplicação silenciosa diferente da prévia.
- Alterar/excluir modelo não altera usuários anteriores.
- Editar usuário não altera modelo. Reaplicar substitui inclusive ajustes individuais.
- Não há herança, soma de grupos nem grupo personalizado automático.
- Modelo que retire a própria gestão exige confirmação de perda de acesso.
- Excluir modelo preserva coerência do histórico de aplicação.

Mudanças de autorização valem na API com sessão aberta. Dados e mensagens dos testes são fictícios. A descrição do fluxo não comprova execução integral dos testes ou implantação.

A lista de modelos informa a quantidade de contas cujo último modelo aplicado é cada grupo, conforme a seção 2.4 das regras. Isso não cria associação permanente nem histórico de todas as aplicações.

Segurança atual: antes de gravar, a API exige confirmação de identidade de até cinco minutos (senha e código quando MFA ligado); se vencida, a interface pede confirmação e só então repete a operação. Cancelar não grava. Sessão vencida por 30 minutos de inatividade exige novo login. Detalhes no [contrato](../../contracts/frontend-auth.md#reforço-de-autenticação-08112026).
