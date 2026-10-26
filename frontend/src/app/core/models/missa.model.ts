// Contrato de GET /api/missas/ (docs/sprints/sprint-2.md, #S2-BE-02).
export interface MissaResumo {
  id: number;
  data_hora: string;
  titulo: string;
  is_solene: boolean;
  vagas: { coroinhas: number; acolitos: number };
  total_escalados: number;
  esporadica?: boolean;
}

export interface MissaEscrita {
  calendario_id: number;
  data_hora: string;
  titulo: string;
  is_solene: boolean;
  esporadica: boolean;
  vagas_coroinhas: number;
  vagas_acolitos: number;
}
export interface MissaCriada {
  id: number;
  titulo: string;
  esporadica: boolean;
}
// Modelo de tela: o backend ainda não define detalhe, candidatos ou metadados de escala.
export interface MissaDetalhe extends MissaEscrita {
  id: number;
  escalados: { membro_id: number; pastoral: PastoralMissa }[];
  escala_publicada: boolean;
}
export type PastoralMissa = 'coroinhas' | 'acolitos';
export interface ContextoCandidatos {
  data_hora: string;
  missa_id?: number;
}
export interface CandidatoMissa {
  membro_id: number;
  nome: string;
  pastoral: PastoralMissa;
  servicos_mes: number;
  contato_responsavel: boolean;
  elegivel: boolean;
  impedimento: string;
}
export interface ConvocacaoEscrita {
  membros_ids: number[];
  mensagem_personalizada: string;
}
export interface ResultadoConvocacao {
  mensagem: string;
  convocados: { membro_id: number; nome: string; status_envio: string }[];
}
export interface CapacidadesMissa {
  gestao: boolean;
  detalhe: boolean;
  candidatos: boolean;
  convocacao: boolean;
}

export interface FiltroMissas {
  data_inicio: string;
  data_fim: string;
  calendario_id?: number;
}
