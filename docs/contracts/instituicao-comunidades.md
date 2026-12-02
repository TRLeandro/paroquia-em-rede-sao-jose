# Identidade institucional (White-Label) e comunidades

> **Contrato da implementação local.** Autorização por ação e alcance conforme o [catálogo](../REGRAS_NEGOCIO.md#27-catálogo-de-planejamento). Este documento não comprova implantação em produção.

Contrato atual da API (base `/api/`). Fonte: `backend/administrativo/instituicao_views.py`,
`backend/administrativo/instituicao_serializers.py` e `backend/administrativo/services/instituicao.py`.
Erros seguem `{"detail": "...", "code": "..."}` (com `campos` quando houver erro por campo).

## Permissões e papéis

| Código | Alcance | Operações |
| --- | --- | --- |
| `instituicao.consultar` | `SEM_PASTORAL` | `GET /api/configuracoes/instituicao/` |
| `instituicao.editar` | `SEM_PASTORAL` (depende de `instituicao.consultar`) | `PATCH /api/configuracoes/instituicao/`, `POST .../restaurar/`, `POST/DELETE .../logo/` |
| `comunidades.consultar` | `GLOBAL` | `GET /api/comunidades/` e `GET /api/comunidades/{id}/` |
| `comunidades.cadastrar` | `GLOBAL` (depende de `comunidades.consultar`) | `POST /api/comunidades/` |
| `comunidades.editar` | `GLOBAL` (depende de `comunidades.consultar`) | `PATCH /api/comunidades/{id}/` |
| `comunidades.excluir` | `GLOBAL` (depende de `comunidades.consultar`) | `DELETE /api/comunidades/{id}/` |

Novas permissões iniciam negadas em todas as contas comuns e `GrupoModelo`; apenas a conta raiz recebe acesso automático.
O seletor operacional `GET /api/comunidades/escolha/` aceita qualquer conta autenticada que possua ao menos uma das permissões: `comunidades.consultar`, `horarios.consultar`, `missas.consultar`, `escalas.consultar`, `calendario.consultar`, `convocacoes.criar` ou `painel.consultar`.

## Endpoints públicos (boot e logotipo)

As rotas públicas usam `AllowAny`, `authentication_classes=[]` e `throttle_scope="publico"` (60 req/min). Não retornam dados pessoais (PII).

### `GET /api/publico/instituicao/`

Retorna a identidade consolidada na cascata: registro singleton `ConfiguracaoInstituicao` no banco → variáveis de ambiente `PAROQUIA_*` → padrão do Santuário Nossa Senhora de Fátima.

- **Cabeçalhos de resposta:** `Cache-Control: no-cache` e `ETag: "<sha256>"` (calculado sobre o JSON canônico).
- **Revalidação condicional:** aceita `If-None-Match` (inclusive `W/` e `*`), retornando `304 Not Modified` com os mesmos `ETag` e `Cache-Control: no-cache`.

```json
{
  "sistema_nome": "Paróquia em Rede",
  "nome_curto": "Santuário N. Sra. de Fátima",
  "nome_completo": "Santuário Nossa Senhora de Fátima",
  "secretaria_label": "secretaria do Santuário",
  "secretaria_contato": "(63) 3218-8500",
  "lgpd_armazenamento_texto": "Em servidores da Microsoft nos Estados Unidos. São apagados em até 90 dias depois que você sai da pastoral ou revoga o aceite.",
  "cor_primaria": "#16305A",
  "pdf_modelo": "padrao",
  "tem_logo": false,
  "logo_url": "",
  "usa_comunidades": false
}
```

- `logo_url`: `"/api/publico/instituicao/logo/?v=<logo_etag>"` quando `tem_logo=true`, ou `""` quando `tem_logo=false`.
- `usa_comunidades`: `true` quando existe ao menos uma `Comunidade` com `ativa=true`; `false` caso contrário.

### `GET /api/publico/instituicao/logo/`

Serve os bytes binários do logotipo re-encodado no servidor.

- **Sem logotipo configurado:** `404` (`{"detail": "Logotipo não configurado.", "code": "not_found"}`).
- **Resposta `200`:** `Content-Type` seguro (`image/png`, `image/jpeg` ou `image/webp`), `Content-Disposition: inline`, `X-Content-Type-Options: nosniff`, `ETag: "<logo_etag>"` e `Cache-Control: public, max-age=300, must-revalidate`.
- **Revalidação condicional:** `If-None-Match` retorna `304 Not Modified` com `ETag`, `X-Content-Type-Options: nosniff` e `Cache-Control`.

## Endpoints administrativos de identidade institucional

### `GET /api/configuracoes/instituicao/`

Exige `instituicao.consultar`. Retorna o mesmo formato de `/api/publico/instituicao/` acrescido de `version` (inteiro `>= 0`; retorna `0` antes da primeira gravação no banco).

### `PATCH /api/configuracoes/instituicao/`

Exige `instituicao.editar`. Aceita atualização parcial com bloqueio otimista obrigatório via `version`:

- **`version` obrigatório:** ausência, vazio ou tipo inválido retorna `400` (`campos.version`).
- **Conflito de concorrência:** `version` diferente da versão persistida retorna `409` (`{"detail": "...", "code": "conflito_versao"}`).
- **Validações de campos:**
  - `sistema_nome` (máx. 100), `nome_curto` (máx. 100), `nome_completo` (máx. 200), `secretaria_label` (máx. 120), `secretaria_contato` (máx. 120) e `lgpd_armazenamento_texto` (máx. 1000): não podem ser em branco quando enviados (`400`).
  - `cor_primaria`: deve seguir estritamente `#RRGGBB` (normalizado em maiúsculas) e atingir razão de contraste WCAG AA `>= 4.5:1` contra `#FFFFFF` (`400` caso contrário).
  - `pdf_modelo`: `"padrao"` ou `"grade_pastorais"` (`400` para outros valores).
- **Observação LGPD:** o termo jurídico em `/termos/termo-lgpd-v2.pdf` permanece estático; apenas os textos da tela de aceite/avisos usam `secretaria_label`, `secretaria_contato` e `lgpd_armazenamento_texto`.

### `POST /api/configuracoes/instituicao/restaurar/`

Exige `instituicao.editar`. Aceita `{version?}` opcional no corpo (`409 conflito_versao` se informado e desatualizado). Limpa os overrides do registro singleton no banco (incluindo logotipo) e retorna `200` com os valores restaurados para o fallback de ambiente/`PADROES_FATIMA`.

### `POST /api/configuracoes/instituicao/logo/`

Exige `instituicao.editar`. Recebe `multipart/form-data` com campo obrigatório `arquivo` e campo opcional `version` (`409 conflito_versao` se informado e desatualizado).

- **Validação e sanitização (`Pillow`):**
  - Tamanho máximo: 256 KB (`262.144` bytes) na entrada e após o re-encode.
  - Formatos permitidos exclusivamente: `PNG`, `JPEG`/`JPG` e `WEBP`. SVG, HTML, texto, arquivos vazios ou corrompidos retornam `400`.
  - Dimensões máximas de origem: `4096×4096`; imagens maiores que `512×512` são redimensionadas proporcionalmente com `LANCZOS`.
  - A imagem é re-encodada com cópia limpa apenas dos pixels (removendo EXIF, comentários, perfis ICC e chunks auxiliares), com geração de `logo_etag` via SHA-256.
  - Não aceita URL externa (sem risco de SSRF).
- **Resposta `200`:** retorna `ConfiguracaoInstituicaoSerializer` atualizado (`tem_logo: true`, `logo_url`).

### `DELETE /api/configuracoes/instituicao/logo/`

Exige `instituicao.editar`. Remove `logo_bytes`, `logo_content_type` e `logo_etag` do singleton. Retorna `200` com `tem_logo: false` e `logo_url: ""`.

## Endpoints de comunidades e capelas

### `GET /api/comunidades/escolha/`

Lista mínima para seletores operacionais (Horários Semanais, Missas e filtro de PDF em Escalas). Retorna somente comunidades com `ativa=true`, ordenadas por `nome`, sem paginação:

```json
[
  { "id": 1, "nome": "Matriz Nossa Senhora de Fátima", "sigla": "MAT" },
  { "id": 2, "nome": "Capela São José", "sigla": "PSJ" }
]
```

Retorna `403` se a conta não possuir nenhuma das permissões operacionais listadas na tabela de permissões.

### CRUD `/api/comunidades/`

Sem paginação (`pagination_class = None`), ordenado por `nome`.

| Método e rota | Permissão | Entrada e comportamento |
| --- | --- | --- |
| `GET /api/comunidades/` | `comunidades.consultar` | Lista `[{id, nome, sigla, ativa, version, total_horarios, total_missas}]` |
| `GET /api/comunidades/{id}/` | `comunidades.consultar` | Detalhe da comunidade (`404` se inexistente) |
| `POST /api/comunidades/` | `comunidades.cadastrar` | `{nome, sigla, ativa?}` (`ativa` padrão `true`). Retorna `201` |
| `PATCH /api/comunidades/{id}/` | `comunidades.editar` | `{version?, nome?, sigla?, ativa?}`. Se `version` informado e desatualizado, retorna `409 conflito_versao` |
| `DELETE /api/comunidades/{id}/` | `comunidades.excluir` | Exclui quando sem vínculos (`204`). Com vínculos em `HorarioSemanal` ou `Missa`, retorna `409` |

- **Normalização e unicidade:** `nome` (até 120 caracteres) recebe `strip()`; `sigla` (até 16 caracteres) recebe `strip().upper()`. Ambos têm unicidade case-insensitive no serializer e no banco (`uniq_comunidade_nome_ci`, `uniq_comunidade_sigla_ci`), retornando `400` em caso de duplicidade ou campo vazio.
- **Vínculo em uso no `DELETE`:** `CelebracaoBase.comunidade` usa `on_delete=PROTECT`. Ao tentar excluir comunidade vinculada a horários ou missas, a API retorna:

```json
{
  "detail": "Não é possível excluir uma comunidade vinculada a horários ou missas.",
  "code": "comunidade_em_uso"
}
```

Status HTTP: `409 Conflict`.

## Códigos de erro resumidos

| HTTP | Código (`code`) | Situação |
| --- | --- | --- |
| `400` | `invalid` / erro de validação | `version` ausente/inválido no PATCH da instituição, cor fora de `#RRGGBB` ou contraste `< 4,5:1`, formato/tamanho/dimensão de logo inválido, nome/sigla vazios ou duplicados |
| `403` | `permission_denied` | Conta sem a permissão exigida ou sem acesso operacional para `/api/comunidades/escolha/` |
| `404` | `not_found` | `GET /api/publico/instituicao/logo/` sem logo cadastrado ou comunidade inexistente |
| `409` | `conflito_versao` | `version` desatualizado em instituição ou comunidade |
| `409` | `comunidade_em_uso` | Tentativa de `DELETE /api/comunidades/{id}/` com horários ou missas vinculados |
