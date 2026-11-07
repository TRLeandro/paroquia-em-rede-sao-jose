# Cadastro, edição, homologação e desligamento de membros

> **Transição aprovada, implementada nesta branch (05/11/2026).** Formatos de domínio existentes são referência para adaptação; autorização-alvo por ação e alcance está no [catálogo](../REGRAS_NEGOCIO.md#27-catálogo-de-planejamento). Não inferir entrega pelo texto desta especificação.

Referências: [issue 6](https://github.com/DaviRSuassuna/Paroquia-Em-Rede/issues/6),
[UC 1.1](../casos-de-uso/rf-1/caso_de_uso_uc1-1.md),
[UC 1.2](../casos-de-uso/rf-1/caso_de_uso_uc1.2.md),
[UC 1.3](../casos-de-uso/rf-1/caso_de_uso_uc1.3.md),
[UC 1.5](../casos-de-uso/rf-1/caso_de_uso_uc1.5.md),
[autenticação](frontend-auth.md) e [design](../design/DESIGN.md).

## Permissões

Listar/detalhar exige `membros.consultar`; cadastrar, editar, homologar, desativar e reativar exigem suas ações distintas. Aviso, reenvio LGPD, consulta de anonimizados e revogação também são permissões próprias, todas com alcance por pastoral. Edição confere origem e destino. Seletores e agregações não podem ampliar o alcance. Ver [regras](../REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo).

A lista abre o perfil do membro; ações aparecem somente quando autorizadas. Gestão de contas fica na aba Usuários e grupos, sem promoção/rebaixamento em Membros. Guards não substituem validação da API.

## Formatos HTTP

| Método e rota | Entrada | Resposta consumida |
| --- | --- | --- |
| GET `/api/membros/` | sem corpo | `{count, results: MembroResumo[]}` |
| GET `/api/membros/{id}/` | sem corpo | Detalhe, com pastoral `{id,nome}` e responsável |
| POST `/api/membros/` | `nome`, `data_nascimento`, `telefone?`, `pastoral_id`, `responsavel?` | Detalhe |
| PUT `/api/membros/{id}/` | Mesmo formato de criação | Detalhe |
| PATCH `/api/membros/{id}/homologar/` | `{acao: "APROVAR" \| "RECUSAR"}` | `{id,status_aprovacao}` |
| PATCH `/api/membros/{id}/desativar/` | `{modo: "TEMPORARIO" \| "DESLIGAR"}` | `{id,ativo,...}` |
| PATCH `/api/membros/{id}/reativar/` | sem corpo | Desfaz a desativação ou cancela o desligamento agendado |
| POST `/api/membros/{id}/revogar-consentimento/` | `{confirmacao: <nome completo>}` | Anonimiza na hora, com `lgpd.revogar` no alcance |
| POST `/api/membros/{id}/enviar-aviso/` | `{mensagem}` | Aviso pelo WhatsApp (menor: telefone do responsável) |
| POST `/api/membros/{id}/reenviar-lgpd/` | sem corpo | Reenvia o link do termo |
| GET `/api/membros/{id}/funcoes/` | sem corpo | Quantas vezes serviu em cada função (`servidas`, `agendadas`) |
| GET `/api/publico/lgpd/{token}/` | sem corpo | Contexto do termo e membro, sem login |
| POST `/api/publico/lgpd/{token}/` | `{aceito: true}` | Registra o aceite pelo membro ou responsável, sem login |

Telefone: adulto exige o do membro; menor exige o do responsável e o do membro é opcional.
O responsável é obrigatório para menores de 18 anos.

## Estado, homologação e LGPD

- Cadastro nasce `APROVADO` quando o autor possui `membros.homologar` na pastoral do novo membro; caso contrário nasce `PENDENTE`. A permissão de cadastrar sozinha não concede aprovação.
- `status_aprovacao` serve só para a entrada no sistema; estar ativo é `ativo`.
- Depois de aprovado, o membro recebe pelo WhatsApp o link do termo LGPD (`/l/:token`) e só
  entra nas escalas depois de aceitar. O aceite é um único checkbox, e a data fica em
  `data_consentimento_lgpd`. Contas comuns aceitam no primeiro acesso; somente a raiz é isenta.
- **Desativar temporariamente:** fica inativo, deixa de ser elegível para novas
  escalações e envios automáticos e pode reativar. Os registros de escalação existentes
  não são apagados.
- **Desligar:** desativa e agenda a anonimização para 90 dias depois (`anonimizar_em`);
  reativar antes disso cancela o agendamento. Dados anonimizados não podem ser restaurados.
- **Revogar consentimento:** exige `lgpd.revogar` no alcance, a pedido do titular; anonimiza na hora.
- A confirmação de recusa e a desativação não pedem motivo.
- O aviso individual é síncrono, não persiste o texto e não exige atividade, aprovação
  ou aceite. Falha do gateway retorna 502 `whatsapp_indisponivel`; os envios automáticos
  do ciclo mensal usam Celery após o commit.

## Mock e limites

Desenvolvimento padrão e produção usam HTTP. `npm run start:mock` ativa o provider de mock
junto da autenticação de teste. Fixtures e implementação mock não entram no bundle de produção.
O aceite LGPD por link e o código de acesso por e-mail dependem do backend e não funcionam
no modo de demonstração.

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

Desativar membro não desativa sua conta; desativar/excluir conta não desativa o membro. Anonimizar Pessoa remove a conta, com proteção da raiz em todos os caminhos.
