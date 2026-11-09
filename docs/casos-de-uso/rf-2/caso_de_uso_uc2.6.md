# UC 2.6: Gerenciar usuários em Membros por modelos autorizados

Decisão revisada em 06/11/2026. Referências: [regras 2.8](../../REGRAS_NEGOCIO.md#28-gestão-simplificada-de-coordenadores), [contrato](../../contracts/frontend-auth.md#gestão-simplificada-de-usuários-em-membros).

**Atores:** gestor completo configura a lista geral de modelos; operador com coordenacoes.gerenciar (sem pastoral) concede e retira acessos. Pode aplicar qualquer modelo liberado, inclusive alcances fora de suas pastorais. Essa autorização não amplia suas consultas operacionais.

**Pré-condições:** sessão válida, Pessoa ativa/não anonimizada; se Membro, aprovado. Raiz não é candidata, nem a própria conta do operador. Conta existente ativa. O operador vê pessoas com conta, pessoas sem vínculo de membro e membros das pastorais em que tem membros.consultar; membros de outras pastorais não aparecem (404). Modelo liberado sem capacidade de gerir acessos ou usuários em Membros.

1. Gestor abre Membros > Usuários > Configurar modelos, escolhe os modelos e salva a versão. Não escolhe pastoral.
2. Operador usa Permitir acesso e busca Pessoa, ou Novo usuário. Seleciona apenas o modelo. Nova Pessoa exige nome, nascimento e e-mail; telefone opcional, sem criar Membro.
3. Continuar mostra permissões e os alcances exatos definidos no modelo, inclusive Todas e ações globais.
4. Confirmar revalida modelo, política, dados e versões, grava atomicamente a cópia e envia convite após commit quando necessário. Não substitui acessos diretos nem outras origens.
5. Com acesso lista as origens. Alterar modelo identifica a concessão alvo; Retirar confirma e remove só essa origem, preservando a conta. Cópias antigas por pastoral permanecem independentes.

**Exceções:** falta de permissão/modelo liberado impede ação. Dados inválidos, cancelamento ou prévia expirada não gravam nem enviam mensagens. Mudança concorrente exige revisão. Lista geral vazia impede novas aplicações sem revogar existentes. Entrada antiga com pastoral pede recarregar.

**Migração:** dados e IDs das concessões antigas são preservados. A lista geral começa vazia e exige liberação explícita do gestor. Não há propagação de edições de modelos nem herança.

Gravações da gestão de usuários em Membros exigem confirmação de identidade de até cinco minutos; o diálogo pede senha e código quando MFA ligado e só então repete a gravação. Cancelar não altera acesso. Inatividade de 30 minutos exige novo login. Ver [contrato](../../contracts/frontend-auth.md#reforço-de-autenticação-08112026).
