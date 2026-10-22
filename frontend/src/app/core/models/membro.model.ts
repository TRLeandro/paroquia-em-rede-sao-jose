export type StatusAprovacao = 'PENDENTE' | 'APROVADO' | 'RECUSADO';

export interface ResponsavelResumo {
  nome: string;
  telefone: string;
}

export interface MembroItem {
  id: number;
  nome: string;
  idade: number | null;
  telefone: string;
  pastoral: string;
  pastoral_id?: number;
  status_aprovacao: StatusAprovacao;
  ativo: boolean;
  responsavel?: ResponsavelResumo | null;
  code?: string;
  funcao?: string;
  tempo?: string;
}

export interface PastoralItem {
  id: number;
  nome: string;
  descricao?: string;
}

export interface MembrosListResponse {
  count: number;
  results: MembroItem[];
}

export interface MembrosFilterParams {
  pastoral_id?: number | null;
  status_aprovacao?: StatusAprovacao | null;
  ativo?: boolean | null;
  search?: string | null;
}

export interface EnviarAvisoPayload {
  mensagem: string;
}

export interface EnviarAvisoResponse {
  status: string;
  destinatario: string;
  enviado_para_responsavel: boolean;
}
