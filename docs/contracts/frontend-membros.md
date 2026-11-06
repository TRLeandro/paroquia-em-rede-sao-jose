# Cadastro, edição, homologação e desligamento de membros

Referências: [issue 6](https://github.com/DaviRSuassuna/Paroquia-Em-Rede/issues/6),
[UC 1.1](../casos-de-uso/rf-1/caso_de_uso_uc1-1.md),
[UC 1.2](../casos-de-uso/rf-1/caso_de_uso_uc1.2.md),
[UC 1.3](../casos-de-uso/rf-1/caso_de_uso_uc1.3.md),
[UC 1.5](../casos-de-uso/rf-1/caso_de_uso_uc1.5.md),
[autenticação](frontend-auth.md) e [design](../design/DESIGN.md).

## Permissões

| Ação | Quem |
| --- | --- |
| Listar e ver o perfil | Pároco e Admin (todas as pastorais); Coordenador (só a própria pastoral, sem coluna de outra) |
| Cadastrar e editar | Admin, Pároco e Coordenador (este só na própria pastoral) |
| Homologar (aprovar/recusar) | Pároco e Admin |
| Desativar, desligar e reativar | Pároco e Admin |
| Revogar consentimento (anonimiza na hora) | Só Admin |
| Enviar aviso e reenviar o link LGPD | Admin, Pároco e Coordenador da pastoral |

O que o perfil não pode usar não aparece na tela. A lista de Membros não tem ícones
de ação: clicar na linha abre o perfil, onde ficam editar, aviso e desativar.
Guards e ações ocultas não substituem a validação no servidor.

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
| POST `/api/membros/{id}/revogar-consentimento/` | `{confirmacao: <nome completo>}` | Anonimiza na hora (só Admin) |
| POST `/api/membros/{id}/enviar-aviso/` | `{mensagem}` | Aviso pelo WhatsApp (menor: telefone do responsável) |
| POST `/api/membros/{id}/reenviar-lgpd/` | sem corpo | Reenvia o link do termo |
| GET `/api/membros/{id}/funcoes/` | sem corpo | Quantas vezes serviu em cada função (`servidas`, `agendadas`) |
| GET `/api/publico/lgpd/{token}/` | sem corpo | Contexto do termo e membro, sem login |
| POST `/api/publico/lgpd/{token}/` | `{aceito: true}` | Registra o aceite pelo membro ou responsável, sem login |

Telefone: adulto exige o do membro; menor exige o do responsável e o do membro é opcional.
O responsável é obrigatório para menores de 18 anos.

## Estado, homologação e LGPD

- Cadastro feito pelo **Coordenador** nasce `PENDENTE` e vai para a homologação do Pároco.
  Cadastro feito pelo **Pároco ou Admin** já nasce `APROVADO`.
- `status_aprovacao` serve só para a entrada no sistema; estar ativo é `ativo`.
- Depois de aprovado, o membro recebe pelo WhatsApp o link do termo LGPD (`/l/:token`) e só
  entra nas escalas depois de aceitar. O aceite é um único checkbox, e a data fica em
  `data_consentimento_lgpd`. Pároco e Coordenador aceitam no primeiro acesso; o Administrador é isento.
- **Desativar temporariamente:** fica inativo, deixa de ser elegível para novas
  escalações e envios automáticos e pode reativar. Os registros de escalação existentes
  não são apagados.
- **Desligar:** desativa e agenda a anonimização para 90 dias depois (`anonimizar_em`);
  reativar antes disso cancela o agendamento. Dados anonimizados não podem ser restaurados.
- **Revogar consentimento:** só o Admin, a pedido do titular; anonimiza na hora.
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
