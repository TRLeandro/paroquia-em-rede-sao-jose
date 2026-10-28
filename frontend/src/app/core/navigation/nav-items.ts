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
    label: 'Missas',
    shortLabel: 'Missas',
    icon: 'calendar',
    route: '/missas',
  },
  {
    label: 'Missa de última hora',
    shortLabel: 'Última hora',
    icon: 'zap',
    route: '/missa-ultima-hora',
  },
  { label: 'Homologar cadastro', shortLabel: 'Homologar', icon: 'shield', route: '/homologacao' },
  {
    label: 'Perfis de acesso',
    shortLabel: 'Perfis',
    icon: 'shield',
    route: '/perfis',
  },
];
