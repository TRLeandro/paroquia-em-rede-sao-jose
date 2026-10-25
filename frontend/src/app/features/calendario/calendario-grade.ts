import { MissaResumo } from '../../core/models/missa.model';

// As missas são exibidas no fuso da paróquia (TIME_ZONE do backend), qualquer que seja o do navegador.
export const FUSO_PAROQUIA = 'America/Sao_Paulo';
export const DIAS_SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
export const MESES = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
];

export interface Mes {
  ano: number;
  mes: number;
}
export interface MissaVista extends MissaResumo {
  data: string;
  dia: number;
  diaSemana: number;
  hora: string;
  postos: number;
  pico: boolean;
}
export interface CelulaMes {
  data: string;
  dia: number | null;
  hoje: boolean;
  missas: MissaVista[];
}
export interface SemanaMes {
  titulo: string;
  intervalo: string;
  missas: MissaVista[];
}

const pad = (n: number) => String(n).padStart(2, '0');
const formatoLocal = new Intl.DateTimeFormat('en-CA', {
  timeZone: FUSO_PAROQUIA,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

export function dataLocal(instante: Date | string) {
  const p = Object.fromEntries(
    formatoLocal.formatToParts(new Date(instante)).map((x) => [x.type, x.value]),
  );
  return { data: `${p['year']}-${p['month']}-${p['day']}`, hora: `${p['hour']}:${p['minute']}` };
}
export function mesDe(data: string): Mes {
  return { ano: Number(data.slice(0, 4)), mes: Number(data.slice(5, 7)) };
}
export function somarMes({ ano, mes }: Mes, delta: number): Mes {
  const total = ano * 12 + mes - 1 + delta;
  return { ano: Math.floor(total / 12), mes: (total % 12) + 1 };
}
export function diasNoMes({ ano, mes }: Mes) {
  return new Date(Date.UTC(ano, mes, 0)).getUTCDate();
}
export function intervaloDoMes(m: Mes) {
  const prefixo = `${m.ano}-${pad(m.mes)}`;
  return { data_inicio: `${prefixo}-01`, data_fim: `${prefixo}-${pad(diasNoMes(m))}` };
}
export function postosDe(m: MissaResumo) {
  return m.vagas.coroinhas + m.vagas.acolitos;
}

// "Horário de pico": o(s) horário(s) que somam mais postos de servidores no mês.
// A issue não define o critério; esta é a regra provisória da tela.
export function prepararMissas(missas: MissaResumo[]): MissaVista[] {
  const vistas = missas.map((m) => {
    const { data, hora } = dataLocal(m.data_hora);
    const dia = Number(data.slice(8, 10));
    const diaSemana = new Date(`${data}T12:00:00Z`).getUTCDay();
    return { ...m, data, dia, diaSemana, hora, postos: postosDe(m), pico: false };
  });
  const porHora = new Map<string, number>();
  vistas.forEach((m) => porHora.set(m.hora, (porHora.get(m.hora) ?? 0) + m.postos));
  const maximo = Math.max(0, ...porHora.values());
  return vistas
    .map((m) => ({ ...m, pico: maximo > 0 && porHora.get(m.hora) === maximo }))
    .sort((a, b) => a.data_hora.localeCompare(b.data_hora) || a.id - b.id);
}

export function montarGrade(m: Mes, missas: MissaVista[], hoje: string): CelulaMes[] {
  const { data_inicio } = intervaloDoMes(m);
  const primeiro = new Date(`${data_inicio}T12:00:00Z`).getUTCDay();
  const dias = diasNoMes(m);
  const celulas: CelulaMes[] = Array.from({ length: primeiro }, (_, i) => ({
    data: `vazio-${i}`,
    dia: null,
    hoje: false,
    missas: [],
  }));
  for (let dia = 1; dia <= dias; dia++) {
    const data = `${data_inicio.slice(0, 8)}${pad(dia)}`;
    celulas.push({ data, dia, hoje: data === hoje, missas: missas.filter((x) => x.data === data) });
  }
  while (celulas.length % 7) {
    celulas.push({ data: `vazio-${celulas.length}`, dia: null, hoje: false, missas: [] });
  }
  return celulas;
}

export function agruparPorSemana(m: Mes, missas: MissaVista[]): SemanaMes[] {
  const primeiro = new Date(Date.UTC(m.ano, m.mes - 1, 1)).getUTCDay();
  const dias = diasNoMes(m);
  const nomeMes = MESES[m.mes - 1].slice(0, 3);
  const semanas: SemanaMes[] = [];
  for (let inicio = 1 - primeiro, n = 1; inicio <= dias; inicio += 7, n++) {
    const de = Math.max(1, inicio);
    const ate = Math.min(dias, inicio + 6);
    const doIntervalo = missas.filter((x) => x.dia >= de && x.dia <= ate);
    if (doIntervalo.length)
      semanas.push({
        titulo: `Semana ${n}`,
        intervalo: de === ate ? `${de} ${nomeMes}` : `${de}–${ate} ${nomeMes}`,
        missas: doIntervalo,
      });
  }
  return semanas;
}
