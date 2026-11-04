export type CorLiturgica = 'VERDE' | 'BRANCO' | 'VERMELHO' | 'ROXO' | 'ROSA';
export type TipoMissa = 'DOMINICAL' | 'COMUM' | 'SOLENE';
export type StatusEscala =
  'RASCUNHO' | 'EM_COLETA' | 'EM_MONTAGEM' | 'AGUARDANDO_PAROCO' | 'PUBLICADA';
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
  /** Criada pela convocação de última hora (fora do calendário). Só leitura. */
  ultima_hora?: boolean;
}
export type MissaPayload = Omit<Missa, 'id' | 'ultima_hora'>;
export interface HorarioSemanal {
  id: number;
  dia_semana: number;
  hora: string;
  nome: string;
  cor_liturgica: CorLiturgica;
  tipo_missa: TipoMissa;
  vagas: Vaga[];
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
  version?: number;
  /** Escalas em que a função já foi usada; com uso, excluir só arquiva. */
  total_escalacoes?: number;
}
export interface MissaEscala extends Pick<Missa, 'id' | 'nome' | 'data' | 'tipo_missa' | 'vagas'> {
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
  missas: Pick<Missa, 'id' | 'nome' | 'data' | 'tipo_missa'>[];
  selecionadas: number[];
}
export interface Ciencia {
  membro_nome: string;
  missa: { nome: string; data: string };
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
