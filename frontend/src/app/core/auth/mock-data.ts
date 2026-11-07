import { CATALOGO_ACESSOS } from './catalogo-acessos';
import { AuthUser } from './auth.models';
import { PessoaPerfil } from '../../features/perfis/perfis.models';
export const SENHA = 'Senha-Forte-2026';
export const pastorais = [
  { id: 1, nome: 'Coroinhas' },
  { id: 2, nome: 'Acólitos' },
];
export const usuarios: AuthUser[] = [
  {
    id: 1,
    nome_completo: 'Pe. Antônio',
    email: 'padre@paroquia.org',
    raiz: false,
    conta_ativa: true,
    permissoes: CATALOGO_ACESSOS.filter((p) => p.codigo !== 'coordenacoes.gerenciar').map((p) => ({
      codigo: p.codigo,
      permitido: true,
      todas_pastorais: p.alcance === 'POR_PASTORAL',
      pastorais: [],
    })),
  },
  {
    id: 2,
    nome_completo: 'Suporte UNITINS',
    email: 'admin@paroquia.org',
    raiz: true,
    conta_ativa: true,
    permissoes: [],
  },
  {
    id: 3,
    nome_completo: 'Mateus Viana',
    email: 'coord@paroquia.org',
    raiz: false,
    conta_ativa: true,
    // Perfil de exemplo de quem coordena uma pastoral: opera Coroinhas, mas não homologa
    // cadastros (eles ficam pendentes para quem tem essa permissão).
    permissoes: CATALOGO_ACESSOS.filter(
      (p) => p.alcance === 'POR_PASTORAL' && p.codigo !== 'membros.homologar',
    ).map((p) => ({
      codigo: p.codigo,
      permitido: true,
      todas_pastorais: false,
      pastorais: [1],
    })),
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
