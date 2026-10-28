import { AuthUser } from './auth.models';
import { PessoaPerfil } from '../../features/perfis/perfis.models';
export const SENHA = 'Senha-Forte-2026';
export const pastorais = [
  { id: 1, nome: 'Coroinhas' },
  { id: 2, nome: 'Acólitos' },
  { id: 3, nome: 'Cerimoniários' },
];
export const usuarios: AuthUser[] = [
  {
    id: 1,
    nome_completo: 'Pe. Antônio',
    email: 'padre@paroquia.org',
    perfis: ['PAROCO'],
    pastoral_id: null,
    pastoral_nome: null,
  },
  {
    id: 2,
    nome_completo: 'Suporte UNITINS',
    email: 'admin@paroquia.org',
    perfis: ['ADMINISTRADOR'],
    pastoral_id: null,
    pastoral_nome: null,
  },
  {
    id: 3,
    nome_completo: 'Mateus Viana',
    email: 'coord@paroquia.org',
    perfis: ['COORDENADOR'],
    pastoral_id: 1,
    pastoral_nome: 'Coroinhas',
  },
];
export const pessoas: PessoaPerfil[] = [
  ...usuarios.map((usuario) => ({
    id: 100 + usuario.id,
    nome_completo: usuario.nome_completo,
    ativo: true,
    usuario,
  })),
  { id: 104, nome_completo: 'Maria Silva', ativo: true, usuario: null },
  { id: 105, nome_completo: 'Pedro Santos', ativo: true, usuario: null },
  { id: 106, nome_completo: 'Ana Souza', ativo: false, usuario: null },
];
export function token(exp = Math.floor(Date.now() / 1000) + 900, id = 1, kind = 'access'): string {
  return `${btoa(JSON.stringify({ alg: 'none', typ: 'JWT' }))}.${btoa(JSON.stringify({ exp, user_id: id, token_type: kind }))}.mock`;
}
