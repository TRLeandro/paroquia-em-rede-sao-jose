import { AuthUser, PerfilAdministrativo } from './auth.models';
export const ADMINISTRATIVE_ROLES: readonly PerfilAdministrativo[] = [
  'PAROCO',
  'ADMINISTRADOR',
  'COORDENADOR',
];
export const MEMBER_EDITOR_ROLES: readonly PerfilAdministrativo[] = [
  'PAROCO',
  'ADMINISTRADOR',
  'COORDENADOR',
];
export const MANAGER_ROLES: readonly PerfilAdministrativo[] = ['PAROCO', 'ADMINISTRADOR'];
export const PROFILE_MANAGER_ROLES: readonly PerfilAdministrativo[] = MANAGER_ROLES;
export const ADMIN_ROLES: readonly PerfilAdministrativo[] = ['ADMINISTRADOR'];
export const ROUTE_ROLES: Readonly<Record<string, readonly PerfilAdministrativo[]>> = {
  '/dashboard': ADMINISTRATIVE_ROLES,
  '/membros': ADMINISTRATIVE_ROLES,
  '/escalas': ADMINISTRATIVE_ROLES,
  '/calendario': MANAGER_ROLES,
  '/missas': MANAGER_ROLES,
  '/configuracoes': ADMIN_ROLES,
  '/homologacao': MANAGER_ROLES,
  '/missa-ultima-hora': MANAGER_ROLES,
  '/perfis': PROFILE_MANAGER_ROLES,
};
export function hasRole(
  user: AuthUser | null,
  roles: readonly string[] = ADMINISTRATIVE_ROLES,
): boolean {
  return !!user && user.perfis.some((perfil) => roles.includes(perfil));
}
export function canAccessRoute(route: string, user: AuthUser | null): boolean {
  const roles = /^\/missa-ultima-hora\/[1-9]\d*$/.test(route)
    ? MANAGER_ROLES
    : /^\/membros\/(?:novo|[1-9]\d*\/editar)$/.test(route)
      ? MEMBER_EDITOR_ROLES
      : /^\/membros\/[1-9]\d*$/.test(route)
        ? ADMINISTRATIVE_ROLES
        : (ROUTE_ROLES[route] ?? []);
  return hasRole(user, roles);
}
export function safeReturnUrl(value: string | null, user: AuthUser | null): string {
  if (!value || !value.startsWith('/') || value.startsWith('//')) return '/dashboard';
  try {
    if (decodeURIComponent(value).includes('\\')) return '/dashboard';
    const url = new URL(value, document.baseURI);
    if (url.origin !== new URL(document.baseURI).origin || !canAccessRoute(url.pathname, user))
      return '/dashboard';
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return '/dashboard';
  }
}

export function canSeeNavigation(
  item: { route: string; unavailable?: boolean },
  user: AuthUser | null,
): boolean {
  return hasRole(user, ROUTE_ROLES[item.route] ?? (item.unavailable ? ADMINISTRATIVE_ROLES : []));
}
