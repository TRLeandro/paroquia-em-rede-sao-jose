export type StatusAprovacao = 'PENDENTE' | 'APROVADO' | 'RECUSADO';

export interface ResponsavelLegal {
  nome: string;
  telefone: string;
  data_nascimento: string;
}

export interface MembroDTO {
  id?: number;
  nome: string;
  data_nascimento: string | null;
  telefone?: string;
  pastoral_id: number;
  responsavel?: ResponsavelLegal | null;
  data_consentimento_lgpd?: string | null;
  status_aprovacao?: StatusAprovacao;
  ativo?: boolean;
  anonimizar_em?: string | null;
  anonimizado?: boolean;
  /** Funções que o membro sabe exercer (ids de FuncaoPastoral da pastoral dele). */
  habilidades?: number[];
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
  idade: number | null;
  telefone: string;
  pastoral: string;
  status_aprovacao: StatusAprovacao;
  ativo: boolean;
  responsavel: Pick<ResponsavelLegal, 'nome' | 'telefone'> | null;
  anonimizar_em?: string | null;
  anonimizado?: boolean;
  /** Termo LGPD aceito: sem ele o membro não pode ser convocado. */
  lgpd_aceito?: boolean;
}

export type MembroEscrita = Pick<MembroDTO, 'nome' | 'telefone' | 'pastoral_id' | 'responsavel'> & {
  data_nascimento: string;
  pessoa_id?: number;
  pessoa_version?: number;
};
export interface PessoaParaMembro {
  id: number;
  nome_completo: string;
}
export interface PessoaParaMembroDetalhe extends PessoaParaMembro {
  data_nascimento: string | null;
  telefone: string;
  version: number;
}
export interface DecisaoMembro {
  id: number;
  status_aprovacao: StatusAprovacao;
}
export type ModoDesativacao = 'TEMPORARIO' | 'DESLIGAR' | 'REVOGAR';
export interface DesativacaoMembro {
  id: number;
  ativo: boolean;
  anonimizar_em?: string | null;
  anonimizado?: boolean;
}

// O catálogo associa o ID da pastoral ao nome recebido no resumo da API.
export type MembroItem = MembroResumo & {
  pastoral_id?: number;
};
export interface PastoralItem {
  id: number;
  nome: string;
  descricao?: string;
  /** Versão lida; enviada na edição para o servidor recusar (409) se outra pessoa alterou antes. */
  version?: number;
  /** Membros vinculados (impedem a exclusão). */
  total_membros?: number;
  /** Funções ativas cadastradas na pastoral. */
  total_funcoes?: number;
}
export interface EnviarAvisoPayload {
  mensagem: string;
}
export interface EnviarAvisoResponse {
  status: string;
  destinatario: string;
  enviado_para_responsavel: boolean;
  wa_url?: string;
}
