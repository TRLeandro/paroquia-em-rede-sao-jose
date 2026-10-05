# Testes do backend — escritos a partir das issues (TDD)

São 249 testes: 48 unitários e 201 de API. Eles nasceram dos contratos e dos critérios de aceite das issues `[Backend]` de `docs/sprints/` (#S1-BE-01 a #S4-BE-03). Onde a issue não fala nada, entram as regras (RN/RNF) dos casos de uso.

O backend ainda não existe, então **a suíte começa vermelha de propósito**. Cada issue fica pronta quando os testes com a etiqueta dela passam.

## Como rodar

```powershell
cd backend
pip install -r requirements-dev.txt                       # freezegun (controla o relógio nos testes)

python manage.py test tests                                # tudo
python manage.py test tests --tag=s3-be-03                 # uma issue
python manage.py test tests --tag=uc5.2-rn-11              # uma regra de caso de uso
python manage.py test tests --tag=unit                     # só os unitários (rápidos, quase sem banco)
python manage.py test tests --exclude-tag=postgres         # sem os testes que exigem PostgreSQL
```

### Enquanto a peça não existe

O teste falha com uma mensagem como esta:

```
NaoImplementado: Ainda não implementado: administrativo.services.escala.alocar_vagas (S3-BE-03, nome PROPOSTA)
```

## Estrutura

| Arquivo | Para quê |
|---|---|
| `interfaces.py` | **Onde a suíte procura cada peça do código.** O nome vem da issue ([ISSUE]) ou é uma [PROPOSTA]. Se vocês implementarem com outro nome ou caminho, mudem **só aqui**. |
| `fabricas.py` | Cria dados de teste. É o **único lugar que conhece os nomes dos campos dos modelos**, tirados dos checklists das issues. Campo com outro nome? Ajustem aqui. |
| `base.py` | `BaseAPITest`: 2 pastorais e um usuário por perfil. Também traz o `WhatsAppFalso` e as etiquetas `issue()`, `conflito()` e `lacuna()`. |
| `unit/` | Testes unitários: permissões, idade, expansão da grade, Magic Link, algoritmo de alocação e gateway de WhatsApp. |
| `api/` | Um arquivo por issue, testando o contrato HTTP (rota, método, payload, status e campos da resposta). |

## Matriz issue × testes

| Issue | Arquivo(s) | Testes |
|---|---|---:|
| #S1-BE-01 Setup | `api/test_s1_be_01_setup.py` | 7 |
| #S1-BE-02 Auth JWT e perfis | `api/test_s1_be_02_auth_perfis.py`, `unit/test_permissoes_e_idade.py` | 23 |
| #S1-BE-03 Membros, LGPD e homologação | `api/test_s1_be_03_membros.py`, `unit/test_permissoes_e_idade.py` | 33 |
| #S1-BE-04 Listagem e aviso | `api/test_s1_be_04_listagem_aviso.py`, `unit/test_whatsapp.py` | 22 |
| #S2-BE-01 Calendário litúrgico | `api/test_s2_be_01_calendario.py` | 17 |
| #S2-BE-02 Grade e geração de missas | `api/test_s2_be_02_grade_missas.py`, `unit/test_grade.py` | 20 |
| #S2-BE-03 Missas manuais e última hora | `api/test_s2_be_03_missas_manuais.py` | 18 |
| #S3-BE-01 Magic Link | `api/test_s3_be_01_magic_link.py`, `unit/test_magic_link.py` | 25 |
| #S3-BE-02 Escalação à força | `api/test_s3_be_02_escalar_forca.py` | 15 |
| #S3-BE-03 Escala prévia e homologação | `api/test_s3_be_03_escala.py`, `unit/test_alocacao.py` | 32 |
| #S4-BE-01 WhatsApp, convocação e ciência | `api/test_s4_be_01_notificacoes.py`, `unit/test_whatsapp.py`, `unit/test_magic_link.py` | 20 |
| #S4-BE-02 Dashboard e PDF | `api/test_s4_be_02_dashboard_pdf.py` | 12 |
| #S4-BE-03 Rotinas e ciclo completo (E2E) | `api/test_s4_be_03_rotinas_ciclo.py` | 12 |

Alguns testes cobrem mais de uma issue, por isso a soma da tabela passa de 249.

## Testes pulados de propósito

| Tipo | Teste | Motivo |
|---|---|---|
| CONFLITO | `test_admin_promove` (S1-BE-02) | O critério de aceite diz "Pároco **ou Admin** promove"; UC2.1-RN-13 diz "só o Pároco". |
| CONFLITO | `test_admin_aprova` (S1-BE-03) | O contrato diz homologar "(Exclusivo Pároco)"; o checklist da mesma issue diz `IsPadreOrAdmin`. |
| CONFLITO | `test_admin_homologa` (S2-BE-01) | O critério diz "Apenas o Pároco"; o checklist diz `IsPadreOrAdmin`. |
| CONFLITO | `test_coordenador_nao_cria` (S2-BE-03) | O contrato diz "POST /api/missas/ (Pároco ou Admin)"; o contexto da issue diz "Pároco **ou Coordenadores**". |
| CONFLITO | `test_admin_publica` (S3-BE-03) | O critério diz "Apenas o Pároco"; UC5.4-RN-02 diz "Pároco e Administrador". |
| LACUNA | `test_coordenador_submete_para_o_padre` (S2-BE-01) | Existe o status `PENDENTE_APROVACAO`, mas não existe rota para o coordenador submeter o calendário. |
| LACUNA | `test_coleta_com_mais_de_5_dias_fica_bloqueada` (S4-BE-03) | A issue não diz o que muda no sistema quando a coleta é encerrada. |
| LACUNA | `test_evolution_com_http_mockado` (S4-BE-01) | A configuração do `EvolutionApiWhatsAppClient` não está definida. |
| AMBIENTE | `test_duas_requisicoes_simultaneas` (S3-BE-02) | Só roda no PostgreSQL. |

Quando a equipe decidir, basta **remover o `@conflito(...)` ou o `@lacuna(...)`** e ajustar o teste, se for preciso.

## Pontos das issues que a suíte assumiu (vale revisar)

1. **`pastoral` muda de formato entre respostas.** No `POST /api/membros/` ela volta como `{"id", "nome"}`; na listagem, como texto (`"Coroinhas"`). Os testes seguem as duas formas, como estão nas issues.
2. **`dia_semana`: 0 = domingo … 6 = sábado.** O exemplo da S2-BE-02 usa `6` para a vigília de sábado.
3. **Fuso horário.** Os exemplos usam `07:00:00Z`, mas a missa é às 7h **locais** (America/Sao_Paulo). Os testes exigem horário com fuso e conferem a hora local.
4. **Vagas por pastoral.** A Missa tem `vagas_coroinhas` e `vagas_acolitos` fixos; a escala é por pastoral.
5. **O Magic Link não pode expor IDs (UC7.1-RN-14).** Assinar o token com `django.core.signing`, como sugere a S3-BE-01, deixa o ID legível em base64 e reprova `test_nao_expoe_id_sequencial`. Use um token aleatório guardado no banco.
6. **FIFO pela última edição (UC6.4-RN-28).** Ao reenviar o formulário, o horário da resposta é atualizado.
7. **Não existe rota para abrir a coleta nem para enviar os Magic Links.** Os testes geram o token direto, por `gerar_token(membro, escala)`.
8. **"Membro comum" não é um perfil.** A S1-BE-02 fala em promover "entre Coordenador e Membro comum", mas os perfis são só ADMIN, PADRE e COORDENADOR.
9. **Códigos de erro.** Quando a issue não fixa o código, o teste aceita os códigos previstos na Definição de Pronto (por exemplo, `400` ou `409`).

## Como a suíte foi validada

- **Sem backend:** todos os testes falham com `NaoImplementado`, sem erro do próprio teste.
- **Contra uma implementação de referência** feita só para isso (não faz parte do projeto): 239 passaram, 9 foram pulados de propósito e 1 falhou porque exige PostgreSQL.
- **Erros plantados de propósito:** 11, e todos foram pegos.
  - prévia sem rodízio;
  - coordenador vendo outra pastoral;
  - coordenador homologando membro;
  - link valendo 6 dias;
  - duplicata virando erro 500;
  - aviso de menor indo para o menor;
  - dashboard contando escala não publicada;
  - missas duplicadas;
  - formulário aberto depois de publicar;
  - menor sem responsável aceito;
  - token expondo o ID.
