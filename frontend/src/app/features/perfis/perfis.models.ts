import { AuthUser, PerfilAdministrativo } from '../../core/auth/auth.models';

// id identifica Pessoa; usuario.id identifica a conta e nunca é usado no PATCH.
export interface PessoaPerfil {
  id: number;
  nome_completo: string;
  ativo: boolean;
  usuario: AuthUser | null;
}
export interface Pastoral {
  id: number;
  nome: string;
}
export type AlterarPerfil =
  { acao: 'PROMOVER'; pastoral_id: number; email?: string } | { acao: 'REBAIXAR' };
export interface PerfilAlterado {
  id: number;
  nome_completo: string;
  perfis: PerfilAdministrativo[];
  pastoral_id: number | null;
}
export function isCoordinator(pessoa: PessoaPerfil): boolean {
  return pessoa.usuario?.perfis.includes('COORDENADOR') ?? false;
}
export function isEligible(pessoa: PessoaPerfil): boolean {
  // Admin só opera o sistema e o Pároco não vira Coordenador: nenhum dos dois é promovível.
  return (
    pessoa.ativo &&
    !isCoordinator(pessoa) &&
    !(pessoa.usuario?.perfis.includes('ADMINISTRADOR') ?? false) &&
    !(pessoa.usuario?.perfis.includes('PAROCO') ?? false)
  );
}
export function isLastCoordinator(pessoa: PessoaPerfil, pessoas: PessoaPerfil[]): boolean {
  const pastoralId = pessoa.usuario?.pastoral_id;
  return (
    pessoa.ativo &&
    isCoordinator(pessoa) &&
    pastoralId != null &&
    !pessoas.some(
      (candidate) =>
        candidate.id !== pessoa.id &&
        candidate.ativo &&
        isCoordinator(candidate) &&
        candidate.usuario?.pastoral_id === pastoralId,
    )
  );
}
