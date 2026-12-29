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
  whatsapp_modo?: 'manual' | 'automatico';
}
export interface AuthResponse {
  user: AuthUser;
}
/** Login com segundo fator: a senha confere e o código foi enviado por e-mail. */
export interface MfaChallenge {
  mfa_required: true;
  desafio: string;
  email: string;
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
}
export interface RefreshResponse {
  detail: string;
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
    (u.whatsapp_modo === undefined ||
      u.whatsapp_modo === 'manual' ||
      u.whatsapp_modo === 'automatico') &&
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
