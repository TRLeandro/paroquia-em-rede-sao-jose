export interface NavItem {
  label: string;
  shortLabel: string;
  icon: string;
  route: string;
  description?: string;
}

export const NAV_ITEMS: readonly NavItem[] = [
  {
    label: 'Início',
    shortLabel: 'Início',
    icon: 'home',
    route: '/dashboard',
    description: 'Visão geral e avisos',
  },
  {
    label: 'Membros',
    shortLabel: 'Membros',
    icon: 'groups',
    route: '/membros',
    description: 'Gestão de coroinhas e acólitos',
  },
  {
    label: 'Escalas',
    shortLabel: 'Escalas',
    icon: 'calendar_month',
    route: '/escalas',
    description: 'Calendário e montagem de escalas',
  },
  {
    label: 'Homologação',
    shortLabel: 'Homolog.',
    icon: 'verified',
    route: '/homologacao',
    description: 'Aprovação de voluntários e escalas',
  },
  {
    label: 'Configurações',
    shortLabel: 'Config.',
    icon: 'settings',
    route: '/configuracoes',
    description: 'Parâmetros e perfis do sistema',
  },
];
