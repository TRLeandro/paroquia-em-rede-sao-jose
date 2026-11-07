import { AuthUser } from '../../core/auth/auth.models';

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
