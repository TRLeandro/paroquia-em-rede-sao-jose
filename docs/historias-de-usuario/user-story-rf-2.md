# Histórias de usuário: RF 2: usuários e grupos

> Escopo aprovado em 05/11/2026 e implementado no código local. As caixas abaixo preservam o planejamento e não comprovam validação ou implantação. Fonte das regras: [seção 2](../REGRAS_NEGOCIO.md#2-usuários-permissões-e-modelos-de-grupo). Fluxos: [UC 2.1](../casos-de-uso/rf-2/caso_de_uso_uc2.1.md), [UC 2.2](../casos-de-uso/rf-2/caso_de_uso_uc2.2.md), [UC 2.3](../casos-de-uso/rf-2/caso_de_uso_uc2.3.md), [UC 2.4](../casos-de-uso/rf-2/caso_de_uso_uc2.4.md), [UC 2.5](../casos-de-uso/rf-2/caso_de_uso_uc2.5.md).

| Como | Quero | Para |
| --- | --- | --- |
| Operador do terminal | Criar e manter raiz única | Recuperar gestão sem depender de conta comum |
| Gestor de acessos | Criar conta para Pessoa nova ou existente, sem exigir Membro | Autorizar qualquer colaborador |
| Gestor de acessos | Permitir/negar ações detalhadas e definir alcance por ação | Distribuir capacidades com precisão |
| Gestor de acessos | Criar modelos e aplicá-los após prévia | Evitar configuração repetitiva |
| Gestor de acessos | Ajustar uma conta após aplicar modelo | Personalizar sem alterar outras contas |
| Gestor de acessos | Desativar, reativar e excluir contas | Controlar acesso preservando Pessoa |
| Usuário comum | Definir senha por link | Não expor senha ao gestor |

## Critérios de aceite

- [ ] Usuários e grupos fica entre Missas e Configurações, última entrada do menu.
- [ ] Somente acessos.consultar (leitura), acessos.gerenciar (gravação) ou raiz abrem a gestão; possuir essas permissões não libera outras áreas automaticamente.
- [ ] Raiz não aparece na gestão nem pode ser alterada por ID, Pessoa ou Django Admin; só terminal.
- [ ] Permissões da raiz são sempre permitidas, inclusive futuras; não pode existir segunda raiz.
- [ ] Todas as contas comuns começam sem novas permissões futuras, mesmo que Permitir tudo tenha sido usado antes.
- [ ] Editor distingue Sem pastoral, Global e Por pastoral; neste último, etiquetas com × e opção Todas incluindo futuras.
- [ ] Permitir tudo preserva alcances, Negar tudo bloqueia ações; somente Salvar persiste.
- [ ] Dependências de consulta são explicadas e validadas, sem ampliar alcance de edição.
- [ ] Não há modelos iniciais; aplicar substitui integralmente permissões/alcances após prévia e confirmação.
- [ ] Cancelamento não grava; conflito de versão impede aplicação silenciosa diferente da prévia.
- [ ] Editar/excluir modelo não altera usuários anteriores; reaplicar substitui ajustes individuais.
- [ ] Último modelo aplicado é histórico, sem herança ou vínculo de membro do grupo.
- [ ] Gestor pode editar a si e retirar sua gestão após confirmação; perda vale com sessão aberta.
- [ ] Autoexclusão e autodesativação são rejeitadas na API. Raiz não pode fazê-las sobre si pela web.
- [ ] Contas desativadas/excluídas não usam sessão anterior; Pessoa/Membro/histórico permanecem.
- [ ] Primeiro acesso usa link de senha; gestor não define nem vê senha; contas comuns aceitam termo.
- [ ] Alertas de desconexão vão a contas ativas com whatsapp.reconectar; somente consulta não basta.
- [ ] UI e API tratam falhas e concorrência sem fallback para mock e sem mensagens reais nos testes.

Checkboxes representam validação futura, não entrega. Pontos de transição não decididos estão nas regras, seção 12.
