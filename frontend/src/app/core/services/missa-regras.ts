import { MissaEscrita } from '../models/missa.model';

// A paróquia usa UTC-3, como as fixtures e a configuração TIME_ZONE do projeto.
export function instanteMissa(data: string, hora: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(hora)) return null;
  const dia = new Date(`${data}T12:00:00Z`);
  if (!Number.isFinite(dia.getTime()) || dia.toISOString().slice(0, 10) !== data) return null;
  return `${data}T${hora}:00-03:00`;
}

export function validarMissa(d: MissaEscrita, agora = Date.now()): Record<string, string> {
  const erros: Record<string, string> = {};
  if (!d.titulo.trim() || d.titulo.trim().length > 150)
    erros['titulo'] = 'Informe um título de até 150 caracteres.';
  const instante = new Date(d.data_hora).getTime();
  if (
    !instanteMissa(d.data_hora.slice(0, 10), d.data_hora.slice(11, 16)) ||
    !Number.isFinite(instante) ||
    instante <= agora
  )
    erros['data_hora'] = 'Informe uma data e um horário válidos no futuro.';
  for (const campo of ['vagas_coroinhas', 'vagas_acolitos'] as const) {
    if (!Number.isSafeInteger(d[campo]) || d[campo] < 0)
      erros[campo] = 'Informe uma quantidade inteira não negativa.';
  }
  if (d.vagas_coroinhas + d.vagas_acolitos === 0)
    erros['vagas_coroinhas'] = 'Informe pelo menos uma vaga no total.';
  if (!Number.isSafeInteger(d.calendario_id) || d.calendario_id < 1)
    erros['calendario_id'] = 'Abra o calendário deste mês na gestão mensal antes de cadastrar.';
  return erros;
}
