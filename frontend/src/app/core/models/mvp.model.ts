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
}
export type MissaPayload = Omit<Missa, 'id'>;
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
}
export interface MissaEscala extends Pick<Missa, 'id' | 'nome' | 'data' | 'tipo_missa' | 'vagas'> {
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
