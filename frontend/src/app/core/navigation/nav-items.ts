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
  { label: 'Usuários e grupos', shortLabel: 'Acessos', icon: 'users', route: '/usuarios' },
  { label: 'Configurações', shortLabel: 'Config.', icon: 'settings', route: '/configuracoes' },
];
