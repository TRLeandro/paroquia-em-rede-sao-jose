export type PerfilAdministrativo = 'ADMIN' | 'PADRE' | 'COORDENADOR';
export type PerfilAcesso = PerfilAdministrativo | 'MEMBRO';
export interface AuthUser {
  id: number;
  nome: string;
  email: string;
  perfil: PerfilAcesso;
  pastoral_id: number | null;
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
export function validUser(value: unknown): value is AuthUser {
  if (!value || typeof value !== 'object') return false;
  const user = value as AuthUser;
  return (
    Number.isInteger(user.id) &&
    user.id > 0 &&
    typeof user.nome === 'string' &&
    typeof user.email === 'string' &&
    ['ADMIN', 'PADRE', 'COORDENADOR', 'MEMBRO'].includes(user.perfil) &&
    (user.pastoral_id === null || Number.isInteger(user.pastoral_id))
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
