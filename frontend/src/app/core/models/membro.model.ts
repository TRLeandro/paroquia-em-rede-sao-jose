export type StatusAprovacao = 'PENDENTE' | 'APROVADO' | 'RECUSADO';

export interface ResponsavelLegal {
  nome: string;
  telefone: string;
  data_nascimento: string;
}

export interface MembroDTO {
  id?: number;
  nome: string;
  data_nascimento: string;
  telefone?: string;
  pastoral_id: number;
  responsavel?: ResponsavelLegal | null;
  data_consentimento_lgpd?: string | null;
  status_aprovacao?: StatusAprovacao;
  ativo?: boolean;
}

// A API retorna a pastoral aninhada no detalhe, mas recebe pastoral_id na escrita.
export interface MembroDetalhe extends MembroDTO {
  id: number;
  pastoral: { id: number; nome: string };
}

// GET /membros/ retorna um resumo, sem nascimento nem ID da pastoral.
export interface MembroResumo {
  id: number;
  nome: string;
  idade: number;
  telefone: string;
  pastoral: string;
  status_aprovacao: StatusAprovacao;
  ativo: boolean;
  responsavel: Pick<ResponsavelLegal, 'nome' | 'telefone'> | null;
}

export type MembroEscrita = Pick<
  MembroDTO,
  'nome' | 'data_nascimento' | 'telefone' | 'pastoral_id' | 'responsavel'
>;
export interface DecisaoMembro {
  id: number;
  status_aprovacao: StatusAprovacao;
}
export interface DesativacaoMembro {
  id: number;
  ativo: boolean;
}
