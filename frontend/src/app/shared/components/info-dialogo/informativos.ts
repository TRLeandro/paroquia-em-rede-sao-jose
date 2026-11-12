/** Pop-ups de informação: só o que não é óbvio na tela, conforme docs/REGRAS_NEGOCIO.md. */
export type TipoAlertaInfo = 'info' | 'aviso' | 'perigo';
export interface ItemInfo {
  icone: string;
  titulo: string;
  texto: string;
}
export interface Informativo {
  titulo: string;
  resumo: string;
  itens: ItemInfo[];
  alerta?: { tipo: TipoAlertaInfo; texto: string };
}
export const INFORMATIVOS = {
  seguranca: {
    titulo: 'Segurança da conta',
    resumo: 'Consulte suas sessões e encerre apenas o acesso que escolher.',
    itens: [
      {
        icone: 'users',
        titulo: 'Sessões abertas',
        texto:
          'Cada entrada cria uma sessão. A etiqueta Esta sessão identifica o acesso que você está usando agora.',
      },
      {
        icone: 'circle-check',
        titulo: 'Encerrar uma sessão',
        texto:
          'O botão da linha encerra somente aquela sessão. Os outros acessos permanecem conectados. Na sessão atual, use Sair.',
      },
      {
        icone: 'lock',
        titulo: 'Confirmação de identidade',
        texto:
          'Ao encerrar outro acesso, podemos pedir sua senha e o código de acesso antes de concluir.',
      },
      {
        icone: 'info-circle',
        titulo: 'Prazos de acesso',
        texto:
          'A sessão expira após 30 minutos sem clicar em controles ou navegar, ou após 12 horas desde a entrada. Consultas automáticas não prolongam esses prazos.',
      },
    ],
  },
  dashboard: {
    titulo: 'Painel geral',
    resumo: 'Como ler os números do mês selecionado.',
    itens: [
      {
        icone: 'users',
        titulo: 'Membros por pastoral',
        texto: 'Conta os ativos e aprovados, inclusive quem ainda não aceitou o termo LGPD.',
      },
      {
        icone: 'send',
        titulo: 'Convocados',
        texto:
          'Só membros aptos (ativos, aprovados e com termo aceito) de pastorais que têm vagas no mês.',
      },
      {
        icone: 'list-check',
        titulo: 'Respostas',
        texto:
          'Conta quem marcou pelo menos uma missa. Quem abriu o link e não marcou nada não aparece.',
      },
      {
        icone: 'calendar-exclamation',
        titulo: 'Missas com vagas abertas',
        texto: 'Missas em que alguma pastoral ainda está abaixo do número de vagas.',
      },
    ],
  },
  membros: {
    titulo: 'Membros',
    resumo: 'Quem participa das escalas e o efeito de cada situação.',
    itens: [
      {
        icone: 'circle-check',
        titulo: 'Membro apto',
        texto:
          'Só entra na coleta, na escala e nas convocações quem está ativo, aprovado e aceitou o termo LGPD.',
      },
      {
        icone: 'user-plus',
        titulo: 'Cadastro',
        texto:
          'Fica pendente de homologação, a menos que você também possa homologar naquela pastoral.',
      },
      {
        icone: 'brand-whatsapp',
        titulo: 'Menores de idade',
        texto: 'As mensagens vão para o WhatsApp do responsável até o membro completar 18 anos.',
      },
      {
        icone: 'user-off',
        titulo: 'Desativar ou desligar',
        texto:
          'Desativar pode ser desfeito a qualquer momento. Desligar agenda a remoção dos dados em 90 dias; reativar antes cancela.',
      },
    ],
    alerta: {
      tipo: 'perigo',
      texto: 'Revogar o consentimento apaga os dados pessoais na hora e não pode ser desfeito.',
    },
  },
  homologacao: {
    titulo: 'Homologação',
    resumo: 'O que acontece ao aprovar ou recusar um cadastro.',
    itens: [
      {
        icone: 'circle-check',
        titulo: 'Aprovar',
        texto:
          'Envia na hora o link do termo LGPD pelo WhatsApp. O membro só entra nas escalas depois de aceitar.',
      },
      {
        icone: 'link',
        titulo: 'Link do termo',
        texto: 'Vale por 30 dias. Se vencer, reenvie pelo perfil do membro.',
      },
    ],
    alerta: {
      tipo: 'perigo',
      texto: 'Recusar é definitivo: o cadastro recusado não volta para a fila.',
    },
  },
  missas: {
    titulo: 'Missas',
    resumo: 'Montagem do calendário do mês, antes da escala.',
    itens: [
      {
        icone: 'users-group',
        titulo: 'Vagas',
        texto:
          'Quantas pessoas de cada pastoral servem na missa. Zero significa que a pastoral não participa.',
      },
      {
        icone: 'repeat',
        titulo: 'Gerar o mês',
        texto:
          'Cria as missas a partir dos horários semanais. Missas que já existem não são alteradas.',
      },
      {
        icone: 'book',
        titulo: 'Calendário litúrgico',
        texto: 'Com o ano importado em Configurações, nome e cor vêm da celebração do dia.',
      },
      {
        icone: 'lock',
        titulo: 'Homologar',
        texto:
          'Trava o calendário: não dá mais para criar nem editar missas. Depois disso, só a missa de última hora acrescenta celebrações.',
      },
    ],
    alerta: {
      tipo: 'aviso',
      texto:
        'Excluir as missas do mês apaga também a escala e as disponibilidades e volta o mês ao início.',
    },
  },
  escalas: {
    titulo: 'Escalas',
    resumo: 'O ciclo do mês, da coleta à publicação. O mês é o mesmo para todas as pastorais.',
    itens: [
      {
        icone: 'send',
        titulo: 'Abrir a coleta',
        texto:
          'Envia o link de disponibilidade uma única vez. Quem ficar apto depois não recebe automaticamente.',
      },
      {
        icone: 'clock',
        titulo: 'Prazo',
        texto: 'Quando o prazo da coleta termina, a escala passa sozinha para a montagem.',
      },
      {
        icone: 'wand',
        titulo: 'Gerar escala prévia',
        texto:
          'Aparece quando ninguém está escalado. Você escolhe a prioridade: quem chegou primeiro ou quem serviu menos. Para gerar de novo, exclua a escala.',
      },
      {
        icone: 'file-text',
        titulo: 'Publicar',
        texto:
          'Cada escalado recebe um PDF só com as missas dele e um lembrete 24 horas antes de cada missa.',
      },
    ],
    alerta: {
      tipo: 'aviso',
      texto: 'Enviar para aprovação encerra a montagem para todas as pastorais ao mesmo tempo.',
    },
  },
  usuarios: {
    titulo: 'Usuários e grupos',
    resumo: 'Quem acessa o sistema e o que cada pessoa pode fazer.',
    itens: [
      {
        icone: 'users',
        titulo: 'Grupos são modelos',
        texto:
          'Aplicar um grupo substitui as permissões da conta por uma cópia. Editar o grupo depois não muda quem já recebeu.',
      },
      {
        icone: 'map-pin',
        titulo: 'Todas as pastorais',
        texto: 'Inclui as que forem criadas no futuro. Marcar todas uma por uma não inclui.',
      },
      {
        icone: 'plus',
        titulo: 'Acessos dados em Membros',
        texto:
          'Somam aos desta tela, mesmo onde aparece Negar. Para retirá-los, use Membros > Usuários.',
      },
      {
        icone: 'lock',
        titulo: 'Ocultar no sistema',
        texto:
          'Com Permitir, a pessoa dona da conta some das escolhas de Pessoa do sistema, exceto desta tela, e não pode ser cadastrada como membro. Quem já é membro não pode receber esta permissão.',
      },
      {
        icone: 'device-floppy',
        titulo: 'Salvar',
        texto: 'Permitir tudo e Negar tudo só valem depois de clicar em Salvar.',
      },
    ],
    alerta: {
      tipo: 'info',
      texto: 'A conta raiz não aparece aqui e só é mantida pelo terminal do servidor.',
    },
  },
  configuracoes: {
    titulo: 'Configurações',
    resumo: 'Itens que valem para todo o sistema.',
    itens: [
      {
        icone: 'building-church',
        titulo: 'Pastorais',
        texto: 'Pastoral com membros ou com vagas em missas não pode ser excluída.',
      },
      {
        icone: 'tag',
        titulo: 'Funções',
        texto:
          'Funções já usadas em escalas são arquivadas em vez de apagadas, para manter o histórico.',
      },
      {
        icone: 'message',
        titulo: 'Mensagens do WhatsApp',
        texto:
          'Mensagens com {link} precisam manter o link. Restaurar padrão volta ao texto original.',
      },
      {
        icone: 'calendar',
        titulo: 'Calendário litúrgico',
        texto:
          'Arquivo .ics do GCatholic, um ano por vez. Reimportar troca as celebrações ainda não usadas; missas já criadas não mudam.',
      },
    ],
  },
  membrosUsuarios: {
    titulo: 'Usuários em Membros',
    resumo: 'Dar acesso ao sistema usando os grupos liberados pelo administrador.',
    itens: [
      {
        icone: 'copy',
        titulo: 'Permitir acesso',
        texto: 'Acrescenta uma cópia do grupo à conta, sem apagar os acessos que ela já tem.',
      },
      {
        icone: 'world',
        titulo: 'Alcance do grupo',
        texto: 'O grupo vale com as pastorais definidas nele, mesmo que sejam diferentes das suas.',
      },
      {
        icone: 'user-minus',
        titulo: 'Retirar',
        texto:
          'Remove só o que foi concedido por esta tela. Ninguém dá nem retira acesso de si mesmo.',
      },
      {
        icone: 'mail',
        titulo: 'Conta nova',
        texto: 'Recebe por e-mail o link para criar a senha.',
      },
    ],
    alerta: {
      tipo: 'info',
      texto: 'Membros de outras pastorais só aparecem se você puder consultá-los.',
    },
  },
  escalarMissa: {
    titulo: 'Escalar nesta missa',
    resumo: 'Quem pode ser escalado e como.',
    itens: [
      {
        icone: 'hand-click',
        titulo: 'Disponíveis primeiro',
        texto:
          'Marque a caixinha de quem vai servir e clique em Salvar escala. Quem marcou esta missa no link de disponibilidade aparece primeiro.',
      },
      {
        icone: 'user-plus',
        titulo: 'Quem não marcou',
        texto:
          'Aparece em cinza e também pode ser escalado. Use a busca ou "Mostrar mais" para achar. Combine com a pessoa pelo WhatsApp.',
      },
      {
        icone: 'users',
        titulo: 'Vagas',
        texto: 'É possível passar do número de vagas quando precisar.',
      },
      {
        icone: 'tag',
        titulo: 'Função',
        texto:
          'Sem função definida, as mensagens mostram "a definir". Depois de publicar não muda mais: para alterar, exclua a escala e gere outra.',
      },
    ],
  },
  gerarMissas: {
    titulo: 'Gerar missas do mês',
    resumo: 'Cria as missas a partir dos horários semanais.',
    itens: [
      {
        icone: 'calendar-plus',
        titulo: 'Só o que falta',
        texto: 'Cria apenas os horários que ainda não têm missa. As existentes ficam como estão.',
      },
      {
        icone: 'book',
        titulo: 'Celebração do dia',
        texto:
          'Com o calendário litúrgico importado, nome e cor vêm da celebração. Missa dominical de sábado usa o domingo seguinte; em solenidades, o tipo vira Solene.',
      },
      {
        icone: 'edit',
        titulo: 'Alterar horários',
        texto: 'Mudar um horário semanal vale só para as próximas gerações.',
      },
    ],
  },
  habilidades: {
    titulo: 'Funções e habilidades',
    resumo: 'O que o membro sabe fazer e quanto já praticou.',
    itens: [
      {
        icone: 'circle-check',
        titulo: 'Sabe exercer',
        texto:
          'Marque as funções que o membro sabe fazer. Ao gerar a escala, a função de cada um é sorteada entre as marcadas, sem repetir na mesma missa.',
      },
      {
        icone: 'repeat',
        titulo: 'Barra de uso',
        texto:
          'Cada vez que ele serve na função, a barra avança um passo. Com 10 vezes ela fica completa e dourada: o membro está 100% apto naquela função.',
      },
      {
        icone: 'tag',
        titulo: 'Sem função',
        texto:
          'Mostra as vezes em que serviu sem função definida. Não conta para a barra de nenhuma função.',
      },
    ],
  },
} satisfies Record<string, Informativo>;
export type ChaveInformativo = keyof typeof INFORMATIVOS;
