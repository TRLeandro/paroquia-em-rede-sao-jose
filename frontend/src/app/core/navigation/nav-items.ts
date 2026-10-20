export interface NavItem {
  label: string;
  shortLabel: string;
  icon: string;
  route: string;
  unavailable?: boolean;
}

export const NAV_ITEMS: readonly NavItem[] = [
  { label: 'Painel geral', shortLabel: 'Painel', icon: 'grid', route: '/dashboard' },
  { label: 'Membros', shortLabel: 'Membros', icon: 'users', route: '/membros' },
  { label: 'Escalas', shortLabel: 'Escalas', icon: 'list', route: '/escalas' },
  {
    label: 'Calendário litúrgico',
    shortLabel: 'Calendário',
    icon: 'calendar',
    route: '/calendario',
    unavailable: true,
  },
  {
    label: 'Missa de última hora',
    shortLabel: 'Última hora',
    icon: 'zap',
    route: '/missa-ultima-hora',
    unavailable: true,
  },
  {
    label: 'Relatórios',
    shortLabel: 'Relatórios',
    icon: 'chart',
    route: '/relatorios',
    unavailable: true,
  },
  {
    label: 'Perfis de acesso',
    shortLabel: 'Perfis',
    icon: 'shield',
    route: '/perfis',
  },
];

export const MOBILE_NAV_ITEMS: readonly NavItem[] = [
  ...NAV_ITEMS.filter((item) => !item.unavailable && item.route !== '/perfis'),
  { label: 'Homologação', shortLabel: 'Homolog.', icon: 'shield', route: '/homologacao' },
  { label: 'Configurações', shortLabel: 'Config.', icon: 'settings', route: '/configuracoes' },
];
