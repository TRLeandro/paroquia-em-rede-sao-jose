# Testes do backend

> **Nova gestão de acesso: especificação aprovada, implementação pendente.** Exemplos de perfis e contas deste guia ainda pertencem ao código anterior. Para o alvo sem perfis fixos, consulte [regras](../../docs/REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo) e [contrato](../../docs/contracts/frontend-auth.md). Não tratar resultados históricos como validação da mudança.

São 364 testes (unitários e de API), todos passando em PostgreSQL 16 (situação em 04/11/2026).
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
| `base.py` | `BaseAPITest` (pastorais e um usuário por perfil), `WhatsAppFalso` e as etiquetas `issue()`, `conflito()` e `lacuna()`. |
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
| Segurança, desempenho, migração e seed | `test_seguranca.py`, `test_desempenho.py`, `test_migracao_ciclo_mensal.py`, `test_seed_dev.py`, `test_ciclo_mensal.py` |

## Testes pulados de propósito

`@conflito(...)` e `@lacuna(...)` marcam regras sem decisão; hoje resta um teste marcado.
Quando a equipe decidir, basta remover a marca e ajustar o teste. Não remova etiquetas nem
enfraqueça testes para esconder uma regressão.

Gestão delegada de coordenação: `python manage.py test tests.api.test_coordenacoes`, etiqueta `coordenacoes`. Cobre fronteiras de pastoral/modelo, raiz, criação e convite, cópias sem herança, retirada preservando concessões diretas e revogação com token anterior.
