# Testes do backend

> **Gestão de acessos implementada localmente.** Exemplos históricos de perfis não concedem acesso no modelo atual. Consulte [regras](../../docs/REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo) e [contrato](../../docs/contracts/frontend-auth.md). Não tratar resultados históricos como validação da mudança.

Registro histórico de 04/11/2026: 364 testes aprovados em PostgreSQL 16. A suíte atual contém entregas posteriores; essa contagem não representa o código atual nem uma execução desta revisão documental.
A suíte nasceu das issues das sprints (TDD) e foi reescrita para o contrato atual do MVP;
os contratos vigentes estão em [`docs/contracts/`](../../docs/contracts/).

## Como rodar

A partir de `backend/`, com o ambiente virtual ativo e o PostgreSQL de desenvolvimento no ar:

```powershell
python manage.py test tests                                # tudo
python manage.py test tests --tag=s3-be-03                 # uma etiqueta
python manage.py test tests --tag=calendario-liturgico     # calendário litúrgico importado
python manage.py test tests --tag=unit                     # só os unitários
python -m pytest -q                                        # mesma suíte pelo pytest
python -m pytest -q -m s1-be-01                            # uma etiqueta pelo pytest
```

O CI roda como bloqueantes as etiquetas listadas em [`issues-entregues.txt`](issues-entregues.txt).
Ao entregar uma funcionalidade nova, acrescente a etiqueta dela nesse arquivo e em `pytest.ini`.

## Estrutura

| Arquivo | Para quê |
|---|---|
| `interfaces.py` | Onde a suíte procura cada peça do código (nomes e caminhos). |
| `fabricas.py` | Cria dados de teste; único lugar que conhece os nomes dos campos dos modelos. |
| `base.py` | `BaseAPITest` (pastorais e contas com concessões fictícias; nomes de perfis legados são apenas atalhos das fábricas), `WhatsAppFalso` e as etiquetas `issue()`, `conflito()` e `lacuna()`. |
| `unit/` | Permissões e idade, grade, Magic Link, algoritmo de alocação, WhatsApp e comando `criar_pastorais`. |
| `api/` | Contrato HTTP por área (rota, permissão, payload, status e resposta). |

## Arquivos de API

| Área | Arquivo(s) |
|---|---|
| Setup, autenticação e perfis | `test_s1_be_01_setup.py`, `test_s1_be_02_auth_perfis.py` |
| Membros, listagem e aviso | `test_s1_be_03_membros.py`, `test_s1_be_04_listagem_aviso.py`, `test_pastorais.py` |
| Calendário do mês, missas e geração | `test_s2_be_01_calendario.py`, `test_s2_be_02_grade_missas.py`, `test_s2_be_03_missas_manuais.py`, `test_exclusao_mes.py` |
| Calendário litúrgico importado | `test_calendario_liturgico.py` |
| Disponibilidade, escala e publicação | `test_s3_be_01_magic_link.py`, `test_s3_be_02_escalar_forca.py`, `test_s3_be_03_escala.py` |
| WhatsApp, ciência, painel e PDF | `test_s4_be_01_notificacoes.py`, `test_s4_be_02_dashboard_pdf.py`, `test_conexao_whatsapp.py` |
| Rotinas e ciclo completo | `test_s4_be_03_rotinas_ciclo.py` |
| LGPD e anonimização | `test_s4_be_04_lgpd.py`, `test_s4_be_04_anonimizacao.py` |
| Funções e mensagens | `test_funcoes.py` |
| Acessos e delegação | `test_acessos.py`, `test_coordenacoes.py` |
| Cookies, MFA e segurança da conta | `test_sessoes_cookies.py`, `test_seguranca_conta.py`, `test_concorrencia_autenticacao.py`, `test_aviso_login.py` |
| Pessoa existente e Membro | `test_membro_pessoa_existente.py` |
| Segurança, desempenho, migração e seed | `test_seguranca.py`, `test_desempenho.py`, `test_migracao_ciclo_mensal.py`, `test_seed_dev.py`, `test_ciclo_mensal.py` |

## Testes pulados de propósito

`@conflito(...)` e `@lacuna(...)` identificam regras sem decisão. Consulte as marcações atuais no código e o relatório da execução; não inferir cobertura pela contagem histórica.
Quando a equipe decidir, basta remover a marca e ajustar o teste. Não remova etiquetas nem
enfraqueça testes para esconder uma regressão.

Gestão delegada de coordenação: `python manage.py test tests.api.test_coordenacoes`, etiqueta `coordenacoes`. Cobre fronteiras de pastoral/modelo, raiz, criação e convite, cópias sem herança, retirada preservando concessões diretas e revogação com token anterior.
