// Contrato de GET /api/missas/ (docs/sprints/sprint-2.md, #S2-BE-02).
export interface MissaResumo {
  id: number;
  data_hora: string;
  titulo: string;
  is_solene: boolean;
  vagas: { coroinhas: number; acolitos: number };
  total_escalados: number;
}

export interface FiltroMissas {
  data_inicio: string;
  data_fim: string;
  calendario_id?: number;
}
