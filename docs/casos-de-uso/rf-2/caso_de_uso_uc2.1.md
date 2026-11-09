# UC 2.1: Criar e editar contas

> Implementação local do modelo de acesso aprovado em 05/11/2026. RF 2 substitui promoção/rebaixamento. Referências: [regras](../../REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo), [contrato](../../contracts/frontend-auth.md) e [modelo de dados](../../diagramas/administrativo.plantuml).

## Atores e condições

- Ator: conta raiz ou usuário com acessos.gerenciar; essa permissão não concede outras funcionalidades. Quem tem só acessos.consultar vê contas, grupos e permissões, sem gravar.
- Pré-condições: sessão válida; Pessoa existente ou dados para cadastrar nova Pessoa.
- Sucesso: conta comum criada/atualizada; Pessoa e participação como membro permanecem entidades distintas.

## Fluxo

| Passo | Ação | Resposta |
| --- | --- | --- |
| 1 | Seleciona Usuários e grupos | Lista contas comuns e oculta raiz |
| 2 | Escolhe criar ou editar | Na criação, permite Pessoa existente ou nova, sem exigir Membro; na edição, preserva a Pessoa vinculada |
| 3 | Informa e-mail e configuração | Valida unicidade de conta por Pessoa, e-mail e permissões/alcances |
| 4 | Salva | Grava atomicamente, confere versão e envia link de senha para conta nova |

## Exceções e critérios de aceite

- Gestor não escolhe nem visualiza senha.
- Conta raiz não pode ser consultada ou modificada por ID, Pessoa ou Django Admin.
- Conta comum aceita termo no primeiro acesso, preservado aceite existente.
- Criar conta não filia Pessoa a pastoral e não concede acessos implicitamente.
- Seleção de Pessoa expõe somente dados necessários à gestão, sem liberar consulta de membros.

Mudanças de autorização valem na API com sessão aberta. Dados e mensagens dos testes são fictícios. A descrição do fluxo não comprova execução integral dos testes ou implantação.


Na gestão completa, o cadastro permite não selecionar modelo. Editar dados abre nome, nascimento, telefone e e-mail preenchidos; ao salvar, confere as versões de conta e Pessoa, preserva o vínculo e aplica as validações de Membro se houver participação. A gestão de dados não exige aplicar modelo nem modifica permissões.


Ao editar dados pessoais, exigir também `membros.editar` na pastoral da própria Pessoa se Membro e em todas as pastorais dos membros vinculados se responsável legal. Falta de qualquer alcance retorna 403 sem gravação parcial. Colisão concorrente de e-mail retorna 400 por campo e reverte dados pessoais e permissões da requisição. Detalhes no [contrato](../../contracts/frontend-auth.md).

Segurança atual: antes de gravar, a API exige confirmação de identidade de até cinco minutos (senha e código quando MFA ligado); se vencida, a interface pede confirmação e só então repete a operação. Cancelar não grava. Sessão vencida por 30 minutos de inatividade exige novo login. Detalhes no [contrato](../../contracts/frontend-auth.md#reforço-de-autenticação-08112026).
