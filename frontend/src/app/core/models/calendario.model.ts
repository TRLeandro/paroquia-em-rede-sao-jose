export type StatusCalendario = 'RASCUNHO' | 'PENDENTE_APROVACAO' | 'PUBLICADO' | 'CANCELADO';
export interface CalendarioLiturgicoDTO {
  id: number;
  ano: number;
  mes: number;
  descricao?: string;
  status: StatusCalendario;
  criado_por?: string | null;
  aprovado_por?: string | null;
  aprovado_em?: string | null;
  total_missas?: number;
}
export interface CalendarioEscrita {
  ano: number;
  mes: number;
  descricao: string;
}
export interface CalendarioHomologado {
  id: number;
  status: StatusCalendario;
  aprovado_por: string | null;
  aprovado_em: string | null;
}
export interface CalendarioSubmetido {
  id: number;
  status: StatusCalendario;
}

export interface CelebracaoEscrita {
  data: string;
  horario: string;
  titulo: string;
  cor: string;
  servidores: number;
  categoria: string;
  coroinhas: boolean;
  acolitos: boolean;
}
export interface CelebracaoDTO extends CelebracaoEscrita {
  id: number;
  calendario_id: number;
}
