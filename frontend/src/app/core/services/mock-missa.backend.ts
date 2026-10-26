import { inject, Injectable } from '@angular/core';
import { defer, forkJoin, map, of, switchMap } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { hasRole, MANAGER_ROLES } from '../auth/permissions';
import { mockError } from '../auth/mock-auth.api';
import {
  CandidatoMissa,
  ContextoCandidatos,
  ConvocacaoEscrita,
  FiltroMissas,
  MissaDetalhe,
  MissaEscrita,
  MissaResumo,
  PastoralMissa,
} from '../models/missa.model';
import { MockMembroBackend } from './mock-membro.backend';
import { CalendarioService } from './calendario.service';
import { validarMissa } from './missa-regras';
import { idade } from './membro-data';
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
  private readonly membros = inject(MockMembroBackend);
  private readonly calendarios = inject(CalendarioService);
  readonly simulado = true;
  readonly capacidades = { gestao: true, detalhe: true, candidatos: true, convocacao: true };
  private readonly registros = new Map<number, MissaDetalhe>();
  private readonly mesesGerados = new Set<string>();
  private proximoId = 1_000_000_000;

  private autorizar(gestao = true) {
    if (!hasRole(this.auth.currentUser(), gestao ? MANAGER_ROLES : undefined))
      mockError(403, 'Sem permissão para esta operação.');
  }
  private encontrar(id: number): MissaDetalhe {
    const missa = this.registros.get(id);
    if (!missa) return mockError(404, 'Missa não encontrada. Volte à consulta de missas.');
    return missa;
  }
  private resumo(m: MissaDetalhe): MissaResumo {
    return {
      id: m.id,
      titulo: m.titulo,
      data_hora: m.data_hora,
      is_solene: m.is_solene,
      esporadica: m.esporadica,
      vagas: { coroinhas: m.vagas_coroinhas, acolitos: m.vagas_acolitos },
      total_escalados: m.escalados.length,
    };
  }
  private inicializarPeriodo(filtro: FiltroMissas) {
    const anoInicio = Number(filtro.data_inicio.slice(0, 4));
    const anoFim = Number(filtro.data_fim.slice(0, 4));
    return forkJoin(
      Array.from({ length: anoFim - anoInicio + 1 }, (_, i) =>
        this.calendarios.listar(anoInicio + i),
      ),
    ).pipe(
      map((anos) => {
        const calendarios = anos.flat();
        // Gera cada mês apenas uma vez: uma exclusão não reaparece na próxima consulta.
        const cursor = new Date(`${filtro.data_inicio.slice(0, 7)}-01T12:00:00Z`);
        const fim = new Date(`${filtro.data_fim}T12:00:00Z`);
        for (; cursor <= fim; cursor.setUTCMonth(cursor.getUTCMonth() + 1)) {
          const prefixo = cursor.toISOString().slice(0, 7);
          if (this.mesesGerados.has(prefixo)) continue;
          const ultimo = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + 1, 0));
          const calendario = calendarios.find(
            (c) => c.ano === cursor.getUTCFullYear() && c.mes === cursor.getUTCMonth() + 1,
          );
          for (const m of missasMock(`${prefixo}-01`, ultimo.toISOString().slice(0, 10))) {
            this.registros.set(m.id, {
              id: m.id,
              calendario_id: calendario?.id ?? 0,
              data_hora: m.data_hora,
              titulo: m.titulo,
              is_solene: m.is_solene,
              esporadica: false,
              vagas_coroinhas: m.vagas.coroinhas,
              vagas_acolitos: m.vagas.acolitos,
              escalados: [],
              escala_publicada: false,
            });
          }
          this.mesesGerados.add(prefixo);
        }
      }),
    );
  }
  listar(filtro: FiltroMissas) {
    return defer(() => {
      this.autorizar(false);
      return this.inicializarPeriodo(filtro).pipe(
        map(() =>
          [...this.registros.values()]
            .filter((m) => {
              const data = m.data_hora.slice(0, 10);
              return (
                data >= filtro.data_inicio &&
                data <= filtro.data_fim &&
                (!filtro.calendario_id || m.calendario_id === filtro.calendario_id)
              );
            })
            .map((m) => this.resumo(m))
            .sort((a, b) => Date.parse(a.data_hora) - Date.parse(b.data_hora) || a.id - b.id),
        ),
      );
    });
  }
  obter(id: number) {
    return defer(() => {
      this.autorizar();
      if (this.registros.has(id)) return of(structuredClone(this.encontrar(id)));
      // Apenas IDs das fixtures regulares codificam AAAAMMDD + índice.
      // Cadastros temporários não são reconstruídos depois de recarregar a aplicação.
      const partes = /^(\d{4})(\d{2})(\d{2})\d$/.exec(String(id));
      if (!partes) return of(structuredClone(this.encontrar(id)));
      const data = `${partes[1]}-${partes[2]}-${partes[3]}`;
      const dia = new Date(`${data}T12:00:00Z`);
      if (!Number.isFinite(dia.getTime()) || dia.toISOString().slice(0, 10) !== data)
        return of(structuredClone(this.encontrar(id)));
      return this.inicializarPeriodo({ data_inicio: data, data_fim: data }).pipe(
        map(() => structuredClone(this.encontrar(id))),
      );
    });
  }
  private validar(dados: MissaEscrita) {
    const erros = validarMissa(dados);
    if (Object.keys(erros).length) mockError(400, Object.values(erros)[0]);
    // O calendário mensal tem estado próprio; PUBLICADO não equivale a escala publicada.
    return this.calendarios.listar(Number(dados.data_hora.slice(0, 4))).pipe(
      map((cs) => {
        if (
          !cs.some(
            (c) =>
              c.id === dados.calendario_id &&
              c.mes === Number(dados.data_hora.slice(5, 7)) &&
              c.status !== 'CANCELADO',
          )
        )
          mockError(400, 'Calendário do mês não encontrado ou cancelado.');
      }),
    );
  }
  criar(dados: MissaEscrita) {
    return defer(() => {
      this.autorizar();
      return this.validar(dados).pipe(
        map(() => {
          const m: MissaDetalhe = {
            ...dados,
            titulo: dados.titulo.trim(),
            esporadica: true,
            id: this.proximoId++,
            escalados: [],
            escala_publicada: false,
          };
          this.registros.set(m.id, structuredClone(m));
          return { id: m.id, titulo: m.titulo, esporadica: m.esporadica };
        }),
      );
    });
  }
  atualizar(id: number, dados: MissaEscrita) {
    return defer(() => {
      this.autorizar();
      return this.validar(dados).pipe(
        map(() => {
          const anterior = this.encontrar(id);
          const mudouHora = Date.parse(anterior.data_hora) !== Date.parse(dados.data_hora);
          const mudouVagas =
            anterior.vagas_coroinhas !== dados.vagas_coroinhas ||
            anterior.vagas_acolitos !== dados.vagas_acolitos;
          if (
            anterior.escala_publicada &&
            (mudouHora || (mudouVagas && anterior.escalados.length > 0))
          )
            mockError(
              409,
              'A alteração exige notificar a escala publicada. Operação ainda indisponível.',
            );
          for (const pastoral of ['coroinhas', 'acolitos'] as const)
            if (
              dados[`vagas_${pastoral}`] <
              anterior.escalados.filter((e) => e.pastoral === pastoral).length
            )
              mockError(409, 'A quantidade de vagas não pode ser menor que a ocupação.');
          if (
            mudouHora &&
            [...this.registros.values()].some(
              (outra) =>
                outra.id !== id &&
                Date.parse(outra.data_hora) === Date.parse(dados.data_hora) &&
                outra.escalados.some((e) =>
                  anterior.escalados.some((a) => a.membro_id === e.membro_id),
                ),
            )
          )
            mockError(409, 'Um dos membros já está escalado no novo horário.');
          const atualizada = {
            ...anterior,
            ...dados,
            titulo: dados.titulo.trim(),
            esporadica: anterior.esporadica,
          };
          this.registros.set(id, structuredClone(atualizada));
          return structuredClone(atualizada);
        }),
      );
    });
  }
  excluir(id: number) {
    return defer(() => {
      this.autorizar();
      const m = this.encontrar(id);
      if (Date.parse(m.data_hora) <= Date.now() || m.escalados.length)
        mockError(409, 'Não é possível excluir missa realizada ou com membros escalados.');
      this.registros.delete(id);
      return of(undefined);
    });
  }
  candidatos(contexto: ContextoCandidatos) {
    return defer(() => {
      this.autorizar();
      return this.membros.listar().pipe(
        switchMap((ms) => (ms.length ? forkJoin(ms.map((m) => this.membros.obter(m.id))) : of([]))),
        map((ms) =>
          ms
            .filter((m) => [1, 2].includes(m.pastoral_id))
            .map((m) => {
              const pastoral: PastoralMissa = m.pastoral_id === 1 ? 'coroinhas' : 'acolitos';
              const responsavel = (idade(m.data_nascimento) ?? 0) < 18;
              const telefone = responsavel ? m.responsavel?.telefone : m.telefone;
              const alocacoes = [...this.registros.values()].filter((x) =>
                x.escalados.some((e) => e.membro_id === m.id),
              );
              const jaEscalado = alocacoes.some((x) => x.id === contexto.missa_id);
              const conflito = alocacoes.some(
                (x) =>
                  x.id !== contexto.missa_id &&
                  Date.parse(x.data_hora) === Date.parse(contexto.data_hora),
              );
              const impedimento = !m.ativo
                ? 'Membro inativo'
                : m.status_aprovacao !== 'APROVADO'
                  ? 'Cadastro não aprovado'
                  : !telefone || !/^\+?\d{10,15}$/.test(telefone.replace(/[\s()-]/g, ''))
                    ? 'Sem contato utilizável'
                    : jaEscalado
                      ? 'Já escalado nesta missa'
                      : conflito
                        ? 'Escalado no mesmo horário'
                        : '';
              return {
                membro_id: m.id,
                nome: m.nome,
                pastoral,
                contato_responsavel: responsavel,
                // Base fictícia de histórico, somada às alocações desta sessão de demonstração.
                servicos_mes:
                  (m.id % 3) +
                  alocacoes.filter(
                    (x) => x.data_hora.slice(0, 7) === contexto.data_hora.slice(0, 7),
                  ).length,
                elegivel: !impedimento,
                impedimento,
              } satisfies CandidatoMissa;
            })
            .sort(
              (a, b) => a.servicos_mes - b.servicos_mes || a.nome.localeCompare(b.nome, 'pt-BR'),
            ),
        ),
      );
    });
  }
  convocar(id: number, dados: ConvocacaoEscrita) {
    return defer(() => {
      this.autorizar();
      const m = this.encontrar(id);
      if (!m.esporadica || Date.parse(m.data_hora) <= Date.now())
        mockError(400, 'Convocação disponível apenas para missas manuais futuras.');
      if (!dados.membros_ids.length || new Set(dados.membros_ids).size !== dados.membros_ids.length)
        mockError(400, 'Selecione membros distintos para convocar.');
      return this.candidatos({ data_hora: m.data_hora, missa_id: id }).pipe(
        map((candidatos) => {
          // Revalida tudo antes de gravar: nenhuma alocação parcial em caso de conflito.
          const atuais = this.encontrar(id);
          const selecionados = dados.membros_ids.map((membroId) => {
            const c = candidatos.find((x) => x.membro_id === membroId);
            if (!c?.elegivel) return mockError(409, c?.impedimento || 'Membro não encontrado.');
            return c;
          });
          for (const pastoral of ['coroinhas', 'acolitos'] as const) {
            const ocupados = atuais.escalados.filter((e) => e.pastoral === pastoral).length;
            if (
              ocupados + selecionados.filter((c) => c.pastoral === pastoral).length >
              atuais[`vagas_${pastoral}`]
            )
              mockError(409, 'A seleção excede as vagas restantes da pastoral.');
          }
          atuais.escalados.push(
            ...selecionados.map((c) => ({ membro_id: c.membro_id, pastoral: c.pastoral })),
          );
          return {
            mensagem: 'Convocação simulada registrada. Nenhuma mensagem real foi enviada.',
            convocados: selecionados.map((c) => ({
              membro_id: c.membro_id,
              nome: c.nome,
              status_envio: 'ENVIADO',
            })),
          };
        }),
      );
    });
  }
}
