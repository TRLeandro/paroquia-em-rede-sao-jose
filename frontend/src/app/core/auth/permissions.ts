import { CATALOGO_ACESSOS } from './catalogo-acessos';
import { AuthUser } from './auth.models';
export function pode(user: AuthUser | null, codigo: string, pastoral?: number): boolean {
  if (!user || !user.conta_ativa) return false;
  if (user.raiz) return true;
  const c = user.permissoes.find((p) => p.codigo === codigo);
  const tipo = CATALOGO_ACESSOS.find((p) => p.codigo === codigo)?.alcance;
  return (
    !!c?.permitido &&
    !!tipo &&
    (tipo !== 'POR_PASTORAL' ||
      c.todas_pastorais ||
      (pastoral == null ? c.pastorais.length > 0 : c.pastorais.includes(pastoral)))
  );
}
export function pastoraisPermitidas(user: AuthUser | null, codigo: string): number[] | null {
  if (user?.raiz) return null;
  const c = user?.permissoes.find((p) => p.codigo === codigo && p.permitido);
  return c?.todas_pastorais ? null : (c?.pastorais ?? []);
}
// Espelha pastorais_para_escolha do backend; null = todas.
export function pastoraisParaEscolha(user: AuthUser | null): number[] | null {
  if (!user || !user.conta_ativa) return [];
  if (user.raiz) return null;
  const ids = new Set<number>();
  for (const c of user.permissoes) {
    const tipo = CATALOGO_ACESSOS.find((p) => p.codigo === c.codigo)?.alcance;
    if (!c.permitido || !tipo || tipo === 'SEM_PASTORAL') continue;
    if (tipo === 'GLOBAL' || c.todas_pastorais) return null;
    c.pastorais.forEach((id) => ids.add(id));
  }
  return [...ids];
}
// Constantes de capacidades mantêm pontos de consumo compartilhados, sem papéis de login.
export const ADMINISTRATIVE_ROLES = ['membros.consultar', 'escalas.consultar', 'painel.consultar'];
export const MEMBER_EDITOR_ROLES = ['membros.cadastrar', 'membros.editar'];
export const MANAGER_ROLES = ['calendario.consultar', 'escalas.publicar'];
export const PROFILE_MANAGER_ROLES = ['acessos.consultar', 'acessos.gerenciar'];
export const ADMIN_ROLES = [
  'liturgia.consultar',
  'liturgia.consultar_anos',
  'pastorais.consultar',
  'funcoes.consultar',
  'mensagens.consultar',
];
export const ROUTE_ROLES: Readonly<Record<string, readonly string[]>> = {
  '/dashboard': ['painel.consultar'],
  '/membros': ['membros.consultar'],
  '/escalas': ['escalas.consultar'],
  '/missas': ['missas.consultar'],
  '/calendario': ['missas.consultar'],
  '/homologacao': ['membros.homologar'],
  '/usuarios': ['acessos.consultar', 'acessos.gerenciar'],
  '/configuracoes': ADMIN_ROLES,
};
export function hasRole(user: AuthUser | null, capacidades?: readonly string[]): boolean {
  return (
    !!user && user.conta_ativa && (capacidades == null || capacidades.some((c) => pode(user, c)))
  );
}
export function canAccessRoute(route: string, user: AuthUser | null): boolean {
  if (route === '/sem-acesso') return hasRole(user);
  const codigos =
    route === '/membros/novo'
      ? ['membros.cadastrar']
      : /^\/membros\/[1-9]\d*\/editar$/.test(route)
        ? ['membros.editar']
        : /^\/membros\/[1-9]\d*$/.test(route)
          ? ['membros.consultar']
          : (ROUTE_ROLES[route] ?? []);
  return hasRole(user, codigos);
}
export function primeiraRota(user: AuthUser | null): string {
  return Object.keys(ROUTE_ROLES).find((r) => canAccessRoute(r, user)) ?? '/sem-acesso';
}
export function canSeeNavigation(
  item: { route: string; unavailable?: boolean },
  user: AuthUser | null,
) {
  return !item.unavailable && canAccessRoute(item.route, user);
}
export function safeReturnUrl(value: string | null, user: AuthUser | null): string {
  if (!value || !value.startsWith('/') || value.startsWith('//')) return primeiraRota(user);
  try {
    if (decodeURIComponent(value).includes('\\')) return primeiraRota(user);
    const url = new URL(value, document.baseURI);
    if (url.origin !== new URL(document.baseURI).origin || !canAccessRoute(url.pathname, user))
      return primeiraRota(user);
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return primeiraRota(user);
  }
}
