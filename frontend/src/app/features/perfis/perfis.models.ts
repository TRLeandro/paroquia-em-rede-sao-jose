import { AuthUser } from '../../core/auth/auth.models';

// id identifica Pessoa; usuario.id identifica a conta e nunca é usado no PATCH.
export interface PessoaPerfil {
  data_nascimento?: string;
  telefone?: string;
  version?: number;
  id: number;
  nome_completo: string;
  ativo: boolean;
  usuario: AuthUser | null;
}
export interface Pastoral {
  id: number;
  nome: string;
}
