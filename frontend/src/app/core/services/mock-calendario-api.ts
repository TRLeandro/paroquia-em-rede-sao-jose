import { pode, pastoraisParaEscolha, pastoraisPermitidas } from '../auth/permissions';
import { inject, Injectable, Injector } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { defer, map, of, throwError } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { lerIcs, MockCalendarioLiturgico } from '../liturgia/mock-calendario-liturgico';
import { CalendarioApi, WhatsAppPareamento, WhatsAppStatus } from './calendario-api';
import { InstituicaoService } from '../instituicao/instituicao.service';
import { gerarPdfMock, MockPdfMissa, MockPdfPastoral } from './mock-pdf';
import { Comunidade, ComunidadePayload } from '../instituicao/instituicao.model';
import {
  Ciencia,
  CienciaMembro,
  Disponibilidade,
  EscalaMes,
  FuncaoExercida,
  FuncaoPastoral,
  HorarioSemanal,
  LinkColetaItem,
  LinkLgpdItem,
  LinkManualBase,
  LinksColetaResponse,
  MensagemModelo,
  Missa,
  MissaPayload,
  Vaga,
  Escalado,
} from '../models/calendario.model';
@Injectable({ providedIn: 'root' })
export class MockCalendarioApi implements CalendarioApi {
  private auth = inject(AuthService);
  private liturgia = inject(MockCalendarioLiturgico);
  private injector = inject(Injector);

  private next = 100;
  private months: EscalaMes[] = [];
  private masses: Missa[] = [];
  private weekly: HorarioSemanal[] = [];
  private assigned = new Map<number, Escalado[]>();
  private roles: FuncaoPastoral[] = [];
  private templates: MensagemModelo[] = [
    {
      chave: 'lembrete',
      titulo: 'Lembrete da véspera',
      descricao: 'Enviado cerca de 24 horas antes de cada missa.',
      variaveis: [
        { nome: 'nome', descricao: 'Nome do servidor' },
        { nome: 'missa', descricao: 'Título da missa' },
        { nome: 'funcao', descricao: 'Função na missa' },
      ],
      padrao: 'Lembrete: {nome}, você serve em {missa}. Função: {funcao}.',
      texto: 'Lembrete: {nome}, você serve em {missa}. Função: {funcao}.',
      alterada: false,
      exemplo: 'Lembrete: Ana Souza, você serve em Missa Dominical. Função: Turíbulo.',
    },
  ];
  private acknowledgements = new Map<number, CienciaMembro[]>();
  private selected: number[] = [];
  private confirmed: string | null = null;
  private catalog = [
    { id: 1, nome: 'Coroinhas', version: 0 },
    { id: 2, nome: 'Acólitos', version: 0 },
  ];
  private communities: Comunidade[] = [];
  private people = [
    { membro_id: 1, nome: 'Lucas Oliveira', pastoral_id: 1 },
    { membro_id: 2, nome: 'Ana Santos', pastoral_id: 1 },
    { membro_id: 3, nome: 'Pedro Almeida', pastoral_id: 2 },
    { membro_id: 4, nome: 'Maria Costa', pastoral_id: 2 },
    { membro_id: 5, nome: 'João Lima', pastoral_id: 2 },
    { membro_id: 6, nome: 'Clara Souza', pastoral_id: 1 },
  ];
  constructor() {
    this.liturgia.usadas = () =>
      new Set(this.masses.map((m) => m.celebracao_id).filter((x): x is number => !!x));
    this.weekly = [0, 2, 4, 6].map((dia_semana, i) => ({
      id: i + 1,
      dia_semana,
      hora: i === 0 ? '08:00' : '19:00',
      nome:
        dia_semana === 0
          ? 'Missa Dominical'
          : dia_semana === 6
            ? 'Missa Dominical'
            : 'Missa Semanal',
      cor_liturgica: 'VERDE',
      tipo_missa: dia_semana === 0 || dia_semana === 6 ? 'DOMINICAL' : 'COMUM',
      vagas: this.catalog.map((p) => ({
        pastoral_id: p.id,
        pastoral_nome: p.nome,
        vagas: 2,
      })),
    }));
  }
  private copy<T>(value: T) {
    return of(structuredClone(value));
  }
  private fail(status: number, code: string) {
    return throwError(
      () => new HttpErrorResponse({ status, error: { code, detail: code.replaceAll('_', ' ') } }),
    );
  }
  private month(id: number) {
    return this.months.find((m) => m.id === id)!;
  }
  private locked(id: number) {
    return this.month(id)?.status_calendario === 'HOMOLOGADO';
  }
  catalogoPastorais() {
    return this.catalog.map((p) => ({ id: p.id, nome: p.nome }));
  }
  pastorais() {
    if (!pode(this.auth.currentUser(), 'pastorais.consultar'))
      return this.fail(403, 'sem_permissao');
    return this.copy(
      [...this.catalog]
        .filter((p) => pode(this.auth.currentUser(), 'pastorais.consultar', p.id))
        .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
        .map((p) => ({
          ...p,
          total_membros: this.people.filter((x) => x.pastoral_id === p.id).length,
          total_funcoes: this.roles.filter((f) => f.pastoral_id === p.id).length,
        })),
    );
  }
  pastoraisEscolha() {
    const ids = pastoraisParaEscolha(this.auth.currentUser());
    if (ids !== null && !ids.length) return this.fail(403, 'sem_permissao');
    return this.copy(
      [...this.catalog]
        .filter((p) => ids === null || ids.includes(p.id))
        .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
        .map((p) => ({ id: p.id, nome: p.nome })),
    );
  }
  funcoesEscolha() {
    if (!pode(this.auth.currentUser(), 'escalas.consultar')) return this.fail(403, 'sem_permissao');
    return this.copy(
      this.roles.filter((f) => pode(this.auth.currentUser(), 'escalas.consultar', f.pastoral_id)),
    );
  }
  salvarPastoral(body: { nome: string; version?: number }, id?: number) {
    if (!pode(this.auth.currentUser(), id ? 'pastorais.editar' : 'pastorais.cadastrar', id))
      return this.fail(403, 'sem_permissao');

    const nome = body.nome.trim();
    const chave = nome.toLocaleLowerCase('pt-BR');
    if (this.catalog.some((p) => p.id !== id && p.nome.toLocaleLowerCase('pt-BR') === chave))
      return throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: { detail: 'Já existe uma pastoral com esse nome.', code: 'invalid' },
          }),
      );
    if (id) {
      const p = this.catalog.find((x) => x.id === id);
      if (!p) return this.fail(404, 'nao_encontrado');
      if (body.version !== undefined && body.version !== p.version)
        return this.fail(409, 'conflito_versao');
      Object.assign(p, { nome, version: p.version + 1 });
      for (const f of this.roles) if (f.pastoral_id === id) f.pastoral_nome = nome;
      return this.copy({ ...p, total_membros: 0, total_funcoes: 0 });
    }
    const p = { id: this.next++, nome, version: 0 };
    this.catalog.push(p);
    return this.copy({ ...p, total_membros: 0, total_funcoes: 0 });
  }
  excluirPastoral(id: number) {
    if (!pode(this.auth.currentUser(), 'pastorais.excluir', id))
      return this.fail(403, 'sem_permissao');

    if (this.people.some((x) => x.pastoral_id === id)) return this.fail(409, 'pastoral_vinculada');
    this.catalog = this.catalog.filter((p) => p.id !== id);
    this.roles = this.roles.filter((f) => f.pastoral_id !== id);
    return of(null);
  }
  meses(ano: number, mes: number) {
    if (!pode(this.auth.currentUser(), 'calendario.consultar'))
      return this.fail(403, 'sem_permissao');
    const u = this.auth.currentUser();
    if (
      u &&
      !pode(u, 'calendario.criar') &&
      !this.months.some((m) => m.ano === ano && m.mes === mes)
    ) {
      const m: EscalaMes = {
        id: this.next++,
        ano,
        mes,
        status_calendario: 'EM_ELABORACAO',
        status_escala: 'RASCUNHO',
        inicio_coleta: null,
        fim_coleta: null,
      };
      this.months.push(m);
      this.acaoMes(m.id, 'gerar-missas');
      m.status_calendario = 'HOMOLOGADO';
      m.status_escala = 'EM_MONTAGEM';
    }
    return this.copy(this.months.filter((m) => m.ano === ano && m.mes === mes));
  }
  criarMes(ano: number, mes: number) {
    if (!pode(this.auth.currentUser(), 'calendario.criar')) return this.fail(403, 'sem_permissao');
    if (this.months.some((m) => m.ano === ano && m.mes === mes))
      return this.fail(409, 'mes_existente');
    const m: EscalaMes = {
      id: this.next++,
      ano,
      mes,
      status_calendario: 'EM_ELABORACAO',
      status_escala: 'RASCUNHO',
      inicio_coleta: null,
      fim_coleta: null,
    };
    this.months.push(m);
    return this.copy(m);
  }
  acaoMes(
    id: number,
    acao: Parameters<CalendarioApi['acaoMes']>[1],
    body?: { fim_coleta?: string; algoritmo?: string; pastoral?: number },
  ): ReturnType<CalendarioApi['acaoMes']> {
    const capacidade = {
      'gerar-missas': 'missas.gerar',
      'homologar-calendario': 'calendario.homologar',
      'abrir-coleta': 'coleta.abrir',
      'gerar-escala-previa': 'escalas.gerar_previa',
      'enviar-para-aprovacao': 'escalas.enviar_aprovacao',
      publicar: 'escalas.publicar',
      'excluir-escala': 'escalas.excluir',
      'excluir-missas': 'missas.excluir_mes',
    }[acao];
    if (!pode(this.auth.currentUser(), capacidade)) return this.fail(403, 'sem_permissao');

    const m = this.month(id);
    if (!m) return this.fail(404, 'mes_invalido');
    if (acao === 'gerar-missas') {
      if (this.locked(id)) return this.fail(409, 'calendario_homologado');
      let criadas = 0;
      const mantidas: string[] = [];
      for (let d = 1; d <= new Date(m.ano, m.mes, 0).getDate(); d++) {
        for (const h of this.weekly.filter(
          (h) => h.dia_semana === new Date(m.ano, m.mes - 1, d).getDay(),
        )) {
          const data = `${m.ano}-${String(m.mes).padStart(2, '0')}-${String(d).padStart(2, '0')}T${h.hora}:00-03:00`;
          const comId = h.comunidade_id ?? null;
          if (
            this.masses.some(
              (x) => x.escala_mes === id && x.data === data && (x.comunidade_id ?? null) === comId,
            )
          ) {
            mantidas.push(`${d} ${h.hora}${h.comunidade_sigla ? ' ' + h.comunidade_sigla : ''}`);
            continue;
          }
          // Celebração padrão do dia (calendário importado) define nome e cor; sem ela, vale o horário.
          const diaLiturgico = new Date(m.ano, m.mes - 1, d);
          if (diaLiturgico.getDay() === 6 && h.tipo_missa === 'DOMINICAL')
            diaLiturgico.setDate(d + 1);
          const chave = `${diaLiturgico.getFullYear()}-${String(diaLiturgico.getMonth() + 1).padStart(2, '0')}-${String(diaLiturgico.getDate()).padStart(2, '0')}`;
          const cel = this.liturgia.padraoDoDia(chave);
          this.masses.push({
            id: this.next++,
            escala_mes: id,
            nome: cel?.nome ?? h.nome,
            data,
            tipo_missa: cel?.tipo_missa === 'SOLENE' ? 'SOLENE' : h.tipo_missa,
            cor_liturgica: cel?.cor_liturgica ?? h.cor_liturgica,
            celebracao_id: cel?.id ?? null,
            ...this.comunidadeCampos(comId),
            vagas: structuredClone(h.vagas),
          });
          criadas++;
        }
      }
      return this.copy({ criadas, mantidas });
    }
    if (acao === 'homologar-calendario') {
      if (!this.masses.some((x) => x.escala_mes === id)) return this.fail(400, 'sem_missas');
      m.status_calendario = 'HOMOLOGADO';
    }
    if (acao === 'abrir-coleta') {
      if (!this.locked(id)) return this.fail(400, 'calendario_nao_homologado');
      m.status_escala = 'EM_COLETA';
      m.inicio_coleta = new Date().toISOString();
      m.fim_coleta = body!.fim_coleta!;
    }
    if (acao === 'gerar-escala-previa') m.status_escala = 'EM_MONTAGEM';
    if (acao === 'enviar-para-aprovacao') m.status_escala = 'AGUARDANDO_APROVACAO';
    if (acao === 'publicar') m.status_escala = 'PUBLICADA';
    if (acao === 'excluir-escala') {
      for (const x of this.masses.filter((x) => x.escala_mes === id && !x.ultima_hora))
        this.assigned.delete(x.id);
      if (['AGUARDANDO_APROVACAO', 'PUBLICADA'].includes(m.status_escala))
        m.status_escala = 'EM_MONTAGEM';
    }
    if (acao === 'excluir-missas') {
      for (const x of this.masses.filter((x) => x.escala_mes === id)) {
        this.assigned.delete(x.id);
        this.acknowledgements.delete(x.id);
      }
      this.masses = this.masses.filter((x) => x.escala_mes !== id);
      Object.assign(m, {
        status_calendario: 'EM_ELABORACAO',
        status_escala: 'RASCUNHO',
        inicio_coleta: null,
        fim_coleta: null,
      });
    }
    return this.copy(m);
  }
  missas(mes: number, pastoral?: number) {
    if (!pode(this.auth.currentUser(), 'missas.consultar')) return this.fail(403, 'sem_permissao');
    const p = pastoral;
    return this.copy(
      this.masses.filter(
        (m) =>
          m.escala_mes === mes && (!p || m.vagas.some((v) => v.pastoral_id === p && v.vagas > 0)),
      ),
    );
  }
  private comunidadeCampos(comunidadeId?: number | null) {
    if (!comunidadeId) {
      return { comunidade_id: null, comunidade_nome: null, comunidade_sigla: null };
    }
    const c = this.communities.find((x) => x.id === comunidadeId);
    return {
      comunidade_id: c ? c.id : comunidadeId,
      comunidade_nome: c?.nome ?? null,
      comunidade_sigla: c?.sigla ?? null,
    };
  }
  temComunidadesAtivas() {
    return this.communities.some((c) => c.ativa);
  }
  comunidades() {
    if (!pode(this.auth.currentUser(), 'comunidades.consultar'))
      return this.fail(403, 'sem_permissao');
    return this.copy([...this.communities].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')));
  }
  comunidadesEscolha() {
    if (!this.auth.currentUser()) return this.fail(401, 'nao_autenticado');
    return this.copy(
      this.communities
        .filter((c) => c.ativa)
        .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
        .map((c) => ({ id: c.id, nome: c.nome, sigla: c.sigla })),
    );
  }
  salvarComunidade(body: ComunidadePayload, id?: number) {
    if (!pode(this.auth.currentUser(), id ? 'comunidades.editar' : 'comunidades.cadastrar'))
      return this.fail(403, 'sem_permissao');
    const nome = body.nome.trim();
    const sigla = body.sigla.trim().toUpperCase();
    if (!nome || !sigla) return this.fail(400, 'dados_invalidos');
    if (
      this.communities.some(
        (c) => c.id !== id && c.nome.toLocaleLowerCase('pt-BR') === nome.toLocaleLowerCase('pt-BR'),
      )
    )
      return throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: { detail: 'Já existe uma comunidade com esse nome.', code: 'invalid' },
          }),
      );
    if (this.communities.some((c) => c.id !== id && c.sigla.toUpperCase() === sigla))
      return throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: { detail: 'Já existe uma comunidade com essa sigla.', code: 'invalid' },
          }),
      );
    if (id) {
      const c = this.communities.find((x) => x.id === id);
      if (!c) return this.fail(404, 'nao_encontrado');
      if (body.version !== undefined && body.version !== (c.version ?? 0))
        return this.fail(409, 'conflito_versao');
      Object.assign(c, { nome, sigla, ativa: body.ativa, version: (c.version ?? 0) + 1 });
      for (const h of this.weekly) {
        if (h.comunidade_id === id)
          Object.assign(h, { comunidade_nome: nome, comunidade_sigla: sigla });
      }
      for (const m of this.masses) {
        if (m.comunidade_id === id)
          Object.assign(m, { comunidade_nome: nome, comunidade_sigla: sigla });
      }
      return this.copy(c);
    }
    const c: Comunidade = {
      id: this.next++,
      nome,
      sigla,
      ativa: body.ativa,
      version: 0,
    };
    this.communities.push(c);
    return this.copy(c);
  }
  excluirComunidade(id: number) {
    if (!pode(this.auth.currentUser(), 'comunidades.excluir'))
      return this.fail(403, 'sem_permissao');
    if (
      this.weekly.some((h) => h.comunidade_id === id) ||
      this.masses.some((m) => m.comunidade_id === id)
    ) {
      return throwError(
        () =>
          new HttpErrorResponse({
            status: 409,
            error: {
              code: 'comunidade_em_uso',
              detail:
                'Esta comunidade está vinculada a missas ou horários. Desative-a em vez de excluir.',
            },
          }),
      );
    }
    this.communities = this.communities.filter((c) => c.id !== id);
    return of(null);
  }
  private namedVagas(vagas: Vaga[]) {
    return vagas.map((v) => ({
      ...v,
      pastoral_nome: this.catalog.find((p) => p.id === v.pastoral_id)?.nome ?? '',
    }));
  }
  salvarMissa(body: MissaPayload, id?: number) {
    if (!pode(this.auth.currentUser(), id ? 'missas.editar' : 'missas.cadastrar'))
      return this.fail(403, 'sem_permissao');
    if (this.locked(body.escala_mes)) return this.fail(409, 'calendario_homologado');
    const anterior = this.masses.find((m) => m.id === id);
    let celebracaoId =
      body.celebracao_id === undefined ? anterior?.celebracao_id : body.celebracao_id;
    const cel =
      celebracaoId == null
        ? undefined
        : (this.liturgia
            .doPeriodo(new Date(body.data).getFullYear())
            .find((c) => c.id === celebracaoId) ??
          this.liturgia
            .doPeriodo(new Date(body.data).getFullYear() + 1)
            .find((c) => c.id === celebracaoId));
    if (celebracaoId != null && !cel) return this.fail(400, 'celebracao_invalida');
    const dia = new Date(body.data.slice(0, 10) + 'T12:00:00');
    if (
      dia.getDay() === 6 &&
      (body.tipo_missa === 'DOMINICAL' ||
        (body.tipo_missa === 'SOLENE' &&
          cel?.tipo_missa === 'SOLENE' &&
          cel.data !== body.data.slice(0, 10)))
    ) {
      dia.setDate(dia.getDate() + 1);
    }
    const esperado = `${dia.getFullYear()}-${String(dia.getMonth() + 1).padStart(2, '0')}-${String(dia.getDate()).padStart(2, '0')}`;
    if (cel && cel.data !== esperado) {
      if (body.celebracao_id !== undefined) return this.fail(400, 'celebracao_invalida');
      celebracaoId = null;
    }
    const m = {
      ...structuredClone(body),
      ...this.comunidadeCampos(body.comunidade_id ?? anterior?.comunidade_id ?? null),
      celebracao_id: celebracaoId ?? null,
      ...(cel && celebracaoId != null ? { nome: cel.nome, cor_liturgica: cel.cor_liturgica } : {}),
      vagas: this.namedVagas(body.vagas),
      id: id ?? this.next++,
    };
    this.masses = this.masses.filter((x) => x.id !== id).concat(m);
    return this.copy(m);
  }
  excluirMissa(id: number) {
    if (!pode(this.auth.currentUser(), 'missas.excluir')) return this.fail(403, 'sem_permissao');
    const m = this.masses.find((x) => x.id === id);
    if (m && this.locked(m.escala_mes)) return this.fail(409, 'calendario_homologado');
    this.masses = this.masses.filter((x) => x.id !== id);
    return of(null);
  }
  horarios() {
    if (!pode(this.auth.currentUser(), 'horarios.consultar'))
      return this.fail(403, 'sem_permissao');
    return this.copy(this.weekly);
  }
  salvarHorario(
    body: Omit<HorarioSemanal, 'id' | 'comunidade_nome' | 'comunidade_sigla'>,
    id?: number,
  ) {
    if (!pode(this.auth.currentUser(), id ? 'horarios.editar' : 'horarios.cadastrar'))
      return this.fail(403, 'sem_permissao');
    const h = {
      ...structuredClone(body),
      ...this.comunidadeCampos(body.comunidade_id ?? null),
      vagas: this.namedVagas(body.vagas),
      id: id ?? this.next++,
    };
    this.weekly = this.weekly.filter((x) => x.id !== id).concat(h);
    return this.copy(h);
  }
  excluirHorario(id: number) {
    if (!pode(this.auth.currentUser(), 'horarios.excluir')) return this.fail(403, 'sem_permissao');
    this.weekly = this.weekly.filter((x) => x.id !== id);
    return of(null);
  }
  escala(id: number, pastoral?: number) {
    if (!pode(this.auth.currentUser(), 'escalas.consultar', pastoral))
      return this.fail(403, 'sem_permissao');
    const p = pastoral;
    return defer(() =>
      this.copy({
        status_escala: this.month(id).status_escala,
        missas: this.masses
          .filter(
            (m) =>
              m.escala_mes === id &&
              (!p || m.vagas.some((v) => v.pastoral_id === p && v.vagas > 0)),
          )
          .map((m) => ({
            ...m,
            vagas: m.vagas.filter(
              (v) =>
                (!p || v.pastoral_id === p) &&
                pode(this.auth.currentUser(), 'escalas.consultar', v.pastoral_id),
            ),
            escalados: (this.assigned.get(m.id) ?? [])
              .filter((person) =>
                this.people.some(
                  (x) =>
                    x.membro_id === person.membro_id &&
                    (!p || x.pastoral_id === p) &&
                    pode(this.auth.currentUser(), 'escalas.consultar', x.pastoral_id),
                ),
              )
              .map((person) =>
                m.ultima_hora
                  ? {
                      ...person,
                      confirmado_em:
                        this.acknowledgements
                          .get(m.id)
                          ?.find((a) => a.membro_id === person.membro_id)?.confirmado_em ?? null,
                    }
                  : person,
              ),
            disponiveis: this.people
              .filter(
                (person) =>
                  person.membro_id % 2 === 1 &&
                  (!p || person.pastoral_id === p) &&
                  pode(this.auth.currentUser(), 'disponibilidades.consultar', person.pastoral_id),
              )
              .filter((p) => !this.assigned.get(m.id)?.some((a) => a.membro_id === p.membro_id)),
            outros: this.people
              .filter(
                (person) =>
                  person.membro_id % 2 === 0 &&
                  (!p || person.pastoral_id === p) &&
                  pode(this.auth.currentUser(), 'escalas.adicionar', person.pastoral_id),
              )
              .filter((p) => !this.assigned.get(m.id)?.some((a) => a.membro_id === p.membro_id)),
          })),
      }),
    );
  }
  escalar(id: number, membro_id: number) {
    if (
      !pode(
        this.auth.currentUser(),
        'escalas.adicionar',
        this.people.find((p) => p.membro_id === membro_id)?.pastoral_id ?? -1,
      )
    )
      return this.fail(403, 'sem_permissao');
    const p = this.people.find((p) => p.membro_id === membro_id);
    if (p && !this.assigned.get(id)?.some((x) => x.membro_id === membro_id))
      this.assigned.set(id, [...(this.assigned.get(id) ?? []), p]);
    return of(null);
  }
  remover(id: number, membro: number) {
    if (
      !pode(
        this.auth.currentUser(),
        'escalas.remover',
        this.people.find((p) => p.membro_id === membro)?.pastoral_id ?? -1,
      )
    )
      return this.fail(403, 'sem_permissao');
    this.assigned.set(
      id,
      (this.assigned.get(id) ?? []).filter((p) => p.membro_id !== membro),
    );
    return of(null);
  }
  funcoes(pastoral?: number) {
    if (!pode(this.auth.currentUser(), 'funcoes.consultar', pastoral))
      return this.fail(403, 'sem_permissao');
    return this.copy(
      this.roles.filter(
        (f) =>
          (!pastoral || f.pastoral_id === pastoral) &&
          pode(this.auth.currentUser(), 'funcoes.consultar', f.pastoral_id),
      ),
    );
  }
  salvarFuncao(
    body: Pick<FuncaoPastoral, 'pastoral_id' | 'nome' | 'version' | 'tipos_missa'>,
    id?: number,
  ) {
    if (
      !pode(this.auth.currentUser(), id ? 'funcoes.editar' : 'funcoes.cadastrar', body.pastoral_id)
    )
      return this.fail(403, 'sem_permissao');
    const nome = this.catalog.find((p) => p.id === body.pastoral_id)?.nome ?? '';
    if (id) {
      const f = this.roles.find((x) => x.id === id);
      if (!f) return this.fail(404, 'nao_encontrado');
      if (body.version !== undefined && body.version !== (f.version ?? 0))
        return this.fail(409, 'conflito_versao');
      Object.assign(f, { nome: body.nome, pastoral_nome: nome, version: (f.version ?? 0) + 1 });
      return this.copy(f);
    }
    const f = { ...body, pastoral_nome: nome, id: this.next++, version: 0 };
    this.roles.push(f);
    return this.copy(f);
  }
  excluirFuncao(id: number) {
    if (
      !pode(
        this.auth.currentUser(),
        'funcoes.excluir',
        this.roles.find((f) => f.id === id)?.pastoral_id ?? -1,
      )
    )
      return this.fail(403, 'sem_permissao');
    // Como no servidor: a função sai da lista, mas as escalas já registradas continuam com ela.
    this.roles = this.roles.filter((f) => f.id !== id);
    return of(null);
  }
  definirFuncao(missa: number, membro: number, funcao_id: number | null) {
    if (
      !pode(
        this.auth.currentUser(),
        'escalas.definir_funcao',
        this.people.find((p) => p.membro_id === membro)?.pastoral_id ?? -1,
      )
    )
      return this.fail(403, 'sem_permissao');
    const p = this.assigned.get(missa)?.find((x) => x.membro_id === membro);
    if (p)
      Object.assign(p, {
        funcao_id,
        funcao: this.roles.find((f) => f.id === funcao_id)?.nome ?? null,
      });
    return of(null);
  }
  mensagens() {
    if (!pode(this.auth.currentUser(), 'mensagens.consultar'))
      return this.fail(403, 'sem_permissao');
    return this.copy(this.templates);
  }
  celebracoes(ano: number, mes?: number) {
    if (!pode(this.auth.currentUser(), 'liturgia.consultar'))
      return this.fail(403, 'sem_permissao');
    if (!pode(this.auth.currentUser(), 'liturgia.consultar'))
      return this.fail(403, 'sem_permissao');
    return this.copy(this.liturgia.doPeriodo(ano, mes));
  }
  anosLiturgicos() {
    if (!pode(this.auth.currentUser(), 'liturgia.consultar_anos'))
      return this.fail(403, 'sem_permissao');
    return this.copy(this.liturgia.anos());
  }
  private lerArquivo(arquivo: File) {
    return defer(async () => {
      const relatorio = { eventos: 0, ignorados: 0 };
      const itens = lerIcs(await arquivo.text(), relatorio);
      const anos = new Set(itens.map((i) => i.data.slice(0, 4)));
      if (!itens.length || anos.size > 1)
        throw new HttpErrorResponse({
          status: 400,
          error: {
            code: 'arquivo_invalido',
            detail: !itens.length
              ? 'Envie o calendário litúrgico em formato .ics.'
              : 'O arquivo deve ter o calendário de um único ano.',
          },
        });
      return { itens, relatorio };
    });
  }
  previaCalendario(arquivo: File) {
    if (!pode(this.auth.currentUser(), 'liturgia.importar')) return this.fail(403, 'sem_permissao');

    return this.lerArquivo(arquivo).pipe(
      map(({ itens, relatorio }) => this.liturgia.previa(itens, relatorio)),
    );
  }
  importarCalendario(arquivo: File) {
    if (!pode(this.auth.currentUser(), 'liturgia.importar')) return this.fail(403, 'sem_permissao');

    return this.lerArquivo(arquivo).pipe(map(({ itens }) => this.liturgia.gravar(itens)));
  }
  funcoesMembro(id: number) {
    if (
      !pode(
        this.auth.currentUser(),
        'membros.consultar',
        this.people.find((p) => p.membro_id === id)?.pastoral_id ?? -1,
      )
    )
      return this.fail(403, 'sem_permissao');
    const contagem = new Map<string, FuncaoExercida>();
    for (const lista of this.assigned.values())
      for (const p of lista.filter((x) => x.membro_id === id)) {
        const nome = p.funcao ?? 'Sem função';
        const item = contagem.get(nome) ?? {
          funcao: nome,
          servidas: 0,
          agendadas: 0,
          ultima: null,
        };
        item.agendadas++;
        contagem.set(nome, item);
      }
    return this.copy([...contagem.values()]);
  }
  salvarMensagem(chave: string, texto: string) {
    if (!pode(this.auth.currentUser(), 'mensagens.editar')) return this.fail(403, 'sem_permissao');
    const m = this.templates.find((x) => x.chave === chave);
    if (!m) return this.fail(404, 'nao_encontrado');
    Object.assign(m, { texto, alterada: texto !== m.padrao });
    return this.copy(m);
  }
  restaurarMensagem(chave: string) {
    if (!pode(this.auth.currentUser(), 'mensagens.restaurar'))
      return this.fail(403, 'sem_permissao');
    const m = this.templates.find((x) => x.chave === chave);
    if (!m) return this.fail(404, 'nao_encontrado');
    Object.assign(m, { texto: m.padrao, alterada: false });
    return this.copy(m);
  }

  pdf(id: number, pastoral?: number, comunidade?: number) {
    if (!pode(this.auth.currentUser(), 'escalas.exportar_pdf', pastoral))
      return this.fail(403, 'sem_permissao');
    return defer(() => {
      const usuario = this.auth.currentUser();
      const permitidas = pastoraisPermitidas(usuario, 'escalas.exportar_pdf');
      if (pastoral !== undefined && permitidas !== null && !permitidas.includes(pastoral)) {
        return this.fail(403, 'sem_permissao');
      }
      const escopo = pastoral !== undefined ? [pastoral] : permitidas;
      const mes = this.month(id);
      const agora = new Date();
      const ano = mes?.ano ?? agora.getFullYear();
      const numeroMes = mes?.mes ?? agora.getMonth() + 1;

      const missasFiltradas = this.masses
        .filter(
          (m) =>
            m.escala_mes === id &&
            (!comunidade || m.comunidade_id === comunidade) &&
            (escopo === null || m.vagas.some((v) => escopo.includes(v.pastoral_id) && v.vagas > 0)),
        )
        .sort(
          (a, b) =>
            a.data.localeCompare(b.data) ||
            (a.comunidade_sigla ?? '').localeCompare(b.comunidade_sigla ?? '', 'pt-BR') ||
            a.id - b.id,
        );

      const missas: MockPdfMissa[] = missasFiltradas.map((m) => {
        const escalados = (this.assigned.get(m.id) ?? [])
          .map((e) => {
            const pastoralId =
              e.pastoral_id ??
              this.people.find((p) => p.membro_id === e.membro_id)?.pastoral_id ??
              -1;
            return {
              nome: e.nome,
              pastoralId,
              funcao: e.funcao ?? null,
            };
          })
          .filter((e) => escopo === null || escopo.includes(e.pastoralId))
          .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));

        return {
          id: m.id,
          nome: m.nome,
          data: m.data,
          corLiturgica: m.cor_liturgica,
          comunidadeSigla: m.comunidade_sigla ?? null,
          escalados,
        };
      });

      const pastorais: MockPdfPastoral[] = [...this.catalog]
        .filter((p) =>
          escopo !== null
            ? escopo.includes(p.id)
            : missasFiltradas.some((m) =>
                m.vagas.some((v) => v.pastoral_id === p.id && v.vagas > 0),
              ),
        )
        .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
        .map((p) => ({ id: p.id, nome: p.nome }));

      const com = comunidade ? this.communities.find((c) => c.id === comunidade) : undefined;
      const instituicao = this.injector.get(InstituicaoService).config();

      return of(
        gerarPdfMock({
          modelo: instituicao.pdf_modelo,
          ano,
          mes: numeroMes,
          sistemaNome: instituicao.sistema_nome,
          nomeCurto: instituicao.nome_curto,
          corPrimaria: instituicao.cor_primaria || '#16305a',
          comunidadeTitulo: com ? `${com.nome} (${com.sigla})` : null,
          pastorais,
          missas,
        }),
      );
    });
  }
  ultimaHora(body: MissaPayload & { membros: number[]; funcoes?: Record<number, number | null> }) {
    if (!pode(this.auth.currentUser(), 'convocacoes.criar')) return this.fail(403, 'sem_permissao');
    const { membros, ...fields } = body;
    const m = {
      ...fields,
      ...this.comunidadeCampos(fields.comunidade_id ?? null),
      vagas: this.namedVagas(fields.vagas),
      id: this.next++,
      ultima_hora: true,
    };
    this.masses.push(m);
    const convocados = membros.map((membro_id) => ({
      membro_id,
      nome: this.people.find((p) => p.membro_id === membro_id)?.nome ?? `Membro ${membro_id}`,
    }));
    this.assigned.set(m.id, convocados);
    this.acknowledgements.set(
      m.id,
      convocados.map((c) => ({ ...c, confirmado_em: null })),
    );
    return this.copy(m);
  }
  ciencias(id: number) {
    if (!pode(this.auth.currentUser(), 'convocacoes.consultar_ciencias'))
      return this.fail(403, 'sem_permissao');
    return this.copy(
      (this.acknowledgements.get(id) ?? []).filter((a) =>
        this.people.some(
          (p) =>
            p.membro_id === a.membro_id &&
            pode(this.auth.currentUser(), 'convocacoes.consultar_ciencias', p.pastoral_id),
        ),
      ),
    );
  }
  private publicError(token: string) {
    return token === 'invalido'
      ? this.fail(404, 'link_invalido')
      : token === 'encerrado'
        ? this.fail(410, 'prazo_encerrado')
        : token === 'indisponivel'
          ? this.fail(0, 'rede')
          : null;
  }
  disponibilidade(token: string) {
    const com = this.communities.find((c) => c.ativa);
    return (
      this.publicError(token) ??
      this.copy<Disponibilidade>({
        membro_nome: 'Lucas Oliveira',
        pastoral_nome: 'Coroinhas',
        ano: 2026,
        mes: 10,
        fim_coleta: '2026-10-31T23:59:00-03:00',
        missas: [4, 11, 18, 25].map((id) => ({
          id,
          nome: 'Missa Dominical',
          data: `2026-10-${String(id).padStart(2, '0')}T08:00:00-03:00`,
          tipo_missa: 'DOMINICAL',
          comunidade_id: com?.id ?? null,
          comunidade_nome: com?.nome ?? null,
          comunidade_sigla: com?.sigla ?? null,
        })),
        selecionadas: this.selected,
      })
    );
  }
  responder(token: string, missas: number[]) {
    if (this.publicError(token)) return this.publicError(token)!;
    this.selected = [...missas];
    return this.disponibilidade(token);
  }
  ciencia(token: string) {
    const com = this.communities.find((c) => c.ativa);
    return (
      this.publicError(token) ??
      this.copy<Ciencia>({
        membro_nome: 'Lucas Oliveira',
        missa: {
          nome: 'Missa de última hora',
          data: '2026-10-30T19:00:00-03:00',
          comunidade_id: com?.id ?? null,
          comunidade_nome: com?.nome ?? null,
          comunidade_sigla: com?.sigla ?? null,
        },
        confirmado_em: this.confirmed,
      })
    );
  }
  confirmar(token: string) {
    if (this.publicError(token)) return this.publicError(token)!;
    this.confirmed ??= new Date().toISOString();
    return this.ciencia(token);
  }
  dashboard(ano: number, mes: number, pastoral?: number) {
    if (!pode(this.auth.currentUser(), 'painel.consultar', pastoral))
      return this.fail(403, 'sem_permissao');
    const m = this.months.find((m) => m.ano === ano && m.mes === mes);
    const p = pastoral;
    return this.copy({
      membros_por_pastoral: this.catalog
        .filter(
          (x) => (!p || x.id === p) && pode(this.auth.currentUser(), 'painel.consultar', x.id),
        )
        .map((p) => ({ pastoral_id: p.id, pastoral_nome: p.nome, total: 3 })),
      status_escala: m?.status_escala ?? null,
      status_calendario: m?.status_calendario ?? null,
      disponibilidades_respondidas: 0,
      total_convocados: 3,
      missas_com_vagas_abertas: this.masses.filter((x) => x.escala_mes === m?.id).length,
    });
  }
  private montarWaUrl(telefone: string, mensagem: string): string {
    const digitos = telefone.replace(/\D/g, '');
    if (!digitos) return '';
    const numero = digitos.length === 10 || digitos.length === 11 ? `55${digitos}` : digitos;
    return `https://wa.me/${numero}?text=${encodeURIComponent(mensagem)}`;
  }
  private linksBase(): Array<{
    membro_id: number;
    nome: string;
    pastoral_id: number;
    pastoral_nome: string;
    menor: boolean;
    destinatario_nome: string;
    destinatario_telefone: string;
    respondeu: boolean;
  }> {
    return [
      {
        membro_id: 1,
        nome: 'Lucas Oliveira',
        pastoral_id: 1,
        pastoral_nome: 'Coroinhas',
        menor: true,
        destinatario_nome: 'Mariana Oliveira',
        destinatario_telefone: '63999990101',
        respondeu: true,
      },
      {
        membro_id: 2,
        nome: 'Ana Santos',
        pastoral_id: 1,
        pastoral_nome: 'Coroinhas',
        menor: false,
        destinatario_nome: 'Ana Santos',
        destinatario_telefone: '63999990102',
        respondeu: false,
      },
      {
        membro_id: 3,
        nome: 'Pedro Almeida',
        pastoral_id: 2,
        pastoral_nome: 'Acólitos',
        menor: true,
        destinatario_nome: 'Carlos Almeida',
        destinatario_telefone: '63999990201',
        respondeu: false,
      },
      {
        membro_id: 4,
        nome: 'Maria Costa',
        pastoral_id: 2,
        pastoral_nome: 'Acólitos',
        menor: false,
        destinatario_nome: 'Maria Costa',
        destinatario_telefone: '63999990202',
        respondeu: true,
      },
    ];
  }
  private montarItemLink(
    p: ReturnType<MockCalendarioApi['linksBase']>[number],
    link: string,
    mensagem: string,
  ): LinkManualBase {
    return {
      membro_id: p.membro_id,
      nome: p.nome,
      pastoral_id: p.pastoral_id,
      pastoral_nome: p.pastoral_nome,
      menor: p.menor,
      destinatario_nome: p.destinatario_nome,
      destinatario_telefone: p.destinatario_telefone,
      para_responsavel: p.menor,
      sem_telefone: !p.destinatario_telefone.replace(/\D/g, ''),
      link,
      mensagem,
      wa_url: this.montarWaUrl(p.destinatario_telefone, mensagem),
    };
  }
  linksColeta(mesId: number, pastoral?: number) {
    const user = this.auth.currentUser();
    if (!pode(user, 'disponibilidades.consultar')) return this.fail(403, 'sem_permissao');
    if (pastoral !== undefined && !pode(user, 'disponibilidades.consultar', pastoral))
      return this.fail(403, 'sem_permissao');
    const m = this.month(mesId);
    if (!m) return this.fail(404, 'mes_invalido');
    if (m.status_escala !== 'EM_COLETA') return this.fail(400, 'coleta_fechada');
    const membros: LinkColetaItem[] = this.linksBase()
      .filter(
        (p) =>
          (!pastoral || p.pastoral_id === pastoral) &&
          pode(user, 'disponibilidades.consultar', p.pastoral_id),
      )
      .map((p) => {
        const link = `https://app.exemplo.local/d/mock-coleta-${m.id}-${p.membro_id}`;
        const mensagem = `Olá! Informe a disponibilidade de ${p.nome} em ${String(m.mes).padStart(2, '0')}/${m.ano}: ${link}`;
        return { ...this.montarItemLink(p, link, mensagem), respondeu: p.respondeu };
      });
    return this.copy<LinksColetaResponse>({
      escala_mes_id: m.id,
      ano: m.ano,
      mes: m.mes,
      fim_coleta: m.fim_coleta ?? '',
      membros,
    });
  }
  private montarLgpd(p: ReturnType<MockCalendarioApi['linksBase']>[number]): LinkLgpdItem {
    const link = `https://app.exemplo.local/l/mock-lgpd-${p.membro_id}`;
    const mensagem = `Olá! Confirme o termo de consentimento LGPD de ${p.nome}: ${link}`;
    return this.montarItemLink(p, link, mensagem);
  }
  linksLgpd(pastoral?: number) {
    const user = this.auth.currentUser();
    if (!pode(user, 'lgpd.reenviar')) return this.fail(403, 'sem_permissao');
    if (pastoral !== undefined && !pode(user, 'lgpd.reenviar', pastoral))
      return this.fail(403, 'sem_permissao');
    return this.copy(
      this.linksBase()
        .filter(
          (p) =>
            (!pastoral || p.pastoral_id === pastoral) && pode(user, 'lgpd.reenviar', p.pastoral_id),
        )
        .map((p) => this.montarLgpd(p)),
    );
  }
  linkLgpdMembro(membroId: number) {
    const user = this.auth.currentUser();
    if (!pode(user, 'lgpd.reenviar')) return this.fail(403, 'sem_permissao');
    const p = this.linksBase().find((x) => x.membro_id === membroId);
    if (!p) return this.fail(404, 'nao_encontrado');
    if (!pode(user, 'lgpd.reenviar', p.pastoral_id)) return this.fail(403, 'sem_permissao');
    return this.copy(this.montarLgpd(p));
  }
  whatsappStatus() {
    if (!pode(this.auth.currentUser(), 'whatsapp.consultar'))
      return this.fail(403, 'sem_permissao');
    const agora = new Date().toISOString();
    const modo = this.auth.currentUser()?.whatsapp_modo ?? 'automatico';
    return of<WhatsAppStatus>({
      estado: modo === 'manual' ? 'manual' : 'open',
      conectado: true,
      desde: agora,
      verificado_em: agora,
      modo,
    });
  }
  whatsappReconectar() {
    if (!pode(this.auth.currentUser(), 'whatsapp.reconectar'))
      return this.fail(403, 'sem_permissao');
    const agora = new Date().toISOString();
    return of<WhatsAppPareamento>({
      estado: 'open',
      conectado: true,
      desde: agora,
      verificado_em: agora,
      qrcode: '',
      codigo: '',
    });
  }
}
