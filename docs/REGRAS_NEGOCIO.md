# Regras de negócio

Comportamento implementado: entidades, fluxos, validações e regras de domínio. A visão
geral e o progresso estão em [CONTEXTO_PROJETO.md](CONTEXTO_PROJETO.md), e os atributos
de cada entidade, no [diagrama de classes](diagramas/administrativo.plantuml).

**Última revisão:** 29/12/2026. Conferência documental do código local (branch `feat/whatsapp-envio-manual`), incluindo alterações ainda não commitadas; não comprova implantação.

Este é o índice consolidado das regras implementadas no repositório. A autorização usa permissões por ação e alcance. Os contratos detalham HTTP e os casos de uso detalham as ações
na interface; os documentos históricos não substituem essas referências.
Limites atuais estão na [seção 12](#12-limites-atuais). Uma inconsistência nova exige
análise e decisão do mantenedor; não autoriza alterar o código automaticamente.

Mudar uma regra exige aprovação do mantenedor e atualização coordenada de API,
consumidor, contrato, testes e deste documento.

## 1. Entidades

| Entidade | O que representa | Regras centrais |
| --- | --- | --- |
| `Pessoa` | Dados pessoais de qualquer pessoa | Base de `Membro` e `Responsavel`; guarda aceite LGPD e situação `ativo` |
| `Membro` | Voluntário de uma pastoral | Pertence a uma pastoral; tem `status_aprovacao` próprio |
| `Responsavel` | Responsável legal de membro menor | Recebe as mensagens individuais do menor |
| `Usuario` | Conta opcional de Pessoa | Atividade própria, permissões e alcances; raiz protegida |
| `Permissao` | Capacidade definida pelo sistema | Código estável, tipo de alcance e dependências |
| `ConfiguracaoCoordenacao` | Lista geral de modelos autorizados pelo administrador | Configuração versionada; pastoral anulável preservada para registros legados |
| `NomeacaoCoordenacao` | Cópia de acessos com origem independente | Uma origem geral por conta; origens legadas por pastoral são preservadas; retirada não afeta outras concessões |
| `GrupoModelo` | Modelo de configuração | Copia permissões e alcances, sem herança |
| `PermissaoUsuario` / `PermissaoGrupo` | Configuração de uma ação | Permitir/negar e alcance individual por ação |
| `Pastoral` | Grupo de servidores | Nome único; catálogo cadastrável |
| `FuncaoPastoral` | Função exercida na missa, como Turíbulo | Nome único por pastoral; `tipos_missa` define em que missas vale; membros a têm como habilidade |
| `EscalaMes` | Ciclo de um mês | Único por ano e mês; compartilhado pelas pastorais |
| `HorarioSemanal` | Grade fixa da paróquia | Origem da geração de missas; domingo é 0 |
| `Missa` | Celebração de um mês | Sempre dentro do mês do seu `EscalaMes` |
| `CelebracaoLiturgica` | Celebração importada do calendário anual | Única por data e nome; pode ser vinculada a missas |
| `VagasPastoral` | Vagas de uma pastoral | Liga-se a uma missa ou a um horário, nunca aos dois |
| `ConfiguracaoTipoMissa` | Vagas sugeridas por pastoral e tipo | Preenche as vagas quando elas são omitidas |
| `Disponibilidade` | Resposta do membro para uma missa | Na última hora, registra a ciência |
| `Escalacao` | Membro escalado em uma missa | Única por membro e missa |
| `ModeloMensagem` | Texto de WhatsApp alterado | Sem registro, vale o texto padrão |
| `ConfiguracaoInstituicao` | Identidade White-Label e modelo de PDF (singleton) | Fallback banco → `.env` (`PAROQUIA_*`) → padrão Santuário de Fátima; logo re-encodado |
| `Comunidade` | Comunidade ou capela onde as missas ocorrem | `nome` e `sigla` únicos sem caixa; opcional e protegido contra exclusão em uso |
| `SessaoUsuario` | Sessão revogável de uma conta | Prazo absoluto, inatividade, confirmação recente e refresh rotativo |
| `NavegadorConfiavel` | Reconhecimento opcional do navegador | Segredo em cookie HttpOnly; somente o hash persiste no banco |
| `LimiteAutenticacao` | Contagem compartilhada de falhas | Chaves HMAC por conta/IP e espera progressiva |

Enumerações: `TipoMissa` (`DOMINICAL`, `COMUM`, `SOLENE`, `OUTRA` "Outras missas"), `CorLiturgica` (`VERDE`,
`BRANCO`, `VERMELHO`, `ROXO`, `ROSA`), `StatusAprovacao` (`PENDENTE`, `APROVADO`,
`RECUSADO`) e `ModeloPdf` (`padrao`, `grade_pastorais`). Os status do ciclo estão na [seção 5](#5-ciclo-mensal).

## 2. Usuários, permissões e modelos de grupo

**Decisão aprovada em 05/11/2026; implementação local concluída nesta branch.** Esta seção substitui a autorização por perfis fixos. API, interface e mocks usam o novo modelo.

### 2.1 Identidade e ciclo de vida

Pessoa possui zero ou uma conta Usuario; os IDs não são intercambiáveis. Criar conta permite selecionar Pessoa existente ou cadastrar uma nova, sem exigir Membro ou participação em pastoral. A filiação de Membro continua sendo uma pastoral: múltiplos alcances administrativos não alteram essa filiação.

Conta comum possui atividade própria. Desativar impede login e uso de sessões anteriores, mas permite reativação; excluir remove conta e concessões, preservando Pessoa, Membro e histórico. Desativar Membro não desativa a conta. Anonimizar Pessoa remove sua conta, respeitando a proteção da raiz. Falta de permissões não apaga a conta.

### 2.2 Raiz e gestão

Existe exatamente uma conta raiz, criada e mantida pelo terminal do backend. Todas as permissões atuais e futuras são sempre permitidas para ela, em todas as pastorais. Não depende de concessões nem de modelos. Sua identidade continua disponível à própria sessão.

A raiz fica fora das listagens de gestão e não pode ser consultada ou alterada por ID na gestão, desativada ou excluída por API, frontend ou Django Admin. Proteger também alterações indiretas na Pessoa vinculada e operações em lote. Só o terminal permite sua manutenção; contas comuns não podem criar outra raiz.

`acessos.consultar` permite ver contas, modelos e suas permissões, sem gravar nada. `acessos.gerenciar` (que depende da consulta) permite administrar qualquer conta comum e qualquer modelo, inclusive conceder qualquer permissão a si ou a outros. Não libera automaticamente outras funcionalidades. A gestão oferece somente dados mínimos de Pessoas e pastorais necessários à configuração; isso não concede leitura operacional de membros. Alterar pela conta os dados pessoais de quem é Membro exige também `membros.editar` na pastoral do membro. Trocar o e-mail de uma conta avisa o endereço antigo e encerra as sessões abertas.

O gestor pode retirar de si `acessos.gerenciar`, após confirmação explícita da perda de acesso, inclusive por Negar tudo ou aplicação de modelo. Depois de salvar, só outro gestor ou a raiz restaura seu acesso. Ninguém desativa ou exclui a própria conta pela interface; a API impõe a mesma regra. Não exigir outro gestor comum como condição para salvar: a raiz é a recuperação administrativa.

Na criação administrativa por Novo usuário, selecionar modelo de grupo e confirmar copia suas permissões como concessões diretas, registrando o último modelo aplicado. Pessoa, conta e cópia são atômicas. A API preserva a criação sem modelo para compatibilidade; a interface permite Sem modelo de grupo e não exibe o editor detalhado na criação.


Na gestão administrativa, Novo usuário e edição individual não exigem modelo de grupo. Sem modelo a conta nasce sem acessos e pode receber configuração individual depois. Em Membros, o modelo autorizado continua obrigatório. Editar dados do usuário permite alterar nome, nascimento, telefone e e-mail da mesma Pessoa, preservando vínculo, concessões e atividade. Telefone é opcional para não membros; para membros valem as regras existentes de cadastro, sem contornar responsável legal. A edição confere separadamente as versões de conta e Pessoa e grava atomicamente.

Na edição administrativa de conta, e-mail duplicado retorna 400 por campo, inclusive em colisão concorrente na gravação; dados pessoais e permissões da mesma requisição são revertidos.


Revisão de 07/11/2026, autorizada pelo mantenedor: editar dados pessoais de um responsável legal pela conta exige `acessos.gerenciar` e `membros.editar` em todas as pastorais dos membros vinculados, inclusive se a Pessoa também for Membro (nesse caso, exige também edição na própria pastoral). Sem alcance completo, a API retorna 403 e não grava nenhuma parte da edição. Responsável sem membros vinculados segue a regra de Pessoa sem Membro. Trocar somente o e-mail da conta não altera dados pessoais do responsável.


A janela simplificada lista conjuntamente as concessões das pastorais autorizadas ao operador, sem filtro de pastoral. Com acesso e Permitir acesso são abas; a aba Configurar grupos exige acessos.gerenciar. A concessão e a configuração não escolhem pastoral; seguem a lista geral de modelos e cópia exata descritas na seção 2.8.

### 2.3 Permitir, negar e alcance por ação

Cada permissão tem Permitir ou Negar, exclusivos; ausência de concessão significa negar. Não há herança de grupos nem precedência de bloqueios herdados. A API verifica a conta atual, a ação, o objeto, o alcance e as regras do domínio. Tokens antigos não mantêm acessos retirados.

| Tipo de alcance | Efeito | Editor |
| --- | --- | --- |
| `SEM_PASTORAL` | Objeto do sistema sem vínculo com pastoral | Não se aplica, fixo |
| `GLOBAL` | Operação indivisível que afeta todas as pastorais, como publicar mês | Todas as pastorais: ação global, fixo |
| `POR_PASTORAL` | Operação limitada às pastorais concedidas para aquela ação | Seleção múltipla ou Todas as pastorais |

O tipo pertence ao catálogo e não é escolhido pelo gestor. O seletor lista pastorais e mostra selecionadas como etiquetas com × removível. Todas as pastorais inclui futuras; selecionar nominalmente todas as atuais não inclui futuras. Permitir uma ação por pastoral sem seleção impede salvar. Não há Todas exceto algumas.

O alcance é individual por permissão: consultar membros em Coroinhas e Acólitos não permite editar Acólitos se a edição só foi concedida em Coroinhas. Validar listas, filtros, IDs, agregações e origem/destino de mudanças. Ações globais não são limitadas ficticiamente por uma seleção de pastoral.

### 2.4 Modelos de grupo

Grupos são modelos reutilizáveis de permissões e alcances, não associações permanentes. Não existem grupos iniciais predefinidos. A raiz configura os primeiros modelos. Párocos, Coordenadores ou Administradores podem ser nomes livres de modelos, sem significado especial no servidor.

Aplicar grupo mostra prévia das concessões e alcances concedidos, retirados ou alterados; confirmar substitui integralmente a configuração do usuário, atomicamente. Cancelar não grava. Ajustes posteriores no usuário são independentes. Alterar ou excluir modelo não altera acessos já copiados. Reaplicar exige nova prévia e confirmação.

Confirmação na gestão de acessos (10/11/2026): gravar em usuários, grupos, acessos e coordenações pede só a senha, sem o código de dois fatores (`POST /api/auth/confirmar/` com `escopo: "acessos"`, que grava `senha_confirmada_em`). Essa confirmação não libera as operações sensíveis da conta (encerrar sessões, remover navegadores), que continuam exigindo o código. Erro 403 com `code: confirmacao_senha_necessaria`.

Mostrar Último modelo aplicado como informação histórica, preservada coerentemente se o modelo for renomeado ou excluído. Não mostrar Membro do grupo nem criar automaticamente grupo personalizado. A contagem de usuários exibida na lista de grupos é apenas informativa (quantas contas tiveram aquele modelo como último aplicado) e não representa vínculo, participação ou sincronização. Não somar vários grupos ao calcular acesso. As nomeações delegadas da seção 2.8 são fontes independentes de concessão copiadas, sem associação permanente com modelos.

A lista de modelos mostra a quantidade de contas comuns (ativas ou desativadas) cujo último modelo aplicado é aquele grupo. Usar referência histórica por ID, sem associação de autorização nem herança. Reaplicar não duplica a conta; aplicar outro modelo transfere a contagem. Renomear mantém a referência e excluir remove a referência por ID, preservando o nome histórico. A migração dos registros anteriores vincula somente nome correspondente e aplicação não anterior à criação do grupo; registros sem correspondência segura permanecem sem ID e não entram nessa contagem.

### 2.5 Editor, dependências e evolução

Permitir tudo e Negar tudo alteram o formulário, sem gravar antes de Salvar. Conforme decisão do mantenedor em 06/11/2026, Permitir tudo cobre as ações existentes e marca Todas as pastorais em cada ação POR_PASTORAL, limpando a seleção nominal. As ações globais e sem pastoral mantêm seus alcances fixos. Negar tudo preserva os alcances. Novas permissões começam negadas em contas comuns e modelos; somente a raiz recebe acesso automático futuro.

Ações de edição precisam da consulta necessária no mesmo alcance. A interface seleciona e explica dependências; a API valida a consistência. Não ampliar a edição porque a consulta tem alcance maior. A implementação deve tratar retirada de dependência sem deixar concessões contraditórias; ver decisões de transição na seção 12.

A tela Usuários e grupos fica entre Missas e Configurações; Configurações permanece a última entrada. Menus, botões e dados dependem de capacidades, não do nome do modelo. A API é a autoridade final.

### 2.6 Autenticação e consentimento

Preservar login por e-mail, MFA, refresh, logout e recuperação. Nova conta recebe por e-mail link para definir senha; gestor não escolhe nem visualiza senha. Contas comuns passam pelo aceite inicial do termo; somente a raiz é isenta. Aceite existente válido é preservado, sem introduzir versionamento/reaceite.

Identidade restaurada e refresh consultam a conta atual antes de autorizar. Desativação, exclusão e revogação de permissão têm efeito com sessão já aberta. Atualizar a interface após salvar o próprio acesso e preservar proteções contra respostas concorrentes ressuscitarem sessão encerrada.

Membros e responsáveis sem conta continuam usando links assinados de disponibilidade, ciência e LGPD. Possuir conta não altera condições de aptidão do Membro.

Parâmetros atuais: MFA de seis dígitos, dez minutos, até cinco tentativas; reenvio após 60 segundos, até três por desafio. Navegador reconhecido dispensa somente o código por MFA_DISPOSITIVO_HORAS (padrão 720 horas/30 dias; zero desativa), com senha obrigatória. A sessão é revogável no servidor, access de 30 minutos e refresh rotativo com limite absoluto de 12 horas. Logout invalida imediatamente access e refresh daquela sessão, preservando o reconhecimento do navegador. Sair e remover acesso revoga esse reconhecimento e então encerra a sessão. Trocar senha/e-mail, desativar ou excluir a conta revoga todas as sessões e reconhecimentos; reativação não os restaura. Cookies protegidos, CSRF, janela de concorrência de cinco segundos no refresh e migração dos clientes seguem o [contrato](contracts/frontend-auth.md#autenticação-por-cookies-e-sessão-revogável). Limites padrão: login 10/min, senha 5/min e links públicos 60/min.

Preferências aprovadas em 08/11/2026: Não pedir código neste navegador por 30 dias começa desmarcada e controla somente a dispensa do código, sem estender sessão ou renovar automaticamente esse prazo. Lembrar meu e-mail é opção independente, inicialmente desmarcada; guarda só o e-mail válido no localStorage do respectivo modo, preenche próximos logins e remove o dado ao desmarcar. Nunca guardar senha ou credenciais nessa preferência. Só o e-mail lembrado não autoriza acesso. Logout preserva ambas as preferências; Sair e remover acesso revoga a dispensa de código e encerra a sessão sem apagar o e-mail. Google permanece fora do escopo.

Reforço aprovado em 08/11/2026: sessão expira após 30 minutos sem interação explícita, com aviso dois minutos antes; consultas automáticas não renovam atividade. Confirmação recente de identidade (cinco minutos, senha e código quando MFA ligado) é exigida para gestão de contas, modelos, coordenações e revogação de acessos próprios. Cada titular pode listar e encerrar individualmente as próprias sessões pela tela Segurança da conta. O servidor também mantém operações em lote de encerramento das demais sessões e remoção dos navegadores confiáveis, sem expô-las nessa tela. Falhas de senha têm espera progressiva por conta/IP, sem bloqueio permanente; MFA usa consumo/reenvio exclusivo e erro não renova validade. Reutilização de refresh fora da janela de concorrência revoga aquela sessão. Formatos, limites e exceções no [contrato](contracts/frontend-auth.md#reforço-de-autenticação-08112026).

Revisão de segurança da conta em 08/11/2026: permitir encerrar uma sessão específica do próprio titular, preservando as demais e exigindo confirmação recente para outro acesso. IDs de outras contas retornam 404 sem revelar existência. A sessão atual oferece Sair. A interface passa a mostrar apenas sessões; remover o bloco de navegadores confiáveis não revoga reconhecimentos existentes. Contrato: [encerramento individual](contracts/frontend-auth.md#encerramento-individual-de-sessão).

#### Aviso de login por e-mail

Decisão do mantenedor em 08/11/2026: cada autenticação concluída, inclusive em navegador confiável, agenda após commit um e-mail à conta com IP, navegador resumido e horário de Brasília. Não consultar cidade; não incluir credenciais. Desafio pendente ou inválido, reenvio, refresh e restauração de sessão não geram aviso. Falha de fila/SMTP não impede login; não há garantia de entrega. Conteúdo, fronteira de confiança do IP e limites operacionais ficam no [contrato de autenticação](contracts/frontend-auth.md#aviso-de-login-por-e-mail) e em [segurança](../SECURITY.md).

<a id="27-catálogo-de-planejamento"></a>

### 2.7 Catálogo de permissões

Códigos abaixo compõem o catálogo implementado em `administrativo/catalogo_acessos.py`; o mapeamento das ações está em `administrativo/permissions.py`. Leituras auxiliares devem fornecer somente dados necessários à ação, sem autorizar a navegação completa em outra área. Dependências entre alcance global e consultas por pastoral exigem alcance suficiente para a operação global.

| Código | Permissão | Alcance | Dependências / limites |
| --- | --- | --- | --- |
| `coordenacoes.gerenciar` | Gerenciar usuários em Membros | `SEM_PASTORAL` | Só modelos autorizados e prévia; lista quem já tem conta, pessoas sem vínculo de membro e membros das pastorais em que o operador consulta membros; não concede nem retira acesso de si; não libera gestão completa |
| `acessos.consultar` | Consultar usuários e grupos | `SEM_PASTORAL` | Leitura de contas, modelos e catálogo; nenhuma gravação |
| `acessos.gerenciar` | Gerenciar usuários e grupos | `SEM_PASTORAL` | Requer acessos.consultar; contas comuns, modelos, prévia e aplicação; não concede as demais ações |
| `membros.ocultar` | Ocultar no sistema | `SEM_PASTORAL` | Requer acessos.gerenciar; somente para Pessoa que ainda não é Membro; ver seção 2.9 |
| `membros.consultar` | Consultar membros | `POR_PASTORAL` | Lista, detalhe e histórico de funções do membro |
| `membros.cadastrar` | Cadastrar membros | `POR_PASTORAL` | Consulta necessária no mesmo alcance |
| `membros.editar` | Editar membros | `POR_PASTORAL` | Consulta; conferir pastoral de origem e de destino |
| `membros.homologar` | Homologar cadastros | `POR_PASTORAL` | Consulta; aprovar ou recusar pendentes |
| `membros.desativar` | Desativar ou desligar membros | `POR_PASTORAL` | Consulta; não desativa a conta |
| `membros.reativar` | Reativar membros | `POR_PASTORAL` | Consulta; não reativa a conta automaticamente |
| `membros.enviar_aviso` | Enviar aviso individual | `POR_PASTORAL` | Consulta; menor recebe pelo responsável |
| `lgpd.reenviar` | Reenviar link do termo | `POR_PASTORAL` | Consulta de membros; exige membro apto ao recebimento do termo |
| `lgpd.revogar` | Revogar consentimento e anonimizar (irreversível) | `POR_PASTORAL` | Consulta de membros; confirmação nominal; proteção da raiz |
| `lgpd.consultar_anonimizados` | Consultar membros anonimizados | `POR_PASTORAL` | Consulta de membros; sem recuperar dados apagados |
| `pastorais.consultar` | Consultar pastorais | `POR_PASTORAL` | Catálogo operacional no alcance concedido |
| `pastorais.cadastrar` | Cadastrar pastorais | `SEM_PASTORAL` | Cria entidade que ainda não possui ID; não concede acesso a seus membros |
| `pastorais.editar` | Editar pastorais | `POR_PASTORAL` | Consulta da pastoral |
| `pastorais.excluir` | Excluir pastorais | `POR_PASTORAL` | Consulta; preservar restrições de vínculo |
| `funcoes.consultar` | Consultar funções | `POR_PASTORAL` | Catálogo e pastoral da função |
| `funcoes.cadastrar` | Cadastrar funções | `POR_PASTORAL` | Consulta de funções e seleção da pastoral |
| `funcoes.editar` | Editar funções | `POR_PASTORAL` | Consulta de funções; não transferir pastoral indevidamente |
| `funcoes.excluir` | Excluir ou arquivar funções | `POR_PASTORAL` | Consulta; preservar histórico conforme contrato existente |
| `painel.consultar` | Consultar indicadores do painel | `POR_PASTORAL` | Agregar somente dados do alcance |
| `calendario.consultar` | Consultar calendário mensal | `GLOBAL` | Estrutura compartilhada do mês, sem liberar dados pessoais da escala |
| `calendario.criar` | Criar mês | `GLOBAL` | Consulta de calendário |
| `calendario.homologar` | Homologar calendário | `GLOBAL` | Consulta; aprovação do mês inteiro |
| `missas.consultar` | Consultar missas | `GLOBAL` | Missas compartilhadas; consultar escala e pessoas exige suas permissões |
| `missas.cadastrar` | Cadastrar missa avulsa | `GLOBAL` | Consulta; calendário em elaboração |
| `missas.editar` | Editar missa | `GLOBAL` | Consulta; edição afeta a celebração compartilhada |
| `missas.excluir` | Excluir missa | `GLOBAL` | Consulta; afeta vagas e participações de todas as pastorais |
| `missas.gerar` | Gerar missas pela grade | `GLOBAL` | Consulta de calendário, missas e horários |
| `missas.excluir_mes` | Excluir missas do mês | `GLOBAL` | Consulta de calendário; reinicia o mês inteiro |
| `horarios.consultar` | Consultar horários semanais | `GLOBAL` | Grade compartilhada |
| `horarios.cadastrar` | Cadastrar horário semanal | `GLOBAL` | Consulta da grade |
| `horarios.editar` | Editar horário semanal | `GLOBAL` | Consulta da grade |
| `horarios.excluir` | Excluir horário semanal | `GLOBAL` | Consulta da grade |
| `coleta.abrir` | Abrir coleta | `GLOBAL` | Consulta de calendário; envia para todas as pastorais participantes |
| `disponibilidades.consultar` | Consultar disponibilidades | `POR_PASTORAL` | Consulta da escala no alcance necessário |
| `escalas.consultar` | Consultar escala | `POR_PASTORAL` | Escalados e disponíveis limitados ao alcance |
| `escalas.gerar_previa` | Gerar escala prévia | `POR_PASTORAL` | Consulta da escala e disponibilidades no mesmo alcance |
| `escalas.adicionar` | Adicionar membro à escala | `POR_PASTORAL` | Consulta da escala e seleção mínima de membros aptos |
| `escalas.remover` | Remover membro da escala | `POR_PASTORAL` | Consulta da escala; pastoral do membro |
| `escalas.definir_funcao` | Definir função do escalado | `POR_PASTORAL` | Consulta da escala e funções no mesmo alcance |
| `escalas.enviar_aprovacao` | Enviar escala para aprovação | `GLOBAL` | Consulta da escala; transição do mês inteiro |
| `escalas.publicar` | Publicar escala | `GLOBAL` | Consulta da escala; publicação e envios do mês inteiro |
| `escalas.excluir` | Excluir escala do mês | `GLOBAL` | Consulta da escala; preserva convocações diretas |
| `escalas.exportar_pdf` | Baixar PDF da escala | `POR_PASTORAL` | Consulta da escala no mesmo alcance |
| `convocacoes.criar` | Criar missa de última hora e convocar | `GLOBAL` | Consulta de missas; operação atômica sobre celebração compartilhada |
| `convocacoes.consultar_ciencias` | Consultar ciências | `POR_PASTORAL` | Somente convocados do alcance |
| `liturgia.consultar` | Consultar calendário litúrgico | `SEM_PASTORAL` | Celebrações do calendário anual |
| `liturgia.consultar_anos` | Consultar anos importados | `SEM_PASTORAL` | Resumo de importações |
| `liturgia.importar` | Importar calendário litúrgico | `SEM_PASTORAL` | Consultar anos e celebrações; prévia e confirmação |
| `mensagens.consultar` | Consultar modelos de mensagem | `SEM_PASTORAL` | Textos do sistema |
| `mensagens.editar` | Editar modelos de mensagem | `SEM_PASTORAL` | Consulta; validação das variáveis |
| `mensagens.restaurar` | Restaurar mensagem padrão | `SEM_PASTORAL` | Consulta; não altera permissões de envio |
| `whatsapp.consultar` | Consultar conexão do WhatsApp | `SEM_PASTORAL` | Estado operacional do gateway |
| `whatsapp.reconectar` | Reconectar WhatsApp | `SEM_PASTORAL` | Consulta; QR Code restrito a quem pode reconectar |
| `instituicao.consultar` | Consultar identidade da paróquia e escala | `SEM_PASTORAL` | Identidade institucional, modelo de PDF e textos LGPD parametrizáveis |
| `instituicao.editar` | Editar identidade da paróquia e escala | `SEM_PASTORAL` | Consulta da instituição; controle de `version`, contraste WCAG AA >= 4,5:1 e logotipo |
| `comunidades.consultar` | Consultar comunidades e capelas | `GLOBAL` | Catálogo administrativo de comunidades e capelas (inclusive inativas) |
| `comunidades.cadastrar` | Cadastrar comunidades e capelas | `GLOBAL` | Consulta de comunidades; nome e sigla únicos sem diferenciar maiúsculas |
| `comunidades.editar` | Editar comunidades e capelas | `GLOBAL` | Consulta de comunidades; controle de `version` |
| `comunidades.excluir` | Excluir comunidades e capelas | `GLOBAL` | Consulta de comunidades; bloqueada com 409 `comunidade_em_uso` quando vinculada a horários ou missas |

<a id="28-gestão-simplificada-de-coordenadores"></a>

### 2.8 Gestão simplificada de usuários em Membros

Decisão revisada em 06/11/2026: gestão de usuários por modelos autorizados em uma lista única, sem seleção de pastoral. Substitui a política anterior por pastoral.

- Membros > Usuários exige `coordenacoes.gerenciar` (sem pastoral desde a migration 0023) ou `acessos.gerenciar`. Por decisão explícita, qualquer modelo liberado pelo administrador pode ser aplicado, inclusive com alcance fora das pastorais do operador. A escolha de pessoas existentes fica limitada a quem já tem conta, a pessoas sem vínculo de membro e aos membros das pastorais em que o operador pode consultar membros; outras pessoas só por cadastro novo. O operador não concede nem retira acessos da própria conta por essa tela. Isso não concede consulta operacional de membros ou outras ações além das permissões diretas do operador.
- Acessos vindos de Membros somam-se às permissões da conta, mesmo que ali estejam como Negar. O detalhe da conta em Usuários e grupos traz esses acessos em `acessos_por_nomeacao`, somente para leitura, e o informativo da tela explica que valem além das permissões; a retirada é feita em Membros > Usuários.
- Somente `acessos.gerenciar`/raiz configura a lista geral de modelos. Não há escolha de pastoral na configuração ou concessão. Modelo bloqueado: qualquer permissão permitida de `acessos.gerenciar` ou `coordenacoes.gerenciar`, inclusive após edição posterior do modelo.
- A aplicação copia exatamente as permissões permitidas e alcances já definidos no modelo, sem recorte, ampliação ou inferência pelo nome. Todas as pastorais mantém semântica de atuais e futuras; IDs nominais continuam nominais. Ações globais conservam o alcance do catálogo. O administrador é responsável por liberar somente os modelos que deseja delegar.
- Candidatos são Pessoas ativas, não anonimizadas, com ou sem vínculo de Membro. Membros devem estar aprovados e, quando ainda não têm conta, pertencer às pastorais em que o operador pode consultar membros, conforme o critério de visibilidade acima. A raiz é excluída e protegida por ID. Conta desativada exige regularização na gestão completa. A listagem auxiliar não expõe nascimento, telefone ou e-mail existente e não autoriza leitura operacional de membros.
- Novo usuário exige nome, nascimento e e-mail disponível; telefone é opcional para a nova Pessoa sem Membro. A prévia não grava. Confirmação cria Pessoa, conta e concessão atomicamente e envia convite após commit; não escolhe senha nem cria participação como Membro. Aceite inicial permanece obrigatório.
- Uma nova concessão geral por conta, sem pastoral (`NomeacaoCoordenacao.pastoral=NULL`). Reaplicar substitui somente essa origem. As concessões legadas por pastoral permanecem com seus IDs, cópias e efeitos. Alterar uma origem legada exige identificar a concessão e conserva outras origens. Não fundir nem ampliar cópias antigas automaticamente.
- Permissões diretas e cópias simplificadas são fontes independentes. A autorização efetiva é a união das ações permitidas e alcances; Todas prevalece sobre listas nominais. Negar diretamente não bloqueia outra origem. Retirar confirma e apaga apenas a concessão selecionada; preserva conta, Pessoa, Membro, histórico e demais acessos. O efeito vale na próxima requisição, inclusive com JWT anterior.
- Prévia assinada por cinco minutos, vinculada a operador, pessoa/dados novos, conta, modelo, configuração geral, concessão alvo e suas versões. Revalidar tudo na confirmação e bloquear política, modelo, Pessoa e conta. Alteração concorrente exige nova prévia; configuração e retirada também conferem versão.
- Migration 0022 mantém dados existentes e cria configuração geral vazia. Listas antigas por pastoral ficam preservadas como histórico, sem autorizar automaticamente o novo fluxo mais amplo. O administrador libera novamente os modelos na aba Configurar grupos; isso não revoga concessões existentes.
- Interface: abas Com acesso, Permitir acesso e, somente para gestores completos, Configurar grupos. Novo usuário/ajuda/fechar no cabeçalho; busca por nome sem lupa. Nenhum campo ou subtítulo de pastoral na janela. A prévia continua identificando os alcances reais de cada permissão.

Fluxo em [UC 2.6](casos-de-uso/rf-2/caso_de_uso_uc2.6.md), rotas em [frontend-auth](contracts/frontend-auth.md).

### 2.9 Ocultar no sistema

Decisão do mantenedor em 08/11/2026. `membros.ocultar` (Ocultar no sistema) é uma permissão como as demais, sem pastoral, definida em Usuários e grupos e dependente de `acessos.gerenciar`. Quando permitida na conta (direta ou por nomeação), a Pessoa dona da conta fica oculta. Não há campo separado na Pessoa.

- Pessoa oculta não aparece nas escolhas de Pessoa do sistema, como as Pessoas disponíveis para novo Membro e Membros > Usuários. Continua visível em Usuários e grupos, onde a permissão é alterada.
- Pessoa oculta não pode ser cadastrada como Membro, nem por requisição direta: o servidor responde 404, como se a Pessoa não existisse.
- Quem já é Membro não pode receber a permissão (400 ao salvar a conta ou aplicar modelo).

## 3. Membros

### Cadastro e edição

- Nome e data de nascimento são obrigatórios no cadastro e na edição pela API/interface, e a data não pode estar no futuro.
- **Carga administrativa sem data de nascimento (decisão aprovada em 29/12/2026):** o comando `python manage.py importar_membros` pode criar `Membro` a partir de CSV local com `data_nascimento` vazia (`None`), sem inventar datas fictícias. Até que a data seja completada, a interface exibe `"Não informada"`, `idade` é `null` e o destinatário de mensagens usa o telefone cadastrado (ou o do responsável, se houver vínculo sem telefone próprio). `data_consentimento_lgpd` continua nascendo vazia.
- Menor de 18 anos exige responsável com nome, telefone e data de nascimento.
- Adulto exige telefone próprio. O telefone do menor é opcional.
- Cadastro e edição exigem suas permissões no alcance da pastoral; edição confere origem e destino.
- Cadastro nasce `APROVADO` se quem cadastra possui `membros.homologar` na pastoral do novo membro; caso contrário, `PENDENTE`. Possuir apenas `membros.cadastrar` não aprova automaticamente.
- O cadastro administrativo não registra consentimento: `data_consentimento_lgpd` é
  somente leitura. Para Pessoa nova nasce vazia; reutilizar Pessoa existente preserva o aceite anterior.
- Membro anonimizado não pode ser editado.
- Habilidades (funções que o membro sabe exercer) são editadas no perfil, em `PATCH /api/membros/{id}/habilidades/`, com `membros.editar`. Só aceitam funções ativas da pastoral do membro; trocar a pastoral limpa as habilidades.

### Filiação de Pessoa existente como Membro

Decisão de 08/11/2026: permitir cadastrar Membro a partir de Pessoa existente, preservando identidade, conta opcional e consentimento já registrado. Exige membros.cadastrar na pastoral e acessos.gerenciar para reutilizar dados pessoais, sem ampliar consulta de membros fora do alcance. Listagem auxiliar expõe apenas ID/nome; detalhe só para Pessoa elegível selecionada. Excluir inativas, anonimizadas, raiz e quem já é Membro. Responsável com vínculo fora do alcance de consulta não é candidato; completar telefone ausente de responsável exige edição em todas as pastorais afetadas. Versão e bloqueio transacional impedem sobrescrita e duplicação concorrente. Nome/nascimento e telefone existente são preservados. Homologação, idade e responsável continuam seguindo as regras de cadastro. Excluir Usuário continua preservando a Pessoa, que poderá ser reutilizada. Formatos no [contrato de membros](contracts/frontend-membros.md#cadastro-a-partir-de-pessoa-existente).

### Aprovação e situação

`status_aprovacao` e `ativo` são independentes.

- Só cadastro `PENDENTE` é homologado, com `APROVAR` ou `RECUSAR`. `RECUSADO` não tem saída pela API.
- Ao ser aprovado, o membro ativo sem aceite recebe o link LGPD.
- Só membro aprovado e não anonimizado é desativado, em dois modos:
  - `TEMPORARIO`, o padrão: fica inativo, mantém os dados e pode ser reativado.
    As escalações existentes não são apagadas; ele deixa de ser apto para novas
    escalações e envios automáticos.
  - `DESLIGAR`: desativa e agenda a anonimização. O prazo padrão é de 90 dias
    (`PRAZO_ANONIMIZACAO_SEGUNDOS`).
- Reativar desfaz a desativação e cancela o desligamento agendado, salvo se o membro já
  foi anonimizado.

### Membro apto

**Só membro ativo, aprovado e com aceite LGPD entra em coleta, escala e convocação.**
A regra vale para a coleta, a prévia, a adição manual, a última hora, os links de
disponibilidade e ciência e os envios automáticos do ciclo. O link de aceite LGPD
antecede o consentimento e tem as condições próprias da seção 4.

### Aviso individual

- A mensagem é obrigatória e não fica registrada no sistema.
- O envio ocorre na própria requisição; falha do gateway retorna 502 `whatsapp_indisponivel`. Em modo `WHATSAPP_BACKEND=manual`, não há disparo externo: a API retorna `200` com `status: "MANUAL"`, `wa_url` e `Cache-Control: no-store, private` para abertura pelo operador no WhatsApp.
- Sem telefone do destinatário, retorna erro de validação.
- Este envio não exige atividade, aprovação ou aceite LGPD; a exigência de membro apto
  aplica-se aos fluxos de coleta, escala e convocação.

## 4. LGPD

### Aceite

- O membro, ou o responsável se ele for menor, aceita pelo link `/l/:token`.
- O aceite de um menor grava a data no membro e no responsável.
- Todas as contas comuns aceitam no primeiro acesso; apenas a raiz é isenta.
- O link vale 30 dias e só funciona para membro ativo e aprovado.
- O reenvio exige membro ativo, aprovado e ainda sem aceite. Em modo `WHATSAPP_BACKEND=manual`, o operador consulta os links individuais em `GET /api/membros/links-lgpd/` ou `GET /api/membros/{id}/link-lgpd/` (com `lgpd.reenviar` no alcance da pastoral e `Cache-Control: no-store, private`) e envia manualmente via `wa.me`; ver [whatsapp-manual.md](contracts/whatsapp-manual.md).
- O termo vigente é um PDF fixo, `/termos/termo-lgpd-v2.pdf`. Não há versionamento nem reaceite.
- Os textos explicativos exibidos na tela de aceite e nos avisos (nome do sistema, rótulo e contato da secretaria, texto de armazenamento LGPD) são parametrizáveis em `ConfiguracaoInstituicao`, mantendo fallback para as variáveis `PAROQUIA_*` e os valores padrão do Santuário Nossa Senhora de Fátima sem alterar o PDF estático.

### Anonimização

- A anonimização apaga os dados pessoais e preserva o histórico de escalas.
- Ela substitui o nome por `Membro removido #<id>`, limpa o telefone, troca o nascimento
  por 01/01/1900, limpa o aceite e marca `anonimizado`.
- O login da pessoa é apagado.
- O responsável é desvinculado e também anonimizado se não tiver outros membros.
- Ela é irreversível.
- Ocorre por revogação, feita por quem possui `lgpd.revogar` no alcance da pastoral, a pedido do titular e confirmada com
  o nome completo, ou pelo vencimento do prazo de desligamento.
- O vencimento é conferido com a linha travada: uma reativação anterior cancela a operação.
- A rotina roda a cada minuto e também ao listar ou consultar membros.
- Anonimizados ficam fora da lista; somente quem possui `lgpd.consultar_anonimizados` no alcance os vê, com `?anonimizados=true`.

### Destino das mensagens

Mensagens individuais de menores vão ao telefone do responsável. A idade é calculada na
data do envio, portanto o destino muda quando o membro completa 18 anos.

## 5. Ciclo mensal

`EscalaMes` é único por ano e mês e compartilhado pelas pastorais. Calendário e escala
têm status separados, e a aprovação vale para o mês inteiro.

### Calendário

```text
EM_ELABORACAO ──homologar-calendario──▶ HOMOLOGADO
```

- Criar um mês repetido retorna 409 `mes_existente`.
- Homologar mês sem missas retorna 400 `sem_missas`. Repetir a homologação não muda nada.
- Com o calendário homologado, criar ou editar missa e gerar missas retornam 409
  `calendario_homologado`.
- Depois da homologação, só a convocação de última hora acrescenta missas. Excluir
  uma missa continua permitido como cancelamento; `excluir-missas` reinicia o mês.

### Escala

```text
RASCUNHO ──abrir-coleta──▶ EM_COLETA ──prazo──▶ EM_MONTAGEM ──enviar-para-aprovacao──▶ AGUARDANDO_APROVACAO
                                                     │                                   │
                                                     └───────────publicar────────────────┴──▶ PUBLICADA
```

| Transição | Quem | Condição |
| --- | --- | --- |
| `RASCUNHO` → `EM_COLETA` | `coleta.abrir` (global) | Calendário homologado e `fim_coleta` futuro |
| `EM_COLETA` → `EM_MONTAGEM` | Rotina do Beat, prévia ou algoritmo | `fim_coleta` já passou |
| `EM_MONTAGEM` → `AGUARDANDO_APROVACAO` | `escalas.enviar_aprovacao` (global) | Escala em montagem |
| `EM_MONTAGEM` ou `AGUARDANDO_APROVACAO` → `PUBLICADA` | `escalas.publicar` (global) | Mesma pessoa pode montar e publicar se autorizada |
| `AGUARDANDO_APROVACAO` ou `PUBLICADA` → `EM_MONTAGEM` | `escalas.excluir` (global) | Por `excluir-escala` |
| Qualquer status → `RASCUNHO` | `missas.excluir_mes` (global) | Por `excluir-missas` |

Enviar para aprovação encerra a montagem para todas as pastorais, consequência do
status único por mês. `AGUARDANDO_APROVACAO` e `enviar-para-aprovacao` são os nomes usados na API e interface; a migration converte o status legado.

### Exclusões do mês

- `excluir-escala` apaga as escalações comuns e preserva missas, disponibilidades e
  convocações de última hora. Só troca `AGUARDANDO_APROVACAO` ou `PUBLICADA` por
  `EM_MONTAGEM`; nos outros status, mantém o status atual. Publicar novamente depois
  dessa exclusão envia novos PDFs.
- `excluir-missas` apaga missas, escalações e disponibilidades, volta o calendário a
  `EM_ELABORACAO`, a escala a `RASCUNHO` e limpa as datas da coleta.

## 6. Missas e vagas

### Validações

- A data da missa, no fuso `America/Sao_Paulo`, deve pertencer ao mês do `EscalaMes`.
- Uma missa não muda de mês: retorna 400 `mes_invalido`.
- Vagas são inteiros não negativos, sem pastoral repetida. Zero significa não participar.
- Vagas omitidas na criação copiam `ConfiguracaoTipoMissa`; `vagas: []` significa nenhuma
  pastoral; PATCH sem `vagas` preserva as existentes.
- `HorarioSemanal.dia_semana` vai de 0 (domingo) a 6, e `hora` usa `HH:MM`.
- `HorarioSemanal` e `Missa` (via `CelebracaoBase`) possuem vínculo opcional com `Comunidade` (`on_delete=PROTECT`). Não é permitido associar uma comunidade inativa na criação ou troca; vínculos históricos permanecem preservados. Quando há ao menos uma comunidade ativa (`usa_comunidades=true`), os seletores operacionais usam `GET /api/comunidades/escolha/` e os links públicos exibem a comunidade da missa.

### Geração pela grade

`gerar-missas` percorre os dias do mês e cria uma missa por horário semanal ativo (horários vinculados a comunidade inativa são ignorados), copiando as vagas, o tipo salvo na grade e `comunidade_id`. Havendo celebração padrão importada para o dia litúrgico, ela fornece nome, cor e vínculo; se for solenidade, o tipo passa a `SOLENE`. Sem ela, valem nome e cor do horário. A verificação de duplicidade considera o par `(data, comunidade_id)` — permitindo missas no mesmo instante em comunidades distintas — e ocorrências já existentes são mantidas e informadas em `mantidas` (com a sigla da comunidade, quando houver). A geração ocorre antes da homologação e nunca é implícita.

### Calendário litúrgico importado

- Importação, consulta dos anos e consulta de celebrações exigem respectivamente
  `liturgia.importar`, `liturgia.consultar_anos` e `liturgia.consultar`, sem pastoral.
- O arquivo segue o formato do GCatholic, em UTF-8, tem até 2 MB e contém um único ano.
  Arquivo inválido retorna 400 `arquivo_invalido`.
- Sem `confirmar=true`, a importação apenas apresenta a prévia. A confirmação substitui
  as celebrações sem uso do ano, preserva as vinculadas a missas e não altera as missas.
- Importações do mesmo ano são serializadas por bloqueio transacional, inclusive na
  primeira importação. Celebrações são únicas por `(data, nome)`.
- A padrão do dia segue a precedência: solenidade, festa, domingo, memória, dia comum,
  memória facultativa. Gaudete e Laetare usam rosa.
- Na geração, sábado com tipo `DOMINICAL` usa a celebração do domingo seguinte.
- No cadastro de missa ou horário, o tipo omitido é `DOMINICAL` aos domingos e aos
  sábados a partir das 17h; nos demais casos, `COMUM`. O tipo informado prevalece.
- A celebração escolhida fornece nome e cor e deve pertencer ao dia litúrgico da missa.
  No sábado, uma missa dominical usa o domingo seguinte; uma missa solene também pode
  usar a solenidade desse domingo. Seleção explícita incompatível é rejeitada; ao mudar
  a data sem informar nova seleção, um vínculo incompatível é limpo.
- Missa sem celebração vinculada permite nome e cor personalizados. O nome tem até
  200 caracteres; o nome do horário semanal continua limitado a 150.

O contrato completo está em [calendario-liturgico.md](contracts/calendario-liturgico.md).

## 7. Coleta de disponibilidade

- Abrir a coleta envia o link aos membros aptos de pastorais com vagas positivas no mês. Em modo `WHATSAPP_BACKEND=manual`, não há disparo automático pela API: o operador abre a central de envio manual e obtém os links individuais em `GET /api/escalas-mes/{id}/links-coleta/?pastoral=` (`disponibilidades.consultar` no alcance da pastoral, `Cache-Control: no-store, private`, com `sem_telefone: true` e `wa_url: ""` quando não houver telefone). Ver [whatsapp-manual.md](contracts/whatsapp-manual.md).
- O envio ocorre uma única vez. Quem se torna apto depois não recebe o link automaticamente.
- O link `/d/:token` funciona enquanto a escala estiver `EM_COLETA` e antes de `fim_coleta`.
- Depois disso, retorna 410 `prazo_encerrado`. Token ou membro inválido retorna 404 `link_invalido`.
- O formulário mostra missas da pastoral do membro com vagas positivas e sem escalações.
- O PUT substitui a seleção inteira, e missa fora da lista retorna 400 `missas_invalidas`.
- Seleção alterada atualiza `data_resposta` das missas mantidas; repetir a mesma seleção
  preserva o instante, e isso afeta a ordem FIFO.
- Seleção vazia não cria registro.
- Responder não gera aceite LGPD.

## 8. Montagem da escala

### Algoritmos

| Algoritmo | Ordem de escolha |
| --- | --- |
| `RODIZIO`, padrão | Menos escalações acumuladas, depois resposta mais antiga (FIFO), depois ID do membro |
| `FIFO` | Resposta mais antiga, depois ID do membro |

- Só entram membros aptos que responderam disponibilidade para a missa.
- As missas são percorridas por data, e o acumulado inclui todo o histórico e o que acabou
  de ser atribuído.
- `gerar-escala-previa` recebe `algoritmo` (`RODIZIO` ou `FIFO`) e preenche só as vagas restantes e preserva o que já existe. Repeti-la
  não duplica escalações. Missas de última hora (`convocacao_direta`) são ignoradas.
- Cada escalado recebe uma função sorteada entre suas habilidades, sem repetir função na mesma missa e só entre funções válidas para o tipo da missa. Sem habilidade disponível, fica sem função.
- Exige calendário homologado e coleta encerrada; antes do prazo, retorna 400
  `coleta_aberta`.

### Ajuste manual

- Adicionar e remover exige escala `EM_MONTAGEM`.
- A adição pode ultrapassar as vagas, mas exige membro apto de pastoral com vagas positivas
  na missa. Membro não apto retorna 404.
- Repetir a adição retorna 201 e mantém uma única escalação.

### Funções

- Cadastrar funções exige `funcoes.cadastrar` no alcance da pastoral, com nome único por pastoral, sem diferenciar maiúsculas.
- Cada função tem `tipos_missa` (categorias `COMUM`, `DOMINICAL`, `SOLENE`, `OUTRA`), editadas em Configurações; o padrão é todas.
- A função escolhida deve ser da pastoral do membro e valer para o tipo da missa: caso contrário, 400 `funcao_invalida`.
- Quem possui `escalas.definir_funcao` na pastoral do membro define a função enquanto a escala não estiver `PUBLICADA`.
- Mensagens sem função definida mostram "a definir".
- Excluir uma função sem uso apaga o cadastro; se já usada em escala, arquiva (`ativa=false`), preservando o vínculo histórico. Funções arquivadas ficam fora das listas e da edição.

### Publicação e modelos de PDF

Publicar envia a cada membro apto escalado um PDF individual compacto, só com o nome e as
participações dele (incluindo a sigla da comunidade no horário quando houver), sem expor dados de terceiros, independentemente do modelo institucional escolhido. Repetir a publicação é rejeitado.

Na exportação administrativa (`GET /api/escalas-mes/{id}/pdf/?pastoral=&comunidade=`), o layout segue `pdf_modelo` da configuração institucional (com cabeçalho dinâmico e logotipo opcional):

- `padrao`: tabela A4 retrato em sequência cronológica por missa (com sigla da comunidade no horário quando houver).
- `grade_pastorais`: tabela A4 paisagem com colunas `DATA`, `DIA DA SEMANA`, `PROGRAMAÇÃO`, `HORÁRIO/LOCAL` (`HH:MM SIGLA` ou `HH:MM`), uma coluna por pastoral **restrita estritamente ao alcance autorizado** em `escalas.exportar_pdf` / `?pastoral=` (coordenador restrito a uma pastoral nunca vê colunas, missas exclusivas ou escalações de outras pastorais), nomes separados por vírgula e `"x"` quando vazio, e coluna `LISTA DE PRESENÇA` em branco, com agrupamento visual por dia.

Ambos os modelos aceitam filtro opcional `?comunidade={id}` na exportação administrativa; detalhamento HTTP em [instituicao-comunidades.md](contracts/instituicao-comunidades.md) e [missas-manuais.md](contracts/missas-manuais.md).

## 9. Convocação de última hora

- Exige calendário homologado, ao menos um membro e todos aptos, de pastorais com vagas
  positivas na missa.
- Missa e escalações são criadas na mesma transação, com `convocacao_direta` verdadeiro.
- A convocação vale na hora, mesmo com a escala do mês ainda não publicada.
- A missa de última hora não entra no formulário de coleta.
- Só aceita datas futuras. Cada convocado pode receber uma função (`funcoes`), validada como no ajuste manual.

### Ciência

- Ciência existe só na convocação de última hora.
- A confirmação fica em `Disponibilidade.data_resposta`, nunca em `Escalacao`.
- O link `/c/:token` expira no início da missa, com 410 `prazo_encerrado`.
- Remover a escalação invalida o link, com 404 `link_invalido`.
- Confirmar de novo não altera o instante registrado.

## 10. Notificações e rotinas

Envios ligados a uma gravação acontecem após o commit. Os envios automáticos exigem
membro apto, com exceção do link LGPD, que precede o aceite.

| Mensagem (`chave`) | Quando |
| --- | --- |
| `coleta` | Ao abrir a coleta |
| `convocacao` | Na convocação de última hora, se a missa ainda não ocorreu |
| `escala_pdf` | Ao publicar a escala |
| `lembrete` | Nas 24 horas anteriores à missa, uma vez por escalação |
| `lgpd` | Ao cadastrar já aprovado, ao homologar, ao reenviar e pelo comando `enviar_links_lgpd` |

| Rotina | Frequência | Efeito |
| --- | --- | --- |
| `enviar_lembretes_24h` | 10 min | Avisa escalações de meses publicados e convocações diretas |
| `encerrar_coletas_expiradas` | 1 min | Move `EM_COLETA` vencida para `EM_MONTAGEM` |
| `anonimizar_vencidos` | 1 min | Anonimiza desligados com prazo vencido |
| `vigiar_whatsapp` | 5 min | Em modo automático, guarda o estado da conexão e avisa por e-mail contas ativas com `whatsapp.reconectar`. Em `WHATSAPP_BACKEND=manual`, retorna `"manual"` sem consultar gateway nem enviar e-mail |
| `expirar_contadores_login` | 1 hora | Remove contadores de falhas cuja janela começou há mais de um dia |

- Se o lembrete falhar, a marca é desfeita e a próxima rodada tenta de novo. Os demais
  envios registram a falha no log e seguem para o próximo membro, sem reenvio.
- Lembretes não pedem ciência.
- **Modo manual (`WHATSAPP_BACKEND=manual`):** o cliente `ManualWhatsAppClient` não realiza chamadas de rede nem registra mensagens, telefones ou tokens em logs. O operador obtém links `wa.me` autenticados (com alcance por pastoral, `Cache-Control: no-store, private` e `sem_telefone: true` quando não há número cadastrado) na central de envio manual. Esse modo elimina deliberadamente o envio automático individual do PDF da escala e o lembrete automático 24h antes da missa; na publicação, o PDF geral é baixado e compartilhado manualmente no grupo. A marcação de "Link enviado" fica apenas no `localStorage` do navegador, guardando somente IDs numéricos inteiros (`membro_id`). Contrato em [whatsapp-manual.md](contracts/whatsapp-manual.md).

### Edição de mensagens

- Texto obrigatório, com até 1000 caracteres.
- Mensagem cujo padrão tem `{link}` precisa mantê-lo: 400 `sem_link`.
- Só são aceitas as variáveis da mensagem: 400 `variavel_desconhecida`.
- Salvar o texto padrão, ou excluir, volta ao padrão.

## 11. Consistência e histórico

- Colisões de gravação sobre uma versão já lida no servidor retornam 409
  `conflito_versao`. Isso não protege formulários antigos no navegador; veja a
  [seção 12](#12-limites-atuais).
- Operações de calendário e montagem bloqueiam a linha de `EscalaMes` em transação.
- Pastoral com vínculos de domínio protegidos, como membros ou vagas, não é excluída: 409 `pastoral_vinculada`.
- Erros seguem `{"detail": "...", "code": "..."}`; erros por campo acrescentam `campos`.

### Painel

| Indicador | Cálculo |
| --- | --- |
| `membros_por_pastoral` | Membros ativos e aprovados, com ou sem aceite |
| `total_convocados` | Membros aptos distintos de pastorais com vagas positivas no mês |
| `disponibilidades_respondidas` | Membros distintos com alguma disponibilidade no mês |
| `missas_com_vagas_abertas` | Missas com alguma pastoral do escopo abaixo das vagas |

Mês inexistente retorna status nulos e contadores mensais zerados. Quem respondeu com
seleção vazia não é contado, porque não há registro.

## 12. Limites atuais

Saúde operacional: `/api/health/` verifica somente API/PostgreSQL. Acesso externo
exige IP autorizado e credencial exclusiva no proxy; checagem interna Docker
permanece por loopback. Contrato, códigos operacionais e limites em
[monitoramento](contracts/monitoramento.md). Não altera permissões de usuários.

Estes comportamentos foram conferidos no código local nesta revisão. Sua descrição não
acrescenta controles à aplicação nem determina uma mudança de implementação.

| Limite | Comportamento atual | Evidência |
| --- | --- | --- |
| Formulário desatualizado | A gestão de contas/modelos e de concessões simplificadas exige versões do cliente. A filiação de Pessoa existente também exige `pessoa_version`. Nos demais formulários, o bloqueio otimista cobre colisões no servidor e não impede toda sobrescrita por formulário antigo | `DefaultEntity._do_update`, serializers |
| Aceite administrativo | O guard do frontend exige aceite de contas comuns. A API informa `precisa_aceitar_lgpd` e oferece a rota de aceite, mas não bloqueia as demais rotas por esse motivo | `auth.guards.ts`, `lgpd.py` |
| Entrega de mensagens | Enfileirar ou aceitar no gateway não comprova entrega ao destinatário. Não há outbox; só os lembretes tentam novamente automaticamente após falha do gateway. Em `WHATSAPP_BACKEND=manual`, não há automação de entrega, nem envio individual automático do PDF da escala, nem lembrete automático 24h; o marcador local "Link enviado" registra apenas o clique no botão do navegador (somente IDs inteiros em `localStorage`) e não comprova envio no WhatsApp | `tasks.py`, `whatsapp_manual.py`, `SECURITY.md` |

### Transição implementada

A migration 0018 remove perfis e a coordenação única, converte o status antigo para `AGUARDANDO_APROVACAO`, cadastra o catálogo e desmarca superusuários anteriores. Preserva contas e pessoas, mas não converte acessos antigos em concessões. Criar a raiz pelo terminal após migrar. Nenhuma limpeza ou migração do banco do mantenedor foi executada nesta tarefa.

O editor retira ações dependentes quando a consulta é negada e informa o efeito; a API rejeita configurações inconsistentes. Excluir pastoral referenciada em concessões de usuário/modelo é bloqueado. A gestão recebe e confere `version`; os demais formulários mantêm o limite de concorrência descrito acima. Aceite inicial aplica-se a contas comuns; somente raiz é isenta. A API não usa o aceite como bloqueio geral.

A mudança não entrega relatórios, novos termos ou outbox. Não há modelo inicial nem obrigação de grupo chamado Coordenadores.

### Limite da indicação de prazo no frontend

A API encerra a coleta exclusivamente por `fim_coleta` e pelo status do mês. Em `features/calendario/public-link-page.ts`, o medidor `prazoPct` e o texto `prazoTexto` ainda usam cinco dias fixos como referência visual. Essa indicação pode divergir da duração configurada; não representa uma janela obrigatória do servidor. Esta revisão registra a diferença sem alterar a aplicação.

## 13. Como manter este documento

Atualize este arquivo no mesmo trabalho que alterar regra, status, permissão, validação, código de erro ou fluxo. Mantenha contratos e casos de uso sincronizados. Se uma mudança resolver um limite da seção 12, atualize a descrição e sua evidência.

Permissões por tela (10/11/2026): Consultar pastorais e Consultar funções valem só para a gestão em Configurações e não são mais dependência das demais telas. Membros, Missas, Escalas e o Painel escolhem pastorais por `GET /api/pastorais/escolha/` (só id e nome, no alcance somado das permissões da pessoa) e a escala escolhe funções por `GET /api/funcoes/escolha/` (exige Consultar escala). Cada seção de Configurações (calendário litúrgico, pastorais e funções, mensagens do WhatsApp) e cada aviso do sino só aparecem para quem tem a permissão correspondente, e a API recusa o acesso direto sem ela.
