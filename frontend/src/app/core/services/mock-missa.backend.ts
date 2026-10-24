import { inject, Injectable } from '@angular/core';
import { defer, of } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { hasRole } from '../auth/permissions';
import { mockError } from '../auth/mock-auth.api';
import { FiltroMissas, MissaResumo } from '../models/missa.model';
import { MissaBackend } from './missa-backend';

type Celebracao = [hora: string, titulo: string, coroinhas: number, acolitos: number];
// Grade semanal fictícia (0 = domingo), no formato de GET /api/configuracoes-tipo-missa/.
const GRADE: Record<number, Celebracao[]> = {
  0: [
    ['08:00', 'Missa Dominical', 4, 2],
    ['19:00', 'Missa Dominical', 4, 2],
  ],
  2: [['19:30', 'Missa Semanal', 2, 1]],
  3: [['19:30', 'Missa Semanal', 2, 1]],
  4: [['19:30', 'Missa Semanal', 2, 1]],
  6: [['18:00', 'Vigília Dominical', 4, 2]],
};
// Solenidades fixas (MM-DD) que substituem a grade do dia.
const SOLENIDADES: Record<string, Celebracao[]> = {
  '10-12': [
    ['10:00', 'N. Sra. Aparecida', 4, 2],
    ['19:00', 'N. Sra. Aparecida', 4, 2],
  ],
  '10-13': [['19:30', 'N. Sra. de Fátima · 13 de outubro', 5, 3]],
  '11-01': [['19:00', 'Todos os Santos', 4, 2]],
  '11-02': [['19:30', 'Fiéis Defuntos', 4, 2]],
  '12-08': [['19:30', 'Imaculada Conceição', 4, 2]],
  '12-25': [
    ['00:00', 'Natal do Senhor · Missa da Noite', 5, 3],
    ['09:00', 'Natal do Senhor', 4, 2],
  ],
};
const pad = (n: number) => String(n).padStart(2, '0');

// Fixtures fictícias, importadas somente pelo provider explícito de mock/testes.
export function missasMock(inicio: string, fim: string): MissaResumo[] {
  const out: MissaResumo[] = [];
  const dia = new Date(`${inicio}T12:00:00Z`);
  const ultimo = new Date(`${fim}T12:00:00Z`);
  for (; dia <= ultimo; dia.setUTCDate(dia.getUTCDate() + 1)) {
    const data = `${dia.getUTCFullYear()}-${pad(dia.getUTCMonth() + 1)}-${pad(dia.getUTCDate())}`;
    const solenes = SOLENIDADES[data.slice(5)];
    (solenes ?? GRADE[dia.getUTCDay()] ?? []).forEach(([hora, titulo, coroinhas, acolitos], i) =>
      out.push({
        id: Number(data.replaceAll('-', '')) * 10 + i,
        // Horário de Brasília (TIME_ZONE do backend), sem horário de verão.
        data_hora: `${data}T${hora}:00-03:00`,
        titulo,
        is_solene: !!solenes,
        vagas: { coroinhas, acolitos },
        total_escalados: 0,
      }),
    );
  }
  return out;
}

@Injectable({ providedIn: 'root' })
export class MockMissaBackend implements MissaBackend {
  private readonly auth = inject(AuthService);
  listar(filtro: FiltroMissas) {
    return defer(() => {
      if (!hasRole(this.auth.currentUser())) mockError(403, 'Sem permissão.');
      return of(missasMock(filtro.data_inicio, filtro.data_fim));
    });
  }
}
