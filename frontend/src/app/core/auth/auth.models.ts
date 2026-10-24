export type PerfilAdministrativo = 'ADMINISTRADOR' | 'PAROCO' | 'COORDENADOR';
export interface AuthUser {
  id: number;
  nome_completo: string;
  email: string;
  perfis: PerfilAdministrativo[];
  pastoral_id: number | null;
  // Opcional para aceitar sessões e respostas de versões anteriores.
  pastoral_nome?: string | null;
}
export interface AuthResponse {
  access: string;
  refresh: string;
  user: AuthUser;
}
export interface Credentials {
  email: string;
  password: string;
}
export interface RefreshResponse {
  access: string;
  refresh?: string;
}
export interface DetailResponse {
  detail: string;
}
export interface PasswordDefinition {
  uid: string;
  token: string;
  password: string;
}
export function validUser(value: unknown): value is AuthUser {
  if (!value || typeof value !== 'object') return false;
  const user = value as AuthUser;
  return (
    Number.isInteger(user.id) &&
    user.id > 0 &&
    typeof user.nome_completo === 'string' &&
    typeof user.email === 'string' &&
    Array.isArray(user.perfis) &&
    user.perfis.length > 0 &&
    user.perfis.every((perfil) => ['ADMINISTRADOR', 'PAROCO', 'COORDENADOR'].includes(perfil)) &&
    (user.pastoral_id === null || Number.isInteger(user.pastoral_id)) &&
    (user.pastoral_nome == null || typeof user.pastoral_nome === 'string')
  );
}
export function tokenExpiry(token: string): number {
  try {
    const exp = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).exp;
    return typeof exp === 'number' && Number.isFinite(exp) ? exp * 1000 : 0;
  } catch {
    return 0;
  }
}
