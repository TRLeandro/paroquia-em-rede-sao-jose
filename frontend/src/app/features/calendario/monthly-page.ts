import { statusLabel } from '../../shared/status-label';
import { Directive, computed, inject, input, OnInit, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom, timer, map } from 'rxjs';
import { toSignal } from '@angular/core/rxjs-interop';
import { CALENDARIO_API, CalendarioApi } from '../../core/services/calendario-api';
import { AuthService } from '../../core/auth/auth.service';
import { hasRole, MANAGER_ROLES, pode } from '../../core/auth/permissions';
import { ComunidadeEscolha } from '../../core/instituicao/instituicao.model';
import { InstituicaoService } from '../../core/instituicao/instituicao.service';
import { MembroService } from '../../core/services/membro.service';
import { PastoralItem } from '../../core/models/membro.model';
import {
  CienciaMembro,
  EscalaMes,
  HorarioSemanal,
  Missa,
  MissaEscala,
  Vaga,
  CorLiturgica,
  TipoMissa,
  CATEGORIA_DO_TIPO,
  tipoDaCategoria,
} from '../../core/models/calendario.model';
import { ToastService } from '../../shared/services/toast.service';
@Directive()
export class MonthlyPage implements OnInit {
  readonly statusLabel = statusLabel;
  readonly mode = signal<'missas' | 'escalas' | 'ultima'>('missas');
  readonly api = inject(CALENDARIO_API);
  readonly id = input<string>();
  private router = inject(Router);
  readonly auth = inject(AuthService);
  readonly instituicao = inject(InstituicaoService);
  readonly members = inject(MembroService);
  readonly toast = inject(ToastService);
  can(codigo: string, pastoral?: number) {
    return pode(this.auth.currentUser(), codigo, pastoral ?? this.scope());
  }
  readonly manager = computed(() => hasRole(this.auth.currentUser(), MANAGER_ROLES));
  readonly title = computed(() =>
    this.mode() === 'missas'
      ? 'Missas'
      : this.mode() === 'escalas'
        ? 'Escalas'
        : 'Missa de última hora',
  );
  year = new Date().getFullYear();
  month = new Date().getMonth() + 1;
  readonly monthState = signal<EscalaMes | null>(null);
  readonly masses = signal<Missa[]>([]);
  readonly hasMasses = signal(false);
  readonly schedule = signal<MissaEscala[]>([]);
  readonly pastorals = signal<PastoralItem[]>([]);
  readonly communities = signal<ComunidadeEscolha[]>([]);
  readonly weekly = signal<HorarioSemanal[]>([]);
  readonly busy = signal(false);
  readonly error = signal('');
  pastoral = 0;
  help = false;
  choice = false;
  generation = false;
  editor = false;
  weeklyEditor = false;
  selected = signal<MissaEscala | null>(null);
  /** Pop-up de confirmação. `perigo` troca "Não/Sim" por "Cancelar" e um botão vermelho. */
  confirmation: {
    text: string;
    action: () => Promise<void>;
    titulo?: string;
    botao?: string;
    perigo?: boolean;
  } | null = null;
  opening = false;
  deadline = '';
  editingId?: number;
  form = this.blank();
  memberSearch = '';
  convocados: number[] = [];
  readonly sciences = signal<CienciaMembro[]>([]);
  createdId?: number;
  readonly locked = computed(() => this.monthState()?.status_calendario === 'HOMOLOGADO');
  readonly editableScale = computed(() => this.monthState()?.status_escala === 'EM_MONTAGEM');
  private readonly now = toSignal(timer(0, 1000).pipe(map(() => Date.now())), {
    initialValue: Date.now(),
  });
  readonly collectionClosed = computed(() => {
    const m = this.monthState();
    return (
      m?.status_escala === 'EM_MONTAGEM' ||
      (m?.status_escala === 'EM_COLETA' &&
        !!m.fim_coleta &&
        new Date(m.fim_coleta).getTime() <= this.now())
    );
  });
  readonly colors: CorLiturgica[] = ['VERDE', 'BRANCO', 'VERMELHO', 'ROXO', 'ROSA'];
  readonly weekdays = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  readonly hours = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
  readonly minutes = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));
  get days() {
    return Array.from({ length: new Date(this.year, this.month, 0).getDate() }, (_, i) => i + 1);
  }
  get cells() {
    const cells = [...Array(new Date(this.year, this.month - 1, 1).getDay()).fill(0), ...this.days];
    return [...cells, ...Array((7 - (cells.length % 7)) % 7).fill(0)];
  }
  get monthName() {
    return new Date(this.year, this.month - 1).toLocaleDateString('pt-BR', { month: 'long' });
  }
  get monthLabel() {
    return new Date(this.year, this.month - 1).toLocaleDateString('pt-BR', {
      month: 'long',
      year: 'numeric',
    });
  }
  get filteredMembers() {
    const name = this.pastorals().find((p) => p.id === this.pastoral)?.nome;
    return this.members
      .ativos()
      .filter(
        (m) =>
          (!name || m.pastoral === name) &&
          m.nome
            .toLocaleLowerCase('pt-BR')
            .includes(this.memberSearch.trim().toLocaleLowerCase('pt-BR')),
      );
  }
  blank() {
    return {
      day: 1,
      hour: '19',
      minute: '00',
      nome: 'Missa Semanal',
      cor_liturgica: 'VERDE' as CorLiturgica,
      tipo_missa: 'COMUM' as TipoMissa,
      categoria: 'Missa Semanal',
      dia_semana: 0,
      vagas: [] as Vaga[],
      comunidade_id: null as number | null,
      comunidade_nome: null as string | null,
      comunidade_sigla: null as string | null,
      /** Celebração do calendário litúrgico escolhida (só Missas). */
      celebracao_id: null as number | null,
    };
  }
  async ngOnInit() {
    await this.load();
    if (this.mode() === 'ultima' && this.id() && /^[1-9]\d*$/.test(this.id()!)) {
      this.createdId = Number(this.id());
      await this.reloadSciences();
    }
  }
  async run(action: () => Promise<void>) {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      await action();
    } catch (e) {
      const err = e as { error?: { detail?: string } };
      this.error.set(err.error?.detail ?? 'Não foi possível concluir. Tente novamente.');
      this.toast.error(this.error());
    } finally {
      this.busy.set(false);
    }
  }
  async load() {
    await this.run(async () => {
      this.hasMasses.set(false);
      this.monthState.set(null);
      this.masses.set([]);
      this.schedule.set([]);
      // Pastorais, mês e (na última hora) membros não dependem um do outro: busca em paralelo.
      const temComunidadesEscolha =
        typeof (this.api as { comunidadesEscolha?: unknown }).comunidadesEscolha === 'function';
      const [pastorais, ms, , comunidades] = await Promise.all([
        firstValueFrom(this.api.pastoraisEscolha()),
        firstValueFrom(this.api.meses(this.year, this.month)),
        this.mode() === 'ultima' ? firstValueFrom(this.members.listar()) : Promise.resolve(null),
        this.instituicao.usaComunidades() && temComunidadesEscolha
          ? firstValueFrom(this.api.comunidadesEscolha()).catch(() => [])
          : Promise.resolve([]),
      ]);
      this.communities.set(comunidades);
      this.pastorals.set(
        this.mode() === 'escalas'
          ? pastorais.filter((p) => pode(this.auth.currentUser(), 'escalas.consultar', p.id))
          : pastorais,
      );
      if (this.mode() === 'ultima') {
        this.form.vagas = this.pastorals().map((p) => ({
          pastoral_id: p.id,
          pastoral_nome: p.nome,
          vagas: this.form.vagas.find((v) => v.pastoral_id === p.id)?.vagas ?? 0,
        }));
      }
      this.monthState.set(ms[0] ?? null);
      if (ms[0]) await this.refresh();
    });
  }
  async refresh() {
    this.masses.set([]);
    this.schedule.set([]);
    const m = this.monthState();
    if (!m) return;
    if (this.mode() === 'escalas') {
      const s = await firstValueFrom(this.api.escala(m.id, this.scope()));
      this.schedule.set(s.missas);
    } else {
      const masses = await firstValueFrom(this.api.missas(m.id));
      this.hasMasses.set(masses.length > 0);
      this.masses.set(
        masses.filter(
          (m) =>
            !this.scope() || m.vagas.some((v) => v.pastoral_id === this.scope() && v.vagas > 0),
        ),
      );
    }
  }
  scope() {
    return this.pastoral || undefined;
  }
  async ensureMonth() {
    if (!this.monthState()) {
      try {
        this.monthState.set(await firstValueFrom(this.api.criarMes(this.year, this.month)));
      } catch (e) {
        if ((e as { status: number }).status !== 409) throw e;
        this.monthState.set((await firstValueFrom(this.api.meses(this.year, this.month)))[0]);
      }
    }
    return this.monthState()!;
  }
  openDay(day: number) {
    if (this.mode() !== 'missas' || this.locked()) return;
    this.openEditor();
    this.form.day = day;
  }
  dayLabel(day: number) {
    return `${String(day).padStart(2, '0')} · ${this.weekdays[new Date(this.year, this.month - 1, day).getDay()]}`;
  }
  filled(m: Missa | MissaEscala) {
    return 'escalados' in m ? m.escalados.length : 0;
  }
  async move(delta: number) {
    const d = new Date(this.year, this.month - 1 + delta, 1);
    this.year = d.getFullYear();
    this.month = d.getMonth() + 1;
    await this.load();
  }
  async filter(p: number) {
    if (this.busy()) return;
    this.pastoral = p;
    await this.run(() => this.refresh());
  }
  slots(day: number) {
    return (this.mode() === 'escalas' ? this.schedule() : this.masses())
      .filter((m) => Number(m.data.slice(8, 10)) === day)
      .sort((a, b) => a.data.localeCompare(b.data));
  }
  time(data: string) {
    return data.slice(11, 16);
  }
  vacancy(m: { vagas: Vaga[] }) {
    return m.vagas
      .filter((v) => !this.scope() || v.pastoral_id === this.scope())
      .reduce((n, v) => n + v.vagas, 0);
  }
  color(m: Missa | MissaEscala) {
    return 'cor_liturgica' in m ? m.cor_liturgica.toLowerCase() : 'branco';
  }
  category(m: { tipo_missa: TipoMissa; data?: string }) {
    return CATEGORIA_DO_TIPO[m.tipo_missa] ?? CATEGORIA_DO_TIPO.DOMINICAL;
  }
  open(m?: Missa | MissaEscala) {
    if (this.mode() === 'escalas') {
      this.selected.set(m as MissaEscala);
      return;
    }
    this.openEditor(m as Missa | undefined);
  }
  openEditor(m?: Missa) {
    this.error.set('');
    this.choice = false;
    this.weeklyEditor = false;
    this.editingId = m?.id;
    this.form = this.blank();
    this.form.vagas = this.pastorals().map((p) => ({
      pastoral_id: p.id,
      pastoral_nome: p.nome,
      vagas: m?.vagas.find((v) => v.pastoral_id === p.id)?.vagas ?? 0,
    }));
    if (m)
      Object.assign(this.form, {
        day: Number(m.data.slice(8, 10)),
        hour: m.data.slice(11, 13),
        minute: m.data.slice(14, 16),
        nome: m.nome,
        cor_liturgica: m.cor_liturgica,
        tipo_missa: m.tipo_missa,
        categoria: this.category(m),
        comunidade_id: m.comunidade_id ?? null,
        comunidade_nome: m.comunidade_nome ?? null,
        comunidade_sigla: m.comunidade_sigla ?? null,
      });
    this.editor = true;
  }
  async openGeneration() {
    this.choice = false;
    await this.run(async () => {
      this.weekly.set(await firstValueFrom(this.api.horarios()));
      this.generation = true;
    });
  }
  editWeekly(h?: HorarioSemanal) {
    this.openEditor();
    this.weeklyEditor = true;
    this.editingId = h?.id;
    if (h)
      Object.assign(this.form, {
        ...structuredClone(h),
        categoria: this.category(h),
        hour: h.hora.slice(0, 2),
        minute: h.hora.slice(3, 5),
        comunidade_id: h.comunidade_id ?? null,
        comunidade_nome: h.comunidade_nome ?? null,
        comunidade_sigla: h.comunidade_sigla ?? null,
        vagas: this.pastorals().map((p) => ({
          pastoral_id: p.id,
          pastoral_nome: p.nome,
          vagas: h.vagas.find((v) => v.pastoral_id === p.id)?.vagas ?? 0,
        })),
      });
  }
  temComunidadeNaLista(id: number | null) {
    return id != null && this.communities().some((c) => c.id === id);
  }
  payload() {
    return {
      nome: this.form.nome.trim(),
      cor_liturgica: this.form.cor_liturgica,
      tipo_missa: tipoDaCategoria(this.form.categoria),
      vagas: this.form.vagas.map((v) => ({ pastoral_id: v.pastoral_id, vagas: Number(v.vagas) })),
      ...(this.instituicao.usaComunidades() || this.form.comunidade_id !== null
        ? { comunidade_id: this.form.comunidade_id }
        : {}),
    };
  }
  async save() {
    if (
      !this.form.nome.trim() ||
      this.form.vagas.some((v) => !Number.isInteger(Number(v.vagas)) || Number(v.vagas) < 0)
    ) {
      this.toast.error('Informe o nome e vagas inteiras a partir de zero.');
      return;
    }
    await this.run(async () => {
      const fields = this.payload();
      if (this.weeklyEditor) {
        await firstValueFrom(
          this.api.salvarHorario(
            {
              ...fields,
              dia_semana: Number(this.form.dia_semana),
              hora: `${this.form.hour}:${this.form.minute}`,
            },
            this.editingId,
          ),
        );
        this.editor = false;
        this.weekly.set(await firstValueFrom(this.api.horarios()));
      } else {
        const month = await this.ensureMonth();
        await firstValueFrom(
          this.api.salvarMissa(
            { ...fields, escala_mes: month.id, data: this.date() },
            this.editingId,
          ),
        );
        this.editor = false;
        await this.refresh();
      }
      this.editor = false;
      this.toast.success('Salvo com sucesso.');
    });
  }
  date() {
    return `${this.year}-${String(this.month).padStart(2, '0')}-${String(this.form.day).padStart(2, '0')}T${this.form.hour}:${this.form.minute}:00-03:00`;
  }
  /** Abre o calendário nativo ao tocar em qualquer parte do campo de data (no celular só o ícone abria). */
  abrirCalendario(evento: Event) {
    try {
      (evento.target as HTMLInputElement).showPicker?.();
    } catch {
      /* navegador sem showPicker ou campo desabilitado: segue o comportamento padrão */
    }
  }
  ask(
    text: string,
    action: () => Promise<void>,
    opcoes: { titulo?: string; botao?: string; perigo?: boolean } = {},
  ) {
    this.confirmation = { text, action, ...opcoes };
  }
  async confirm() {
    const c = this.confirmation;
    if (!c) return;
    await this.run(async () => {
      const previous = this.toast.toasts();
      await c.action();
      this.confirmation = null;
      if (this.toast.toasts() === previous) this.toast.success('Operação concluída.');
    });
  }
  removeMass() {
    this.ask(
      'A missa será removida do calendário, junto com os servidores escalados e as disponibilidades marcadas para ela. Essa ação não pode ser desfeita.',
      async () => {
        await firstValueFrom(this.api.excluirMissa(this.editingId!));
        this.confirmation = null;
        this.editor = false;
        this.toast.success('Missa excluída.');
        await this.refresh();
      },
      { titulo: 'Excluir esta missa?', botao: 'Excluir missa', perigo: true },
    );
  }
  removeWeekly(h: HorarioSemanal) {
    this.ask('Excluir este horário semanal?', async () => {
      await firstValueFrom(this.api.excluirHorario(h.id));
      this.confirmation = null;
      this.weekly.set(await firstValueFrom(this.api.horarios()));
    });
  }
  action(
    acao: Parameters<CalendarioApi['acaoMes']>[1],
    text: string,
    opcoes: { titulo?: string; botao?: string; perigo?: boolean } = {},
  ) {
    this.ask(
      text,
      async () => {
        const m = await this.ensureMonth();
        const r = await firstValueFrom(
          this.api.acaoMes(
            m.id,
            acao,
            acao === 'abrir-coleta'
              ? { fim_coleta: this.deadline + ':00-03:00' }
              : acao === 'gerar-escala-previa'
                ? { pastoral: this.scope() }
                : undefined,
          ),
        );
        this.confirmation = null;
        if ('criadas' in r)
          this.toast.info(`${r.criadas} missas criadas; ${r.mantidas.length} mantidas.`);
        else this.monthState.set(r);
        this.generation = false;
        this.opening = false;
        await this.refresh();
      },
      opcoes,
    );
  }
  async download(comunidadeId?: number) {
    await this.run(async () => {
      const blob = await firstValueFrom(
        this.api.pdf(this.monthState()!.id, this.scope(), comunidadeId),
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `escala-${this.year}-${this.month}.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
  }
  toggleMember(id: number) {
    this.convocados = this.convocados.includes(id)
      ? this.convocados.filter((x) => x !== id)
      : [...this.convocados, id];
  }
  summon() {
    if (
      !this.form.nome.trim() ||
      !this.convocados.length ||
      !/^([01]\d|2[0-3])$/.test(this.form.hour) ||
      !/^[0-5]\d$/.test(this.form.minute) ||
      this.form.vagas.some((v) => !Number.isInteger(Number(v.vagas)) || Number(v.vagas) < 0)
    ) {
      this.toast.error('Informe o nome e selecione os membros.');
      return;
    }
    this.ask('Criar a missa e convocar os membros selecionados?', async () => {
      const m = await this.ensureMonth();
      const result = await firstValueFrom(
        this.api.ultimaHora({
          ...this.payload(),
          data: this.date(),
          escala_mes: m.id,
          membros: this.convocados,
        }),
      );
      this.confirmation = null;
      this.createdId = result.id;
      this.sciences.set(await firstValueFrom(this.api.ciencias(result.id)));
      this.toast.success(
        'Convocação enviada. Os servidores recebem o link de ciência no WhatsApp.',
      );
      await this.refresh();
    });
  }
  async reloadSciences() {
    if (this.createdId)
      await this.run(async () =>
        this.sciences.set(await firstValueFrom(this.api.ciencias(this.createdId!))),
      );
  }
}
