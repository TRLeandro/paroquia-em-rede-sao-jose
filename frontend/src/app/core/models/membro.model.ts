export type PastoralTipo = 'Pastoral dos Coroinhas' | 'Acólitos & Cerimoniários';

export type SituacaoMembro = 'ativo' | 'pendente' | 'inativo';

export type VinculoResponsavel = 'Mãe' | 'Pai' | 'Avô / Avó' | 'Tutor legal';

export type PapelUsuario = 'Pároco' | 'Coordenador' | 'Administrador';

export interface ResponsavelLegal {
  nome: string;
  vinculo: VinculoResponsavel;
  telefone: string;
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
  funcao: string; // 'Coroinha' | 'Acólito' | 'Cerimoniário'
  pastoral: PastoralTipo;
  telefone: string;
  tempoServico?: string;
  codigo?: string; // ex: '#CR-008'
  situacao: SituacaoMembro;
  responsavel?: ResponsavelLegal;
  termoConsentimento: TermoConsentimento;
  dataCadastro: string;
  cadastradoPor?: string;
  motivoRecusa?: string;
  motivoInativacao?: string;
  formacaoConcluida?: string;
}
