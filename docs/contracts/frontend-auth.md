# Contrato de autenticação, usuários e modelos de grupo

> Contrato implementado localmente em 06/11/2026. Não há perfis fixos, pastoral única de coordenação ou promoção/rebaixamento. Regras e catálogo estão em [REGRAS_NEGOCIO.md, seção 2](../REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo); entidades conceituais no [diagrama](../diagramas/administrativo.plantuml).

## Identidade e concessões

A identidade autenticada precisa identificar Usuario e Pessoa sem confundir os IDs e informar nome, e-mail, atividade da conta, condição de raiz, necessidade de aceite inicial e permissões atuais com seus alcances. Eliminar perfis fixos e pastoral única de coordenação como fontes de autorização. A raiz é reconhecida pela própria sessão, mas fica fora das consultas da gestão.

Cada configuração identifica uma permissão do catálogo, permitir/negar e, somente para alcance por pastoral, Todas ou IDs selecionados. Ausência significa negar; catálogo fornece tipo fixo e dependências. Não confiar em nomes de grupo ou claims antigas. Leituras auxiliares da gestão retornam dados mínimos e não substituem autorização operacional de membros.

Identidade: `{id,pessoa_id,nome_completo,email,raiz,conta_ativa,permissoes,precisa_aceitar_lgpd}`. Cada concessão contém `{codigo,permitido,todas_pastorais,pastorais:[id]}`. A resposta de gestão usa `nome_completo`, acrescenta `version`, `ultimo_modelo_id` (ID histórico anulável, somente leitura), `ultimo_modelo_nome` e `ultimo_modelo_aplicado_em`.

## Autenticação preservada

| Método e rota existente | Comportamento a preservar/adaptar |
| --- | --- |
| POST `/api/auth/login/` | E-mail/senha; tokens e identidade atual ou desafio MFA |
| POST `/api/auth/login/codigo/` | Desafio, código e `lembrar` opcional; emissão somente após validação; com `lembrar`, a resposta traz `dispositivo` |
| POST `/api/auth/login/codigo/reenviar/` | Desafio; novo código após 60 s (429 com `Retry-After` antes disso), até 3 reenvios (`mfa_reenvio_limite`) |
| GET `/api/auth/me/` | Identidade e acessos atuais do banco; não confiar em perfis do JWT |
| POST `/api/auth/refresh/` | Refresh rotativo; restauração consulta identidade atual |
| POST `/api/auth/logout/` | Bloqueia refresh e limpa sessão local, inclusive entre abas |
| POST `/api/auth/recuperar-senha/` | Resposta genérica para e-mail conhecido ou desconhecido |
| POST `/api/auth/definir-senha/` | `{uid,token,password}`; valida token e senha, sem Bearer |
| POST `/api/auth/aceitar-lgpd/` | Aceite inicial de contas comuns; somente raiz isenta |

MFA: seis dígitos, dez minutos, até cinco tentativas, hash no cache. O desafio informa `reenvio_em_segundos` e `lembrar_horas`. O frontend guarda o `dispositivo` por e-mail em `paroquia.mfa-dispositivo.v1.<modo>` (fora da chave de sessão, preservado no logout) e o envia no login; token inválido ou vencido apenas volta a pedir o código. Access: trinta minutos; refresh: doze horas. Preservar proteções de concorrência de sessão, interceptor limitado à API configurada, rotação e logout. Tokens/identidade mínima continuam sujeitos aos limites de armazenamento descritos em [SECURITY.md](../../SECURITY.md).

Nova conta não recebe senha escolhida pelo gestor: enviar link de definição por e-mail após a transação. A página pública de definição usa senha/confirmação e não persiste senha ou token. Testes não enviam mensagens reais.

## Operações da gestão implementadas

Leituras (GET) exigem `acessos.consultar`; gravações exigem `acessos.gerenciar`; ambas sem pastoral, ou raiz. Isso não concede as demais permissões. O detalhe da conta inclui `acessos_por_nomeacao` (somente leitura).

| Operação | Contrato funcional |
| --- | --- |
| Consultar catálogo | Ações detalhadas, tipo fixo, dependências e textos em português |
| Listar contas | Somente contas comuns; não expor a raiz nem dados pessoais desnecessários |
| Selecionar Pessoa | Pessoa existente ou nova, sem obrigar Membro; uma conta por Pessoa |
| Criar conta | E-mail válido/único, Pessoa e configuração explícita; link inicial de senha |
| Editar conta/permissões | Substituir configuração validada, conferindo versão; raiz rejeitada por ID |
| Desativar/reativar | Atividade da conta independente de Membro; revogação imediata de acesso |
| Excluir conta | Preservar Pessoa e histórico; remover concessões da conta |
| Criar/editar/excluir modelo | Não alterar acessos de usuários já configurados; sem modelos iniciais |
| Prévia de aplicação | Mostrar mudanças reais de permitir/negar e alcance, sem persistir |
| Confirmar aplicação | Substituir integralmente e atomicamente permissões/alcances pela versão confirmada |

Prévia não autoriza aplicar uma configuração diferente em silêncio: conferir versões de usuário/modelo e reavaliar autorização no momento da confirmação. Mostrar Último modelo aplicado como histórico, inclusive após edição individual; exclusão do modelo não revoga a cópia.

Autoedição é permitida. Perda da própria gestão exige confirmação explícita na interface, também por aplicação ou Negar tudo; depois de salvar, retirar a gestão da interface e negar requisições subsequentes. Autoexclusão e autodesativação são proibidas na API. Não criar endpoints para manutenção web da raiz nem permitir esse efeito por Pessoa, Django Admin ou lote.

## Editor e alcance

Tabela com Permissão, Permitir, Negar e Pastoral/alcance. Sem pastoral: Não se aplica. Global: Todas as pastorais — ação global. Por pastoral: seletor múltiplo com etiquetas removíveis e opção Todas incluindo futuras. Não aceitar ação permitida sem alcance obrigatório, IDs inexistentes, códigos desconhecidos ou combinações inconsistentes.

Permitir tudo/Negar tudo só editam o formulário. Permitir tudo marca Todas as pastorais nas ações POR_PASTORAL e limpa suas seleções nominais; não concede ações futuras. As demais ações mantêm seu alcance fixo. Negar tudo preserva alcances. Dependências de consulta são selecionadas e explicadas no mesmo alcance; a API valida. Cancelar não grava.

## Transição e compatibilidade

- A rota antiga `PATCH /api/pessoas/{pessoa_id}/alterar-perfil/` e o pop-up Perfis de acesso foram removidos; não reintroduzir promoção/rebaixamento ou associação permanente a grupo.
- GET `/api/pessoas/` foi removido (migration 0023 / revisão de segurança). Pessoas sem conta aparecem só no catálogo da gestão.
- As rotas de pastorais continuam sendo catálogo de domínio; acesso passa a depender das permissões específicas, sem inferência de grupo ou conta administrativa.
- API, consumidor HTTP, mock, testes e documentação foram atualizados juntos. Falha HTTP não ativa mock nem simula sucesso.
- Não há exigência de preservar acessos antigos nos dados de teste; não executar limpeza como efeito de consultar a gestão ou iniciar sessão.

## Erros e validação

Preservar formato de erro do projeto: 400 validação, 401 sessão inválida, 403 ação/alcance negado, 404 recurso inexistente e 409 conflito de versão. A proteção de consulta da raiz deve evitar sua exposição e retorna 404 na gestão por ID.

Validar criação sem Membro, duplicidade de Pessoa/e-mail, raiz por ID e Pessoa, autoexclusão, autodesativação, autoedição, perda imediata de gestão, exclusão preservando Pessoa, aplicação concorrente, alcances por ação e permissão futura negada. Cobrir JWT real no backend, unitários frontend, mock, HTTP e E2E real relevantes. Execuções futuras não são comprovadas por este documento.

## Rotas e corpos da gestão

| Método/rota | Entrada e resposta |
| --- | --- |
| GET `/api/acessos/catalogo/` | `{permissoes:[{codigo,nome,alcance,dependencias}],pastorais:[{id,nome}],pessoas:[{id,nome_completo}]}`; pessoas sem conta, não anonimizadas e sem raiz |
| GET `/api/usuarios/` e GET `/api/usuarios/{id}/` | Lista sem paginação e objeto de conta, respectivamente |
| POST `/api/usuarios/` | `{email,pessoa_id,permissoes}` ou `{email,pessoa:{nome_completo,data_nascimento,telefone},permissoes}`; pessoa existente e nova são exclusivos; retorna conta |
| PATCH `/api/usuarios/{id}/` | `{version,email?,permissoes?,confirmar_perda_gestao?}`; não transfere nem edita Pessoa |
| DELETE `/api/usuarios/{id}/` | Corpo `{version}`; 204 |
| POST `/api/usuarios/{id}/atividade/` | `{version,conta_ativa}`; retorna conta |
| POST `/api/usuarios/{id}/aplicar-grupo/` | `{grupo_id}` gera prévia com antes/depois e token `previa`; repetir com `{grupo_id,previa,confirmar_perda_gestao?}` confirma e retorna conta |
| GET/POST `/api/grupos/` | Lista; criação `{nome,permissoes}` |
| PATCH/DELETE `/api/grupos/{id}/` | Edição `{version,nome?,permissoes?}` ou exclusão `{version}` |

Prévia assinada expira em dez minutos e confere versões da conta e modelo; alteração posterior exige nova prévia (409). Concessões são substituídas integralmente quando enviadas. Códigos duplicados/desconhecidos, tipos incorretos, alcance vazio permitido e dependências insuficientes retornam 400. Raiz retorna 404 nas operações da gestão. Versão ausente: 400; versão desatualizada: 409.

## Operação local e migração

Executar `python manage.py migrate`, depois `python manage.py criar_administrador`. A migration 0018 preserva pessoas/contas, remove perfis antigos, desmarca superusuários anteriores e cria o catálogo sem conceder acessos comuns ou criar modelos. Recuperação exclusiva pelo terminal: `python manage.py criar_administrador --redefinir`. Somente a raiz recebe `is_staff` para o Django Admin; esse painel também não permite manutenção web da raiz.

O e-mail inicial é enviado depois do commit, com senha inutilizável até definição pelo titular. Falha de envio não reverte a conta; não há outbox ou garantia de entrega. O fluxo de recuperação permite solicitar novo link para conta comum ativa.

A coluna Usuários dos modelos conta as contas comuns carregadas com ultimo_modelo_id igual ao ID do grupo, incluindo desativadas. Não representa membros permanentes do grupo. Excluir modelo anula o ID e preserva o nome histórico.

## Gestão simplificada de usuários em Membros

Contrato revisado em 06/11/2026, migration 0022. Códigos técnicos `coordenacoes.*` permanecem por compatibilidade, sem papéis fixos. A autorização exige `coordenacoes.gerenciar` (sem pastoral desde a migration 0023) ou `acessos.gerenciar`; a delegação usa a lista geral liberada pelo administrador. Na gestão simplificada, `GET /api/coordenacoes/` e a prévia só aceitam pessoas que já têm conta, pessoas sem vínculo de membro ou membros das pastorais em que o operador tem `membros.consultar` (fora disso, 404); conceder ou retirar acesso da própria conta retorna 403. A gestão completa de conta continua exigindo `acessos.gerenciar`.

| Rota | Entrada e resposta |
| --- | --- |
| GET /api/coordenacoes/ | Retorna `pode_configurar`, `pastorais:[{id,nome}]` como catálogo de rótulos para a prévia (sem campo seletor), `configuracoes:[{pastoral_id:null,version,modelos:[{id,nome}]}]`, `pessoas:[{id,nome,pastoral_id,tem_conta,conta_ativa}]`, `nomeacoes:[{id,version,usuario_id,pessoa_id,membro_id,nome,pastoral_id,modelo_nome}]`. A configuração tem um único item geral. Pastoral de Pessoa identifica vínculo de Membro quando houver; nas novas concessões é null e nas legadas é preservada. Campos membros/membro_id são legados e não representam filtros. |
| PUT /api/coordenacoes/configuracao/ | Apenas gestor completo/raiz. `{version,grupos:[id]}` confere versão da configuração geral. 200 com version e detail. Versão inicial 0, sem modelos liberados automaticamente. |
| PUT /api/coordenacoes/configuracoes/{pastoral_id}/ | Rota antiga rejeitada com 400 e orientação para recarregar. Não altera nenhuma configuração. |
| POST /api/coordenacoes/previa/ | Exatamente uma origem: `pessoa_id`, `pessoa:{nome_completo,data_nascimento,telefone?}` ou `membro_id` legado. Demais campos: `grupo_id,email?,nomeacao_id?`. E-mail exigido só para conta nova. `nomeacao_id` identifica a origem existente que será substituída e deve pertencer à Pessoa escolhida. Sem ID, usa/cria a origem geral da conta. Campo pastoral_id não é aceito (400: recarregar). Retorna `{previa,nome,modelo_nome,cria_conta,permissoes}` com cópia exata dos alcances do modelo. |
| POST /api/coordenacoes/nomear/ | Mesma entrada e token `previa`. Revalida política/modelo/versões, cria Pessoa e conta se necessário e substitui somente a origem selecionada. 200 com detail. Nenhum dado parcial nem convite em caso de falha. |
| POST /api/coordenacoes/{id}/retirar/ | `{version}`, confirma e remove só a origem identificada. Preserva conta e demais concessões. |

401 para sessão inválida; 403 para falta de capacidade, modelo não autorizado ou conta protegida/desativada; 404 para Pessoa, política, modelo ou concessão indisponível; 400 para dados inválidos, origem ambígua, entrada antiga, modelo administrativo bloqueado ou prévia inválida/expirada; 409 para prévia/versão desatualizada. Modelos vazios são válidos e não concedem ações operacionais. Nome e nascimento são obrigatórios para nova Pessoa; data futura é inválida.

Cópias existentes não herdam edições ou exclusão de modelos. A identidade autenticada retorna permissões efetivas; a gestão completa retorna permissões diretas e `coordenacoes` para distinguir origens. Migration 0022 preserva concessões e configurações antigas, mas a nova lista geral começa vazia para liberação explícita de alcances potencialmente mais amplos. Tokens da versão anterior não são reutilizados.

POST /api/usuarios/ aceita grupo_id opcional na criação, exclusivo de permissoes. A API bloqueia o modelo, copia os acessos e registra ultimo_modelo_id/nome/data na mesma transação da Pessoa e conta. Modelo inexistente retorna 404; combinar modelo e permissões retorna 400. PATCH não aceita grupo_id: contas existentes usam a aplicação com prévia. Criação sem modelo continua compatível com consumidores anteriores.


GET /api/usuarios/{id}/ e PATCH bem-sucedido acrescentam data_nascimento, telefone e pessoa_version para o formulário pessoal; a listagem permanece sem esses dados. PATCH aceita dados_pessoais:{nome_completo,data_nascimento,telefone?}, acompanhado de pessoa_version e version da conta. A edição não transfere pessoa_id. Versão pessoal desatualizada retorna 409; ausente retorna 400. Dados de Membro usam as validações existentes de telefone e responsável. Gravar exige acessos.gerenciar ou raiz; se a Pessoa for Membro, alterar dados_pessoais exige também membros.editar na pastoral dele (403 sem isso). A conta raiz permanece indisponível por ID. Trocar o e-mail avisa o endereço antigo e encerra as sessões da conta. Modelo é opcional no cadastro administrativo; sem grupo_id a conta nasce sem concessões.


Revisão de 07/11/2026, autorizada pelo mantenedor: editar dados pessoais de um responsável legal pela conta exige `acessos.gerenciar` e `membros.editar` em todas as pastorais dos membros vinculados, inclusive se a Pessoa também for Membro (nesse caso, exige também edição na própria pastoral). Sem alcance completo, a API retorna 403 e não grava nenhuma parte da edição. Responsável sem membros vinculados segue a regra de Pessoa sem Membro. Trocar somente o e-mail da conta não altera dados pessoais do responsável.

PATCH `/api/usuarios/{id}/`: e-mail já utilizado retorna HTTP 400 (`code=invalid`, `campos.email`), inclusive se a colisão ocorrer após a consulta preventiva. A edição inteira é revertida, incluindo dados pessoais e permissões; nenhum aviso de troca é enviado.
