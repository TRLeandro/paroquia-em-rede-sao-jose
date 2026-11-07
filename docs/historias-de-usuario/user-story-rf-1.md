# Histórias de usuário — RF 1: membros e responsáveis

> Modelo-alvo aprovado em 05/11/2026; autorização implementada nesta branch. Regras detalhadas: [REGRAS_NEGOCIO.md](../REGRAS_NEGOCIO.md); fluxos: [RF 1](../casos-de-uso/rf-1/); formatos: [contrato](../contracts/frontend-membros.md).

| UC | Como usuário com permissão | Quero | Para |
| --- | --- | --- | --- |
| 1.1 | membros.cadastrar na pastoral | Cadastrar membro e responsável quando menor | Organizar servidores |
| 1.2 | membros.homologar na pastoral | Aprovar ou recusar pendentes | Controlar entrada |
| 1.3 | membros.editar nas pastorais de origem/destino | Corrigir dados | Manter cadastro correto |
| 1.4 | membros.consultar nas pastorais selecionadas | Listar e abrir detalhe | Consultar somente o alcance autorizado |
| 1.5 | membros.desativar ou membros.reativar | Alterar participação | Preservar histórico e separar conta de login |
| 1.6 | membros.enviar_aviso | Enviar mensagem individual | Comunicar ao membro/responsável |
| 1.7 | Titular por link ou conta comum no primeiro acesso | Aceitar termo | Registrar consentimento |
| 1.8 | lgpd.revogar na pastoral | Anonimizar a pedido do titular | Remover dados preservando histórico |

## Critérios de aceite

- [ ] API e interface conferem ação e alcance; nome de modelo não concede acesso.
- [ ] Consulta em Coroinhas/Acólitos e edição só em Coroinhas funcionam sem ampliar edição.
- [ ] Filtros, ID direto e troca de pastoral não permitem contornar autorização.
- [ ] Menor exige responsável com nome, telefone e nascimento; adulto exige telefone próprio; dados fictícios nos testes.
- [ ] Cadastro administrativo não registra consentimento. Cadastro nasce aprovado se o autor pode homologar naquela pastoral; caso contrário, pendente.
- [ ] Desativar/excluir conta preserva Pessoa/Membro; desativar Membro não bloqueia login automaticamente.
- [ ] Anonimização remove a conta associada, com proteção da raiz e Pessoa vinculada.
- [ ] Reenvio de termo e consulta de anonimizados têm permissões próprias por pastoral.
- [ ] Link público não concede sessão administrativa; contas comuns aceitam termo, raiz isenta.
- [ ] Falha HTTP não simula lista vazia/sucesso nem ativa mock; testes não enviam mensagens reais.

Gestão de contas é [RF 2](user-story-rf-2.md), sem promoção ou rebaixamento de Coordenador.
