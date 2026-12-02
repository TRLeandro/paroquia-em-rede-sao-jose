export type PdfModelo = 'padrao' | 'grade_pastorais';

export interface InstituicaoConfig {
  sistema_nome: string;
  nome_curto: string;
  nome_completo: string;
  secretaria_label: string;
  secretaria_contato: string;
  lgpd_armazenamento_texto: string;
  cor_primaria: string;
  pdf_modelo: PdfModelo;
  tem_logo: boolean;
  logo_url: string;
  usa_comunidades: boolean;
  version: number;
}

export interface InstituicaoPatchPayload {
  sistema_nome?: string;
  nome_curto?: string;
  nome_completo?: string;
  secretaria_label?: string;
  secretaria_contato?: string;
  lgpd_armazenamento_texto?: string;
  cor_primaria?: string;
  pdf_modelo?: PdfModelo;
  version: number;
}

export interface Comunidade {
  id: number;
  nome: string;
  sigla: string;
  ativa: boolean;
  version?: number;
  total_missas?: number;
}

export interface ComunidadeEscolha {
  id: number;
  nome: string;
  sigla: string;
}

export interface ComunidadePayload {
  nome: string;
  sigla: string;
  ativa: boolean;
  version?: number;
}

export interface PaletaInstitucional {
  cor: string;
  nome: string;
}

export const COR_PRIMARIA_PADRAO = '#16305A';

export const PALETAS_INSTITUCIONAIS: readonly PaletaInstitucional[] = [
  { cor: '#16305A', nome: 'Marinho padrão' },
  { cor: '#1B4332', nome: 'Verde' },
  { cor: '#581C3C', nome: 'Vinho' },
  { cor: '#3B2866', nome: 'Roxo' },
  { cor: '#1E293B', nome: 'Ardósia' },
] as const;

export const INSTITUICAO_PADRAO: InstituicaoConfig = {
  sistema_nome: 'Paróquia em Rede',
  nome_curto: 'Santuário N. Sra. de Fátima',
  nome_completo: 'Santuário Nossa Senhora de Fátima',
  secretaria_label: 'secretaria do Santuário',
  secretaria_contato: '(63) 3218-8500',
  lgpd_armazenamento_texto:
    'Em servidores da Microsoft nos Estados Unidos. São apagados em até 90 dias depois que você sai da pastoral ou revoga o aceite.',
  cor_primaria: COR_PRIMARIA_PADRAO,
  pdf_modelo: 'padrao',
  tem_logo: false,
  logo_url: '',
  usa_comunidades: false,
  version: 0,
};
