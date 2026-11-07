export interface Concessao {
  codigo: string;
  permitido: boolean;
  todas_pastorais: boolean;
  pastorais: number[];
}
export interface AuthUser {
  id: number;
  pessoa_id?: number;
  nome_completo: string;
  email: string;
  raiz: boolean;
  conta_ativa: boolean;
  permissoes: Concessao[];
  precisa_aceitar_lgpd?: boolean;
}
export interface AuthResponse {
  access: string;
  refresh: string;
  user: AuthUser;
  /** Token que dispensa o código neste navegador; só vem quando a pessoa pediu para lembrar. */
  dispositivo?: string;
}
/** Login com segundo fator: a senha confere e o código foi enviado por e-mail. */
export interface MfaChallenge {
  mfa_required: true;
  desafio: string;
  email: string;
  /** Segundos até poder pedir outro código. */
  reenvio_em_segundos?: number;
  /** Horas em que o navegador lembrado dispensa o código; 0 quando desativado. */
  lembrar_horas?: number;
}
export interface ReenvioCodigo {
  detail: string;
  email: string;
  reenvio_em_segundos: number;
  reenvios_restantes: number;
}
export function isMfaChallenge(value: unknown): value is MfaChallenge {
  return !!value && typeof value === 'object' && (value as MfaChallenge).mfa_required === true;
}
export interface Credentials {
  email: string;
  password: string;
  dispositivo?: string;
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
  const u = value as AuthUser;
  return (
    Number.isInteger(u.id) &&
    u.id > 0 &&
    typeof u.nome_completo === 'string' &&
    typeof u.email === 'string' &&
    typeof u.raiz === 'boolean' &&
    u.conta_ativa === true &&
    Array.isArray(u.permissoes) &&
    u.permissoes.every(
      (p) =>
        typeof p.codigo === 'string' &&
        typeof p.permitido === 'boolean' &&
        typeof p.todas_pastorais === 'boolean' &&
        Array.isArray(p.pastorais) &&
        p.pastorais.every((id) => Number.isInteger(id) && id > 0),
    )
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
