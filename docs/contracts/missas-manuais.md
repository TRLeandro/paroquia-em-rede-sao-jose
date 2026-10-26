# Missas manuais e convocação — S2-FE-03 / issue #14

## Decisões do mantenedor em 25/10/2026

A entrega frontend usa a página do protótipo da `develop`, com celebração e
servidores lado a lado no desktop e empilhados abaixo de 1100 px. Substitui o
modal do checklist e inclui edição e exclusão. Categoria e total editável de
servidores são substituídos por solenidade e vagas de Coroinhas/Acólitos,
conforme o contrato previsto na [Sprint 2](../sprints/sprint-2.md).

As rotas `/missa-ultima-hora` e `/missa-ultima-hora/:id` são restritas a
`PAROCO` ou `ADMINISTRADOR`, inclusive quando combinados com outros perfis.
A consulta em `/calendario`, seção “Missas e vagas”, mantém o acesso dos
coordenadores, sem ações de gestão. Guards não substituem autorização na API.

O escopo foi aprovado com mock explícito e HTTP preparado. A entrega frontend
não comprova persistência, autorização ou disparo de WhatsApp no servidor.

## Operações e capacidades

| Operação | Mock | HTTP |
| --- | --- | --- |
| Consulta mensal | Disponível | `GET /api/missas/` já previsto em S2-BE-02 |
| Criação | Disponível | Adaptador preparado para `POST /api/missas/`; capacidade desabilitada |
| Atualização | Disponível | Adaptador preparado para `PUT /api/missas/{id}/`; capacidade desabilitada |
| Exclusão | Disponível | Adaptador preparado para `DELETE /api/missas/{id}/`; capacidade desabilitada |
| Convocação | Simulada, com alocação direta | Adaptador preparado para `POST /api/missas/{id}/convocar-ultima-hora/`; capacidade desabilitada |
| Detalhe e candidatos | Modelo local de demonstração | Sem contrato; indisponibilidade local 501, sem requisição |

`MissaBackend.capacidades` distingue gestão, detalhe, candidatos e convocação.
Todas permanecem falsas no HTTP até a integração correspondente ser entregue
com contrato e testes. A interface não usa os métodos preparados enquanto a
capacidade estiver desabilitada. Erros HTTP nunca ativam fallback para mock.

A escrita mantém `calendario_id`, `data_hora`, `titulo`, `is_solene`,
`esporadica`, `vagas_coroinhas` e `vagas_acolitos`. A criação recebe a resposta
mínima prevista `{id, titulo, esporadica}`. A convocação envia `membros_ids`
(IDs de Membro) e `mensagem_personalizada`, recebendo `mensagem` e
`convocados[{membro_id, nome, status_envio}]`.

O resumo aceita `esporadica` opcional, preservando consumidores antigos.
Ausência do campo não comprova origem manual e não autoriza convocação.
Detalhe com ocupação por pastoral e `escala_publicada`, candidatos com histórico,
impedimentos e contato do responsável são **modelos de tela**, não novos
contratos HTTP. Não há endpoint inventado para obter essas informações.

## Validações e proteções

- Título obrigatório, até 150 caracteres após retirar espaços das extremidades.
- Data válida e instante estritamente futuro no horário da paróquia, UTC-3,
  correspondente a `America/Sao_Paulo` na configuração atual.
- Vagas inteiras não negativas; pelo menos uma vaga no total.
- Calendário existente no mês/ano e não cancelado; não há abertura automática.
  Publicação do calendário não equivale a publicação da escala.
- Novos cadastros são esporádicos. A edição preserva a origem do registro.
- Apenas missas manuais futuras permitem convocação, sem exigir disponibilidade
  previamente declarada. Os selecionados ficam imediatamente escalados.
- Seleção de membros ativos, aprovados, das pastorais correspondentes, com
  contato utilizável e sem outra alocação no mesmo instante. Menores usam o
  contato do responsável. Telefone cadastrado não é telefone confirmado.
- Revalidação integral antes da alocação: sem duplicatas, sem ultrapassar vagas
  por pastoral e sem gravação parcial quando houver impedimento.
- Exclusão bloqueada com escalados ou após a realização. Alteração de horário
  bloqueada em escala publicada; alteração de vagas que exija notificar os
  escalados também fica bloqueada. Vagas nunca podem ficar abaixo da ocupação.

Cadastro e convocação são duas etapas. O ID fica preservado após a criação,
mesmo que o envio falhe; tentar novamente a convocação não cadastra outra missa.
Resultados individuais são apresentados como registro, pendência ou falha,
sem comprovar entrega nem ciência. Não há retentativa automática. Resultado
incerto de envio bloqueia repetição até verificação externa.

## Estado do mock e dependências futuras

O provider de mock mantém missas, alterações, exclusões e alocações em memória
na mesma instância usada pela consulta e pelo formulário. Recarregar a aplicação
restaura as fixtures; um ID criado nessa sessão pode deixar de existir após reload.
As missas regulares de demonstração também são inicializadas ao abrir sua rota
de edição diretamente, sem depender da consulta mensal anterior.
Candidatos refletem os cadastros do mock de membros, inclusive homologações e
inativações feitas durante a sessão. Histórico de serviço tem uma base fictícia,
acrescida das alocações locais do mês; conflitos consideram essas alocações.
Não há simulação de disponibilidade declarada nem exposição de telefones na tela.

A gestão de celebrações do calendário permanece independente, conforme o
[contrato mensal](calendario-liturgico.md); esta issue não implementa geração
real de missas nem sincroniza suas celebrações com o mock de missas.

Dependências futuras: entregar S2-BE-02/S2-BE-03, definir detalhe e candidatos,
metadados de escala, histórico, situação de envio e tratamento de retentativas.
Fila de mensagens, notificações por alteração/cancelamento, Magic Link e
integração real de WhatsApp permanecem fora deste recorte.

O teste histórico `test_exclusivo_do_padre`, de S2-BE-03, proíbe Admin, em
conflito com o aceite da issue #14 e o UC4.6. A decisão confirmada autoriza
Pároco e Admin; a correção desse teste e a autorização no servidor pertencem
à entrega backend. Não foi alterado ou enfraquecido nesta issue frontend.

## Validação

Em `frontend/`, com Node indicado em `.nvmrc`:

```bash
npm test -- --watch=false
npm run build
npm run test:e2e:mock
npm run test:e2e:http
```

Os cenários incluem validação de datas e vagas, permissões combinadas,
proteções de edição/exclusão, revalidação de candidatos, conflitos e duplicatas,
falha de convocação após cadastro, resultados parciais/incertos e sessão trocada.
Playwright cobre 360, 390, 480 e 1440 px, foco na confirmação, cancelamento,
consulta compartilhada e indisponibilidade no build HTTP sem dados fictícios.
HTTP interceptado não comprova integração com uma API real.

### Evidência local em 25/10/2026

- Testes unitários: 278 passaram em 37 arquivos, incluindo navegação real de
  criação para edição sem perder a convocação e retorno a novo cadastro.
- Build de produção e `git diff --check`: concluídos sem erros.
- Conferência no navegador integrado com dados fictícios: cadastro, edição,
  convocação, exclusão confirmada/cancelada por teclado com restauração do foco,
  ocupação atualizada na consulta e painéis responsivos em 360, 390, 480 e 1440 px,
  sem rolagem horizontal da página.
- Ambas as suítes Playwright foram iniciadas, mas os cenários não executaram:
  o Chromium v1248 não estava instalado e o download oficial falhou por timeout.
  A conferência no navegador integrado não substitui a execução dessas suítes.
