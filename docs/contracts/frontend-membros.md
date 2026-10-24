# S1-FE-03 — cadastro, edição e homologação de membros

Referências: [issue 6](https://github.com/DaviRSuassuna/Paroquia-Em-Rede/issues/6),
[UC 1.1](../casos-de-uso/rf-1/caso_de_uso_uc1-1.md),
[UC 1.2](../casos-de-uso/rf-1/caso_de_uso_uc1.2.md),
[UC 1.3](../casos-de-uso/rf-1/caso_de_uso_uc1.3.md),
[UC 1.5](../casos-de-uso/rf-1/caso_de_uso_uc1.5.md),
[autenticação](frontend-auth.md) e [design](../design/DESIGN.md).

## Permissões

As telas consultam `AuthService.currentUser` e combinam os perfis atuais.
Pároco e Administrador homologam e desativam. Cadastro e edição são permitidos
para Administrador e Coordenador; este só opera na própria pastoral.
Pároco com perfil adicional de Coordenador pode cadastrar/editar nessa pastoral.
Não existe seletor de perfil nas telas. Guards e ações ocultas controlam a
interface; o servidor valida definitivamente o acesso e o vínculo pastoral.

## Formatos HTTP

| Método e rota | Entrada | Resposta consumida |
| --- | --- | --- |
| GET `/api/membros/` | — | `{count, results: MembroResumo[]}` |
| GET `/api/membros/{id}/` | — | Detalhe, com pastoral `{id,nome}` |
| POST `/api/membros/` | `nome`, `data_nascimento`, `telefone?`, `pastoral_id`, `responsavel?` | Detalhe |
| PUT `/api/membros/{id}/` | Mesmo formato de criação | Detalhe |
| PATCH `/api/membros/{id}/homologar/` | `{acao: "APROVAR" \| "RECUSAR"}` | `{id,status_aprovacao}` |
| PATCH `/api/membros/{id}/desativar/` | Sem corpo | `{id,ativo}` |

O detalhe é normalizado para `pastoral_id` no adaptador HTTP. A listagem usa
somente o resumo fornecido pela API: não faz uma consulta de detalhe por linha.
A fila consulta o detalhe apenas do candidato atual. O resumo contém idade,
nome da pastoral e contato; código, função, formação, autor e data de cadastro
não são inventados quando a API não os fornece.

O formulário converte datas mascaradas para ISO (`yyyy-mm-dd`). Menor exige
responsável com nome, telefone e nascimento; telefone próprio é opcional.
Adulto exige telefone próprio. Um responsável existente continua visível na
edição quando o membro passa a ser adulto, e seus dados são preservados.
O grupo de responsável preenchido deve estar completo.

`data_consentimento_lgpd` é somente de resposta: o formulário não coleta aceite,
não envia `termoConsentimento` e não altera consentimento na edição. Magic Link
e aceite pelo titular pertencem à Sprint 4.

## Estado e erros

Cadastro nasce `PENDENTE` e `ativo: true`. Aprovar/recusar altera somente
`status_aprovacao`; desativar altera somente `ativo` de membro aprovado e ativo.
As respostas parciais são mescladas à listagem sem perder nome, contato ou pastoral.
Recusado continua distinto de Inativo. A confirmação de recusa não pede motivo.
A desativação também não coleta motivo, pois o endpoint não o registra.

Carregamento, falha e nova tentativa são explícitos. Erro de listagem não aparece
como fila concluída; erros de gravação preservam os dados e não simulam sucesso.
Botões de decisão e envio são bloqueados durante a requisição. A confirmação
mantém o candidato decidido, inclusive no último item, e o contador avança apenas
em “Próxima pendência”. A interface não afirma que notificações foram enviadas.
Respostas de sessão encerrada não repovoam a listagem.

## Mock e limites

Desenvolvimento padrão e produção usam HTTP. `npm start -- --configuration mock`
ativa o provider de mock junto da autenticação de teste. Fixtures e implementação
mock não entram no bundle de produção. O mock aplica o vínculo pastoral e mantém
os dados somente durante a execução; erros HTTP não ativam fallback para mock.
O catálogo de pastorais do mock permite os mesmos perfis administrativos da API.

A reativação está descrita na UC 1.5, sem nova homologação, mas não há endpoint no
backend atual. A tela não oferece reativação simulada. Essa dependência não é
resolvida alterando aprovação nem implementando contrato novo implicitamente.
Notificações WhatsApp e coleta de consentimento futura não são entregues aqui.

## Validação

Em `frontend/`, com Node indicado em `.nvmrc`:

```bash
npm test -- --watch=false
npm run build
npm run test:e2e:mock
npm run test:e2e:http
```

Se Chromium estiver instalado pelo sistema, o Playwright aceita
`PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` com o caminho do executável. As variáveis `PLAYWRIGHT_MOCK_PORT` e
`PLAYWRIGHT_HTTP_PORT` permitem usar portas isoladas sem reutilizar uma instância
de desenvolvimento já aberta.
E2E HTTP intercepta respostas no navegador e não comprova integração com um
backend real. A suíte inclui cadastro/edição, perfis, homologação, falhas HTTP e
verificações de largura em 360px, 480px, 1024px e desktop.
