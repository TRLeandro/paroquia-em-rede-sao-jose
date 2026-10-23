export type PastoralTipo = 'Pastoral dos Coroinhas' | 'Acólitos & Cerimoniários';

export type StatusAprovacao = 'PENDENTE' | 'APROVADO' | 'RECUSADO';

export type SituacaoMembro = 'ativo' | 'pendente' | 'inativo' | 'recusado';

export type PapelUsuario = 'Pároco' | 'Coordenador' | 'Administrador';

export interface ResponsavelLegal {
  nome: string;
  telefone: string;
  dataNascimento?: string;
  data_nascimento?: string;
}

export interface TermoConsentimento {
  aceito: boolean;
  dataAceite?: string;
  nomeDocumento?: string;
  infoDocumento?: string;
  tamanhoDocumento?: string;
}

export interface Membro {
  id: string;
  nome: string;
  dataNascimento: string; // formato dd/mm/aaaa ou yyyy-mm-dd
  idade?: number;
  funcao?: string; // 'Coroinha' | 'Acólito' | 'Cerimoniário'
  pastoral: PastoralTipo;
  pastoral_id?: number;
  telefone: string;
  tempoServico?: string;
  codigo?: string; // ex: '#CR-008'
  situacao: SituacaoMembro;
  status_aprovacao?: StatusAprovacao;
  ativo?: boolean;
  responsavel?: ResponsavelLegal;
  termoConsentimento?: TermoConsentimento;
  dataCadastro?: string;
  cadastradoPor?: string;
  motivoRecusa?: string;
  motivoInativacao?: string;
  formacaoConcluida?: string;
}

export interface MembroDTO {
  id?: number;
  nome: string;
  data_nascimento: string;
  telefone?: string;
  pastoral_id: number;
  responsavel?: { nome: string; telefone: string; data_nascimento: string };
  data_consentimento_lgpd?: string | null;
  status_aprovacao?: StatusAprovacao;
  ativo?: boolean;
}
