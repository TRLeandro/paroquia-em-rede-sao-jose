import { MissaResumo } from '../../core/models/missa.model';
import {
  agruparPorSemana,
  dataLocal,
  intervaloDoMes,
  montarGrade,
  prepararMissas,
  somarMes,
} from './calendario-grade';

function missa(id: number, data_hora: string, coroinhas = 2, acolitos = 1): MissaResumo {
  return {
    id,
    data_hora,
    titulo: 'Missa',
    is_solene: false,
    vagas: { coroinhas, acolitos },
    total_escalados: 0,
  };
}

describe('calendario-grade', () => {
  it('exibe data e hora no fuso da paróquia, mesmo com resposta em UTC', () => {
    expect(dataLocal('2026-11-01T02:30:00Z')).toEqual({ data: '2026-10-31', hora: '23:30' });
    expect(dataLocal('2026-11-01T07:00:00-03:00')).toEqual({ data: '2026-11-01', hora: '07:00' });
  });

  it('navega entre meses atravessando a virada do ano', () => {
    expect(somarMes({ ano: 2026, mes: 12 }, 1)).toEqual({ ano: 2027, mes: 1 });
    expect(somarMes({ ano: 2026, mes: 1 }, -1)).toEqual({ ano: 2025, mes: 12 });
    expect(intervaloDoMes({ ano: 2028, mes: 2 })).toEqual({
      data_inicio: '2028-02-01',
      data_fim: '2028-02-29',
    });
  });

  it('monta a grade a partir do domingo com dias vazios antes e depois do mês', () => {
    // 1/10/2026 é quinta-feira.
    const celulas = montarGrade({ ano: 2026, mes: 10 }, [], '2026-10-20');
    expect(celulas.length % 7).toBe(0);
    expect(celulas.slice(0, 4).every((c) => c.dia === null)).toBe(true);
    expect(celulas[4].dia).toBe(1);
    expect(celulas.find((c) => c.hoje)?.dia).toBe(20);
    expect(celulas.filter((c) => c.dia !== null)).toHaveLength(31);
  });

  it('marca como pico o horário que soma mais postos no mês', () => {
    const vistas = prepararMissas([
      missa(1, '2026-10-04T19:00:00-03:00', 4, 2),
      missa(2, '2026-10-11T19:00:00-03:00', 4, 2),
      missa(3, '2026-10-04T08:00:00-03:00', 4, 2),
      missa(4, '2026-10-07T19:30:00-03:00', 2, 1),
    ]);
    expect(vistas.map((m) => m.id)).toEqual([3, 1, 4, 2]);
    expect(vistas.filter((m) => m.pico).map((m) => m.id)).toEqual([1, 2]);
    expect(vistas[0].postos).toBe(6);
  });

  it('agrupa a lista por semana, omitindo semanas sem celebração', () => {
    const vistas = prepararMissas([
      missa(1, '2026-10-01T19:30:00-03:00'),
      missa(2, '2026-10-20T19:30:00-03:00'),
    ]);
    const semanas = agruparPorSemana({ ano: 2026, mes: 10 }, vistas);
    expect(semanas.map((s) => [s.titulo, s.intervalo])).toEqual([
      ['Semana 1', '1–3 out'],
      ['Semana 4', '18–24 out'],
    ]);
  });
});
