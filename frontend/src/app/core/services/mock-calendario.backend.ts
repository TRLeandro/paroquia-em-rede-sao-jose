import { inject, Injectable } from '@angular/core';
import { defer, of } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { hasRole, MANAGER_ROLES } from '../auth/permissions';
import { mockError } from '../auth/mock-auth.api';
import {
  CelebracaoDTO,
  CelebracaoEscrita,
  CalendarioEscrita,
  CalendarioLiturgicoDTO,
} from '../models/calendario.model';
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
      status: 'RASCUNHO',
      criado_por: 'Coordenador Teste',
      aprovado_por: null,
      aprovado_em: null,
      total_missas: 28,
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
  readonly suportaCelebracoes = true;
  private celebracoes: CelebracaoDTO[] = this.criarFixtures();
  private criarFixtures(): CelebracaoDTO[] {
    const itens: CelebracaoDTO[] = [];
    for (const c of this.calendarios.filter((c) => c.mes !== 11)) {
      const dias = new Date(c.ano, c.mes, 0).getDate();
      for (let dia = 1; dia <= dias; dia++) {
        const dow = new Date(c.ano, c.mes - 1, dia).getDay();
        const especial = c.mes === 10 && (dia === 12 || dia === 13);
        const horas = especial
          ? dia === 12
            ? ['10:00', '19:00']
            : ['19:30']
          : dow === 0
            ? ['08:00', '19:00']
            : dow === 6
              ? ['18:00']
              : [2, 3, 4].includes(dow)
                ? ['19:30']
                : [];
        for (const horario of horas)
          itens.push({
            id: itens.length + 1,
            calendario_id: c.id,
            data: `${c.ano}-${String(c.mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`,
            horario,
            titulo: especial
              ? dia === 12
                ? 'N. Sra. Aparecida'
                : 'N. Sra. de Fátima · 13 de outubro'
              : dow === 0
                ? 'Missa Dominical'
                : dow === 6
                  ? 'Vigília Dominical'
                  : 'Missa Semanal',
            cor: especial ? 'Branco' : 'Verde',
            servidores: especial ? (dia === 12 ? 6 : 8) : [0, 6].includes(dow) ? 4 : 2,
            categoria: especial
              ? 'Solenidade'
              : dow === 0
                ? 'Missa Dominical'
                : dow === 6
                  ? 'Vigília Dominical'
                  : 'Missa Semanal',
            coroinhas: true,
            acolitos: true,
          });
      }
      c.total_missas = itens.filter((i) => i.calendario_id === c.id).length;
    }
    return itens;
  }
  listarCelebracoes(id: number) {
    return defer(() => {
      this.authorize();
      this.find(id);
      return of(structuredClone(this.celebracoes.filter((c) => c.calendario_id === id)));
    });
  }
  salvarCelebracao(calendarioId: number, dados: CelebracaoEscrita, id?: number) {
    return defer(() => {
      this.authorize();
      const c = this.find(calendarioId);
      if (c.status !== 'RASCUNHO')
        mockError(400, 'Somente calendários em elaboração podem ser editados.');
      const data = new Date(`${dados.data}T12:00:00`);
      if (
        !dados.titulo.trim() ||
        !Number.isInteger(dados.servidores) ||
        dados.servidores < 1 ||
        (!dados.coroinhas && !dados.acolitos) ||
        !/^([01]\d|2[0-3]):[0-5]\d$/.test(dados.horario) ||
        Number.isNaN(data.getTime()) ||
        data.getFullYear() !== c.ano ||
        data.getMonth() + 1 !== c.mes ||
        data.getDate() !== Number(dados.data.slice(-2))
      )
        mockError(400, 'Confira os dados da celebração e o mês selecionado.');
      const index = this.celebracoes.findIndex(
        (x) => x.id === id && x.calendario_id === calendarioId,
      );
      if (id !== undefined && index < 0) mockError(404, 'Celebração não encontrada.');
      const item: CelebracaoDTO = {
        ...dados,
        titulo: dados.titulo.trim(),
        calendario_id: calendarioId,
        id: id ?? Math.max(0, ...this.celebracoes.map((x) => x.id)) + 1,
      };
      if (index < 0) this.celebracoes.push(item);
      else this.celebracoes[index] = item;
      c.total_missas = this.celebracoes.filter((x) => x.calendario_id === calendarioId).length;
      return of(structuredClone(item));
    });
  }
  excluirCelebracao(calendarioId: number, id: number) {
    return defer(() => {
      this.authorize();
      const c = this.find(calendarioId);
      if (c.status !== 'RASCUNHO')
        mockError(400, 'Somente calendários em elaboração podem ser editados.');
      const index = this.celebracoes.findIndex(
        (x) => x.id === id && x.calendario_id === calendarioId,
      );
      if (index < 0) mockError(404, 'Celebração não encontrada.');
      this.celebracoes.splice(index, 1);
      c.total_missas = this.celebracoes.filter((x) => x.calendario_id === calendarioId).length;
      return of(undefined);
    });
  }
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
