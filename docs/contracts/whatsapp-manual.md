# Contrato do envio manual pelo WhatsApp

> Contrato implementado localmente em 29/12/2026 (branch `feat/whatsapp-envio-manual`), sem novas migrations. Este documento descreve o comportamento do código local e não comprova implantação em produção.

Referências: [regras de negócio](../REGRAS_NEGOCIO.md#10-notificações-e-rotinas), [autenticação](frontend-auth.md), [membros e LGPD](frontend-membros.md), [design](../design/DESIGN.md) e [segurança](../../SECURITY.md).

## Modos de `WHATSAPP_BACKEND`

O cliente de WhatsApp é selecionado pela variável `WHATSAPP_BACKEND` (padrão `console` em `backend/config/settings.py`). A API expõe o modo consolidado em `whatsapp_modo` e em `modo` no status da conexão:

| `WHATSAPP_BACKEND` | Cliente (`services/whatsapp.py`) | `whatsapp_modo` / `modo` | Comportamento |
| --- | --- | --- | --- |
| `manual` | `ManualWhatsAppClient` | `"manual"` | Sem chamadas de rede, sem pareamento, sem QR Code e sem registro de mensagens, telefones ou tokens em logs. O operador envia links `wa.me` pelo próprio WhatsApp |
| `evolution` | `EvolutionApiWhatsAppClient` | `"automatico"` | Disparo automático via Evolution API v2 (serviço opcional `evolution-api` com `profiles: ["evolution"]` em `deploy/docker-compose.vps.yml` e `deploy/docker-compose.prod.yml`) |
| `console` | `ConsoleWhatsAppClient` | `"automatico"` | Somente desenvolvimento: imprime e registra destinatário e mensagem completa no terminal/log |

Valores diferentes de `manual`, `evolution` e `console` levantam `RuntimeError("WHATSAPP_BACKEND inválido.")` em `get_cliente()`.

Quando `WHATSAPP_BACKEND=manual`:

- `vigiar_whatsapp` retorna `"manual"` sem consultar gateway nem enviar e-mails de queda/reconexão.
- `conexao_whatsapp.estado_atual()` ignora cache com `modo` divergente ou ausente.
- **Nenhum** envio automático sai externamente em modo `manual`: o cliente manual é no-op para todas as tarefas Celery (`enviar_coleta`, `enviar_link_lgpd`, `enviar_ciencia` na convocação de última hora, `enviar_pdfs` e `enviar_lembretes_24h`). Na publicação, o operador distribui o PDF geral da escala manualmente.

## Permissões reutilizadas

Nenhuma permissão nova foi criada. As rotas do modo manual reutilizam permissões existentes do catálogo (`backend/administrativo/permissions.py`):

| Permissão | Alcance | Uso no modo manual |
| --- | --- | --- |
| `disponibilidades.consultar` | `POR_PASTORAL` | `GET /api/escalas-mes/{id}/links-coleta/` e aba "Coleta de disponibilidade" |
| `lgpd.reenviar` | `POR_PASTORAL` | `GET /api/membros/links-lgpd/`, `GET /api/membros/{id}/link-lgpd/`, aba "Termo LGPD pendente" e ação "Enviar link LGPD" no perfil |
| `membros.enviar_aviso` | `POR_PASTORAL` | `POST /api/membros/{id}/enviar-aviso/` |
| `escalas.exportar_pdf` | `POR_PASTORAL` | Aba "Escala publicada (PDF)" da central de envio manual (download do PDF geral) |
| `whatsapp.consultar` / `whatsapp.reconectar` | `SEM_PASTORAL` | `GET /api/whatsapp/status/` e `POST /api/whatsapp/reconectar/` |

## Rotas e contratos HTTP

Todas as rotas que retornam links assinados ou `wa_url` incluem o cabeçalho `Cache-Control: no-store, private`. No frontend, `memoriaTelasInterceptor` exclui explicitamente `links-coleta`, `links-lgpd`, `link-lgpd` e `whatsapp` do cache em memória.

### `GET /api/auth/me/` (e resposta de login)

`UsuarioLogadoSerializer` inclui o campo adicional:

```json
{
  "id": 7,
  "pessoa_id": 12,
  "nome_completo": "Maria da Silva",
  "email": "maria@exemplo.org",
  "raiz": false,
  "conta_ativa": true,
  "permissoes": [],
  "precisa_aceitar_lgpd": false,
  "whatsapp_modo": "manual"
}
```

- Valores de `whatsapp_modo`: `"manual"` ou `"automatico"`.
- Presente em `GET /api/auth/me/` e em `{"user": ...}` nas respostas de `POST /api/auth/login/` e `POST /api/auth/login/codigo/`.

### `GET /api/whatsapp/status/`

Permissão: `whatsapp.consultar`. Aceita `?atualizar=1` para forçar verificação imediata.

Inclui o campo `modo` (`"manual"` ou `"automatico"`). Em `WHATSAPP_BACKEND=manual`:

```json
{
  "estado": "manual",
  "conectado": true,
  "modo": "manual",
  "desde": "2026-12-29T15:00:00-03:00",
  "verificado_em": "2026-12-29T15:00:00-03:00"
}
```

Nesse modo, não dispara e-mail de alerta e o sino do frontend não exibe aviso de WhatsApp desconectado.

### `POST /api/whatsapp/reconectar/`

Permissão: `whatsapp.reconectar`.

Em `WHATSAPP_BACKEND=manual`, retorna `200` sem chamar `conectar()` nem gerar QR Code:

```json
{
  "estado": "manual",
  "conectado": true,
  "modo": "manual",
  "desde": "2026-12-29T15:00:00-03:00",
  "verificado_em": "2026-12-29T15:00:00-03:00",
  "qrcode": "",
  "codigo": ""
}
```

### `GET /api/escalas-mes/{id}/links-coleta/?pastoral=`

- Permissão: `disponibilidades.consultar` (filtrada pelo alcance por pastoral; se `?pastoral=` for informado fora do alcance, retorna `403`).
- Cabeçalho: `Cache-Control: no-store, private`.
- Elegibilidade: membros ativos, `status_aprovacao="APROVADO"`, `data_consentimento_lgpd` preenchido e pertencentes a pastoral com `vagas > 0` em alguma missa do mês. Ordenado por `nome_completo`.
- Erros:
  - `400` com `code: "coleta_fechada"` e `detail: "A coleta deste mês não está aberta."` quando `status_escala != "EM_COLETA"`, `fim_coleta` ausente ou já vencido.
  - `400` quando `?pastoral=` não é inteiro positivo válido (`FiltroSerializer`).
  - `403` sem permissão ou com `?pastoral=` fora do alcance.
  - `404` quando `EscalaMes` não existe.

Exemplo de resposta `200`:

```json
{
  "escala_mes_id": 10,
  "ano": 2027,
  "mes": 1,
  "fim_coleta": "2027-01-10T23:59:00-03:00",
  "membros": [
    {
      "membro_id": 42,
      "nome": "João Pedro",
      "pastoral_id": 1,
      "pastoral_nome": "Coroinhas",
      "menor": true,
      "destinatario_nome": "Ana Paula",
      "destinatario_telefone": "63999990001",
      "para_responsavel": true,
      "sem_telefone": false,
      "link": "https://paroquia.exemplo.org/d/<token>",
      "mensagem": "Olá! Informe sua disponibilidade...",
      "wa_url": "https://wa.me/5563999990001?text=...",
      "respondeu": false
    }
  ]
}
```

### `GET /api/membros/links-lgpd/?pastoral=`

- Permissão: `lgpd.reenviar` (filtrada pelo alcance por pastoral).
- Cabeçalho: `Cache-Control: no-store, private`.
- Elegibilidade: membros ativos, `status_aprovacao="APROVADO"`, `data_consentimento_lgpd` nulo e `anonimizado=False`. Ordenado por `nome_completo`.
- Erros:
  - `400` com `{"detail": "Pastoral inválida.", "code": "invalid", "campos": {"pastoral": ["Pastoral inválida."]}}` quando `?pastoral=` não é composto exclusivamente por dígitos ASCII positivos (rejeita texto, zero, negativos e dígitos não-ASCII).
  - `403` sem permissão ou com `?pastoral=` fora do alcance de `lgpd.reenviar`.

Exemplo de resposta `200` (array de objetos):

```json
[
  {
    "membro_id": 15,
    "nome": "Carlos Eduardo",
    "pastoral_id": 2,
    "pastoral_nome": "Acólitos",
    "menor": false,
    "destinatario_nome": "Carlos Eduardo",
    "destinatario_telefone": "",
    "para_responsavel": false,
    "sem_telefone": true,
    "link": "https://paroquia.exemplo.org/l/<token>",
    "mensagem": "Olá! Aceite o termo LGPD...",
    "wa_url": ""
  }
]
```

### `GET /api/membros/{id}/link-lgpd/`

- Permissão: `lgpd.reenviar` na pastoral do membro.
- Cabeçalho: `Cache-Control: no-store, private`.
- Resposta `200`: um único objeto no mesmo formato dos itens de `GET /api/membros/links-lgpd/`.
- Erros:
  - `400` com `{"detail": "Este membro já aceitou o termo.", "code": "invalid"}` se `data_consentimento_lgpd` já estiver preenchido.
  - `400` com `{"detail": "Somente membros aprovados e ativos recebem o link.", "code": "invalid"}` se o membro estiver inativo, pendente, recusado ou anonimizado.
  - `403` se a pastoral do membro estiver fora do alcance de `lgpd.reenviar`.
  - `404` se o membro não existir.

### `POST /api/membros/{id}/enviar-aviso/`

- Permissão: `membros.enviar_aviso` na pastoral do membro.
- Entrada: `{"mensagem": "..."}`.
- Em `WHATSAPP_BACKEND=manual`:
  - Cabeçalho: `Cache-Control: no-store, private`.
  - Não dispara envio externo nem registra o texto; retorna `200` com `status: "MANUAL"` e `wa_url`:

```json
{
  "status": "MANUAL",
  "destinatario": "63999990002",
  "enviado_para_responsavel": false,
  "wa_url": "https://wa.me/5563999990002?text=..."
}
```

- Em `WHATSAPP_BACKEND=evolution` ou `console`: mantém o comportamento existente (`status: "ENVIADO"`, sem `wa_url`, e `502 whatsapp_indisponivel` em falha do gateway).
- Sem telefone do destinatário (ou do responsável, se menor): retorna `400` em ambos os modos.

## Regras transversais de payload e navegador

- **Menor de 18 anos (`RN-11`):** quando `menor` é `true`, `para_responsavel` também é `true`; `destinatario_nome` e `destinatario_telefone` usam os dados do responsável legal (quando vinculado). A idade é calculada na geração do link.
- **Telefone ausente (`sem_telefone`):** quando o telefone normalizado do destinatário fica vazio, a API retorna `sem_telefone: true` e `wa_url: ""`. O botão de abrir WhatsApp fica desabilitado na interface, preservando "Copiar" / "Copiar mensagem" para envio por outro meio.
- **Normalização de `wa_url`:** mantém apenas dígitos e acrescenta DDI `55` quando o número possui 10 ou 11 dígitos. Formato final: `https://wa.me/<digitos>?text=<mensagem codificada com quote(..., safe="")>`. No frontend, `urlWhatsappSegura()` aceita apenas protocolo `https:` e hostname exato `wa.me`, e a abertura usa `window.open(urlSegura, '_blank', 'noopener,noreferrer')`.
- **Persistência local no navegador:** o marcador de "Link enviado" fica apenas em `localStorage` nas chaves `paroquia:envio-manual:coleta:<mesId>` e `paroquia:envio-manual:lgpd`. Cada chave armazena exclusivamente um array JSON de inteiros positivos (`membro_id`). Nenhum token, link, mensagem, nome ou telefone é persistido localmente.
