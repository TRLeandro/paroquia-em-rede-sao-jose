import { inject, Injectable } from '@angular/core';
import { defer, of } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { hasRole, MANAGER_ROLES } from '../auth/permissions';
import { mockError } from '../auth/mock-auth.api';
import { CalendarioEscrita, CalendarioLiturgicoDTO } from '../models/calendario.model';
import { CalendarioBackend } from './calendario-backend';

// Fixtures fictícias, importadas somente pelo provider explícito de mock/testes.
export function calendariosMock(): CalendarioLiturgicoDTO[] {
  return [
    {
      id: 1,
      ano: 2026,
      mes: 9,
      descricao: 'Mês da Bíblia',
      status: 'PUBLICADO',
      criado_por: 'Coordenador Teste',
      aprovado_por: 'Pároco Teste',
      aprovado_em: '2026-08-25T14:30:00Z',
      total_missas: 34,
    },
    {
      id: 2,
      ano: 2026,
      mes: 10,
      descricao: 'Mês missionário e do Rosário',
      status: 'PENDENTE_APROVACAO',
      criado_por: 'Coordenador Teste',
      aprovado_por: null,
      aprovado_em: null,
      total_missas: 36,
    },
    {
      id: 3,
      ano: 2026,
      mes: 11,
      descricao: 'Finados e Solenidade de Cristo Rei',
      status: 'RASCUNHO',
      criado_por: 'Coordenador Teste',
      aprovado_por: null,
      aprovado_em: null,
      total_missas: 0,
    },
  ];
}
@Injectable({ providedIn: 'root' })
export class MockCalendarioBackend implements CalendarioBackend {
  private readonly auth = inject(AuthService);
  private calendarios = calendariosMock();
  readonly suportaSubmissao = true;
  private authorize(manager = false) {
    const user = this.auth.currentUser();
    if (!hasRole(user, manager ? MANAGER_ROLES : undefined)) mockError(403, 'Sem permissão.');
    return user!;
  }
  private find(id: number) {
    const c = this.calendarios.find((c) => c.id === id);
    return c ?? mockError(404, 'Calendário não encontrado.');
  }
  listar(ano: number) {
    return defer(() => {
      this.authorize();
      return of(structuredClone(this.calendarios.filter((c) => c.ano === ano)));
    });
  }
  criar(dados: CalendarioEscrita) {
    return defer(() => {
      const user = this.authorize();
      if (!Number.isInteger(dados.ano) || !(dados.mes >= 1 && dados.mes <= 12))
        mockError(400, 'Informe um mês válido entre 1 e 12.');
      if (this.calendarios.some((c) => c.ano === dados.ano && c.mes === dados.mes))
        mockError(400, 'Já existe um calendário para este mês/ano.');
      const novo: CalendarioLiturgicoDTO = {
        id: Math.max(0, ...this.calendarios.map((c) => c.id)) + 1,
        ano: dados.ano,
        mes: dados.mes,
        descricao: dados.descricao,
        status: 'RASCUNHO',
        criado_por: user.nome_completo,
        aprovado_por: null,
        aprovado_em: null,
        total_missas: 0,
      };
      this.calendarios.push(novo);
      return of(structuredClone(novo));
    });
  }
  submeter(id: number) {
    return defer(() => {
      this.authorize();
      const c = this.find(id);
      if (c.status !== 'RASCUNHO') mockError(400, 'Somente rascunhos podem ser submetidos.');
      c.status = 'PENDENTE_APROVACAO';
      return of({ id: c.id, status: c.status });
    });
  }
  homologar(id: number) {
    return defer(() => {
      const user = this.authorize(true);
      const c = this.find(id);
      if (c.status === 'CANCELADO') mockError(400, 'Calendário cancelado não pode ser homologado.');
      if (c.status !== 'PUBLICADO') {
        c.status = 'PUBLICADO';
        c.aprovado_por = user.nome_completo;
        c.aprovado_em = new Date().toISOString();
      }
      return of({
        id: c.id,
        status: c.status,
        aprovado_por: c.aprovado_por ?? null,
        aprovado_em: c.aprovado_em ?? null,
      });
    });
  }
}
