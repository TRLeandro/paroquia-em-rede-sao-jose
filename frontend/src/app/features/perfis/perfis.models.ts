import { AuthUser } from '../../core/auth/auth.models';
export interface UsuarioPerfil extends AuthUser {
  membro_id: number | null;
  status: string;
  data_nascimento: string;
  possui_pendencias: boolean;
}
export interface Pastoral {
  id: number;
  nome: string;
}
export interface AlterarPerfil {
  perfil: 'COORDENADOR' | 'MEMBRO';
  pastoral_id: number | null;
  motivo?: string;
  substituir_coordenador?: boolean;
  confirmar_sem_coordenador?: boolean;
}
export function isEligible(user: UsuarioPerfil, today = new Date()): boolean {
  if (
    user.perfil !== 'MEMBRO' ||
    user.status !== 'ATIVO' ||
    !user.membro_id ||
    !/^\d{4}-\d{2}-\d{2}$/.test(user.data_nascimento)
  )
    return false;
  const [year, month, day] = user.data_nascimento.split('-').map(Number);
  const birth = new Date(year, month - 1, day);
  if (birth.getFullYear() !== year || birth.getMonth() !== month - 1 || birth.getDate() !== day)
    return false;
  const beforeBirthday =
    today.getMonth() + 1 < month || (today.getMonth() + 1 === month && today.getDate() < day);
  return today.getFullYear() - year - Number(beforeBirthday) >= 18;
}
