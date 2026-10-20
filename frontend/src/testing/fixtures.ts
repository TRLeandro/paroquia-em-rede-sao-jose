export const SENHA = 'Senha-Forte-2026';
export const pastorais = [
  { id: 1, nome: 'Coroinhas' },
  { id: 2, nome: 'Acólitos' },
];
export const usuarios = [
  {
    id: 1,
    membro_id: null,
    nome: 'Pe. Antônio',
    email: 'padre@paroquia.org',
    perfil: 'PADRE',
    pastoral_id: null,
    status: 'ATIVO',
    data_nascimento: '1975-01-01',
    possui_pendencias: false,
  },
  {
    id: 2,
    membro_id: null,
    nome: 'Suporte UNITINS',
    email: 'admin@paroquia.org',
    perfil: 'ADMIN',
    pastoral_id: null,
    status: 'ATIVO',
    data_nascimento: '1990-01-01',
    possui_pendencias: false,
  },
  {
    id: 3,
    membro_id: 103,
    nome: 'Mateus Viana',
    email: 'coord@paroquia.org',
    perfil: 'COORDENADOR',
    pastoral_id: 1,
    status: 'ATIVO',
    data_nascimento: '1995-03-10',
    possui_pendencias: true,
  },
  {
    id: 4,
    membro_id: 104,
    nome: 'Maria Silva',
    email: 'maria@paroquia.org',
    perfil: 'MEMBRO',
    pastoral_id: 2,
    status: 'ATIVO',
    data_nascimento: '2000-05-15',
    possui_pendencias: false,
  },
  {
    id: 5,
    membro_id: 105,
    nome: 'Pedro Santos',
    email: 'pedro@paroquia.org',
    perfil: 'MEMBRO',
    pastoral_id: 1,
    status: 'ATIVO',
    data_nascimento: '2015-05-15',
    possui_pendencias: false,
  },
  {
    id: 6,
    membro_id: 106,
    nome: 'Ana Souza',
    email: 'ana@paroquia.org',
    perfil: 'MEMBRO',
    pastoral_id: 1,
    status: 'INATIVO',
    data_nascimento: '1990-05-15',
    possui_pendencias: false,
  },
] as const;

export function token(exp = Math.floor(Date.now() / 1000) + 900, id = 1, kind = 'access'): string {
  return `${btoa(JSON.stringify({ alg: 'none', typ: 'JWT' }))}.${btoa(JSON.stringify({ exp, user_id: id, token_type: kind }))}.mock`;
}
