# Backend

Django 5.2, Django REST Framework, SimpleJWT e PostgreSQL 16, com Python 3.12
no CI. Os comandos abaixo partem de `backend/`, com o ambiente virtual ativo
e um banco de desenvolvimento/testes configurado. Dependências:
`pip install -r requirements-dev.txt`. Nunca use banco de produção nos testes.

## Validação

```bash
ruff check .
python manage.py makemigrations --check --dry-run
python manage.py test tests --tag=s1-be-03
```

Substitua a etiqueta pela issue afetada. Execute também os testes das funcionalidades
entregues que possam sofrer regressão; a lista atual está em
`tests/issues-entregues.txt`. O workflow `../.github/workflows/backend-ci.yml`
seleciona essas etiquetas como verificação obrigatória. A suíte completa
(`python manage.py test tests`) inclui funcionalidades futuras e é informativa no CI.
Não remova etiquetas nem enfraqueça testes para esconder uma regressão. Ao entregar
uma nova issue, inclua sua etiqueta na lista após validar os testes correspondentes.

`tests/interfaces.py` e `tests/fabricas.py` concentram adaptações de nomes e modelos.
Consulte os testes atuais antes de usar os exemplos históricos de `tests/README.md`.

## Code Review Rules

### Autorização e contratos

- Preserve a autorização no servidor por ação e objeto. Coordenadores devem ficar
  restritos à pastoral coordenada nas operações que têm esse escopo, incluindo
  listagens, filtros e a pastoral de destino de uma edição. Permissões de Pároco e
  Administrador variam por ação: não conceda acesso global apenas pelo nome do perfil.
  Caminho seguro: conferir permissões da ação e escopo do objeto/queryset, com testes
  para outra pastoral; guards do frontend não substituem essa validação.
- `Pessoa` e `Usuario` são entidades distintas. Preserve os identificadores esperados
  nas rotas e respostas; os perfis de login são `PAROCO`, `ADMINISTRADOR` e
  `COORDENADOR`, combináveis. Não introduza `MEMBRO` como perfil de login nem
  confunda o ID da Pessoa com o da conta. Alterações intencionais exigem atualização
  coordenada do contrato e dos consumidores.

### Membros e efeitos persistentes

- Preserve a validação de menores de 18 anos com responsável (nome, telefone e
  data de nascimento); adultos precisam do próprio telefone. Avisos individuais de
  menores vão para o responsável. No cadastro, `data_consentimento_lgpd` é somente
  leitura e nasce vazia: o aceite pelo membro/responsável está previsto no Magic Link.
  Não exija nem simule esse aceite no cadastro administrativo.
- Aponte novas migrations ou rotinas que apaguem dados sem estratégia explícita de
  preservação e aplicação. A limpeza histórica de dados de teste na migration 0003
  não autoriza novas limpezas. Preserve transações, a detecção de conflito de versão
  e a resposta 409 onde já aplicáveis; evite atualizações que contornem esse controle.
  Envios externos ligados a uma gravação devem acontecer após seu commit, para não
  comunicar operações revertidas. Mantenha testes sem disparos reais de mensagens.
