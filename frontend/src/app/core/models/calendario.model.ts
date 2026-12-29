export type CorLiturgica = 'VERDE' | 'BRANCO' | 'VERMELHO' | 'ROXO' | 'ROSA';
export type TipoMissa = 'DOMINICAL' | 'COMUM' | 'SOLENE' | 'OUTRA';
export const CATEGORIA_DO_TIPO: Record<TipoMissa, string> = {
  COMUM: 'Missa Semanal',
  DOMINICAL: 'Missa Dominical',
  SOLENE: 'Solenidade',
  OUTRA: 'Outras missas',
};
export function tipoDaCategoria(categoria: string): TipoMissa {
  const tipo = (Object.keys(CATEGORIA_DO_TIPO) as TipoMissa[]).find(
    (t) => CATEGORIA_DO_TIPO[t] === categoria,
  );
  return tipo ?? 'COMUM';
}
export type StatusEscala =
  'RASCUNHO' | 'EM_COLETA' | 'EM_MONTAGEM' | 'AGUARDANDO_APROVACAO' | 'PUBLICADA';
export interface Vaga {
  pastoral_id: number;
  pastoral_nome?: string;
  vagas: number;
}
export interface EscalaMes {
  id: number;
  ano: number;
  mes: number;
  status_calendario: 'EM_ELABORACAO' | 'HOMOLOGADO';
  status_escala: StatusEscala;
  inicio_coleta: string | null;
  fim_coleta: string | null;
}
export interface Missa {
  id: number;
  escala_mes: number;
  nome: string;
  data: string;
  cor_liturgica: CorLiturgica;
  tipo_missa: TipoMissa;
  vagas: Vaga[];
  comunidade_id?: number | null;
  comunidade_nome?: string | null;
  comunidade_sigla?: string | null;
  /** Criada pela convocação de última hora (fora do calendário). Só leitura. */
  ultima_hora?: boolean;
  /** Celebração do calendário litúrgico escolhida para a missa. */
  celebracao_id?: number | null;
}
export type MissaPayload = Omit<
  Missa,
  'id' | 'ultima_hora' | 'comunidade_nome' | 'comunidade_sigla'
>;
export interface HorarioSemanal {
  id: number;
  dia_semana: number;
  hora: string;
  nome: string;
  cor_liturgica: CorLiturgica;
  tipo_missa: TipoMissa;
  vagas: Vaga[];
  comunidade_id?: number | null;
  comunidade_nome?: string | null;
  comunidade_sigla?: string | null;
}
export interface Escalado {
  membro_id: number;
  nome: string;
  /** Só em missa de última hora: quando deu ciência (null = aguardando). */
  confirmado_em?: string | null;
  /** Só nos escalados: pastoral do servidor e função na missa (null = sem função). */
  pastoral_id?: number;
  funcao_id?: number | null;
  funcao?: string | null;
}
/** Vezes que o membro serviu em cada função (perfil do membro). */
export interface FuncaoExercida {
  funcao: string;
  servidas: number;
  agendadas: number;
  ultima: string | null;
  /** Próxima missa agendada nessa função (null = nenhuma). */
  proxima?: string | null;
}
/** Modelo de mensagem de WhatsApp editável pelo Administrador. */
export interface MensagemModelo {
  chave: string;
  titulo: string;
  descricao: string;
  variaveis: { nome: string; descricao: string }[];
  padrao: string;
  texto: string;
  alterada: boolean;
  exemplo: string;
}
/** Função que o servidor exerce na missa, cadastrada por pastoral pelo Administrador. */
export interface FuncaoPastoral {
  id: number;
  pastoral_id: number;
  pastoral_nome?: string;
  nome: string;
  /** Categorias de missa em que a função aparece (ex.: Naveta só em SOLENE). */
  tipos_missa?: TipoMissa[];
  version?: number;
  /** Escalas em que a função já foi usada; com uso, excluir só arquiva. */
  total_escalacoes?: number;
}
export interface MissaEscala extends Pick<
  Missa,
  | 'id'
  | 'nome'
  | 'data'
  | 'tipo_missa'
  | 'vagas'
  | 'comunidade_id'
  | 'comunidade_nome'
  | 'comunidade_sigla'
> {
  ultima_hora?: boolean;
  escalados: Escalado[];
  disponiveis: Escalado[];
  outros: Escalado[];
}
export interface Escala {
  status_escala: StatusEscala;
  missas: MissaEscala[];
}
export interface Disponibilidade {
  membro_nome: string;
  pastoral_nome: string;
  mes: number;
  ano: number;
  fim_coleta: string;
  missas: Pick<
    Missa,
    'id' | 'nome' | 'data' | 'tipo_missa' | 'comunidade_id' | 'comunidade_nome' | 'comunidade_sigla'
  >[];
  selecionadas: number[];
}
export interface Ciencia {
  membro_nome: string;
  missa: {
    nome: string;
    data: string;
    comunidade_id?: number | null;
    comunidade_nome?: string | null;
    comunidade_sigla?: string | null;
  };
  confirmado_em: string | null;
}
export interface CienciaMembro extends Escalado {
  confirmado_em: string | null;
}
export interface Dashboard {
  membros_por_pastoral: {
    pastoral_id?: number;
    pastoral_nome?: string;
    nome?: string;
    total?: number;
    quantidade?: number;
  }[];
  status_escala: StatusEscala | null;
  status_calendario: string | null;
  disponibilidades_respondidas: number;
  total_convocados: number;
  missas_com_vagas_abertas: number;
}

/** Grau litúrgico: S solenidade, F festa, M memória, m memória facultativa, '' dia comum. */
export type GrauLiturgico = 'S' | 'F' | 'M' | 'm' | '';
export interface CelebracaoLiturgica {
  id: number;
  /** AAAA-MM-DD */
  data: string;
  nome: string;
  cor_liturgica: CorLiturgica;
  grau: GrauLiturgico;
  tipo_missa: TipoMissa;
  /** Celebração que preenche as missas geradas naquele dia. */
  padrao: boolean;
}
export interface AnoLiturgico {
  ano: number;
  dias: number;
  celebracoes: number;
  dias_com_opcoes: number;
  importado_em: string | null;
}
export interface PreviaCalendario {
  eventos: number;
  ignorados: number;
  ano: number;
  dias: number;
  celebracoes: number;
  dias_com_opcoes: number;
  cores: Record<CorLiturgica, number>;
  ja_existe: boolean;
  /** Celebrações do ano que já estão em missas e serão mantidas. */
  mantidas: number;
}
export interface LinkManualBase {
  membro_id: number;
  nome: string;
  pastoral_id: number;
  pastoral_nome: string;
  menor: boolean;
  destinatario_nome: string;
  destinatario_telefone: string;
  para_responsavel: boolean;
  sem_telefone: boolean;
  link: string;
  mensagem: string;
  wa_url: string;
}
export interface LinkColetaItem extends LinkManualBase {
  respondeu: boolean;
}
export interface LinksColetaResponse {
  escala_mes_id: number;
  ano: number;
  mes: number;
  fim_coleta: string;
  membros: LinkColetaItem[];
}
export type LinkLgpdItem = LinkManualBase;
