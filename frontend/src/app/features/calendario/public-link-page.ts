import { Directive, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { CALENDARIO_API } from '../../core/services/calendario-api';
import { InstituicaoService } from '../../core/instituicao/instituicao.service';
import { Ciencia, Disponibilidade } from '../../core/models/calendario.model';
@Directive()
export class PublicLinkPage implements OnInit {
  private api = inject(CALENDARIO_API);
  private route = inject(ActivatedRoute);
  readonly instituicao = inject(InstituicaoService);
  readonly isScience: boolean = false;
  private token = this.route.snapshot.paramMap.get('token') ?? '';
  readonly data = signal<Disponibilidade | null>(null);
  readonly science = signal<Ciencia | null>(null);
  readonly state = signal<'loading' | 'ready' | 'invalid' | 'expired' | 'unavailable'>('loading');
  readonly selected = signal<number[]>([]);
  readonly busy = signal(false);
  readonly saved = signal(false);
  readonly error = signal('');
  get monthName() {
    const d = this.data();
    return d ? new Date(d.ano, d.mes - 1).toLocaleDateString('pt-BR', { month: 'long' }) : '';
  }
  get weeks() {
    const data = this.data();
    if (!data) return [];
    const offset = new Date(data.ano, data.mes - 1, 1).getDay();
    const groups = new Map<number, Disponibilidade['missas']>();
    for (const m of [...data.missas].sort((a, b) => a.data.localeCompare(b.data))) {
      const day = Number(m.data.slice(8, 10));
      const week = Math.floor((day + offset - 1) / 7);
      const group = groups.get(week);
      if (group) group.push(m);
      else groups.set(week, [m]);
    }
    return [...groups.entries()].map(([id, missas]) => ({ id, missas }));
  }
  get calendar() {
    const d = this.data();
    return d
      ? [
          ...Array(new Date(d.ano, d.mes - 1, 1).getDay()).fill(0),
          ...Array.from({ length: new Date(d.ano, d.mes, 0).getDate() }, (_, i) => i + 1),
        ]
      : [];
  }
  get remaining() {
    const minutes = Math.max(
      0,
      Math.ceil((new Date(this.data()?.fim_coleta ?? '').getTime() - Date.now()) / 60000),
    );
    const days = Math.floor(minutes / 1440),
      hours = Math.floor((minutes % 1440) / 60);
    const dd = `${days} ${days === 1 ? 'dia' : 'dias'}`;
    const hh = `${hours} ${hours === 1 ? 'hora' : 'horas'}`;
    return days
      ? `${dd} e ${hh}`
      : hours
        ? hh
        : `${minutes} ${minutes === 1 ? 'minuto' : 'minutos'}`;
  }
  /** Coleta dura 5 dias (RF 6.4): o medidor mostra quanto do prazo já passou. */
  private readonly janelaMs = 5 * 24 * 60 * 60 * 1000;
  private get fim() {
    return new Date(this.data()?.fim_coleta ?? '').getTime();
  }
  get prazoPct() {
    const restante = Math.max(0, this.fim - Date.now());
    return Math.min(100, Math.max(0, 100 - (100 * restante) / this.janelaMs));
  }
  get prazoTexto() {
    const restante = Math.max(0, this.fim - Date.now());
    const dia = Math.min(5, Math.max(1, 5 - Math.floor(restante / 86400000)));
    return `Dia ${dia} de 5. Depois disso o link expira e a escala é montada.`;
  }
  get prazoDia() {
    const f = new Date(this.fim);
    return isNaN(f.getTime())
      ? ''
      : f.toLocaleDateString('pt-BR', {
          day: '2-digit',
          month: '2-digit',
          timeZone: 'America/Sao_Paulo',
        });
  }
  get prazoCurto() {
    const f = new Date(this.fim);
    if (isNaN(f.getTime())) return '';
    const hora = f
      .toLocaleTimeString('pt-BR', {
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'America/Sao_Paulo',
      })
      .replace(':', 'h');
    return `${this.prazoDia}, ${hora}`;
  }
  get mesAno() {
    const d = this.data();
    if (!d) return '';
    const m = this.monthName;
    return `${m.charAt(0).toUpperCase() + m.slice(1)} ${d.ano}`;
  }
  /** Chegada 30 minutos antes da celebração, como nos avisos da pastoral. */
  chegada() {
    const d = new Date(this.science()?.missa?.data ?? '');
    if (isNaN(d.getTime())) return '';
    return new Date(d.getTime() - 30 * 60000).toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'America/Sao_Paulo',
    });
  }
  primeiroNome(nome?: string | null) {
    return (nome ?? '').trim().split(/\s+/)[0] ?? '';
  }
  dow(data: string) {
    const d = new Date(data).toLocaleDateString('pt-BR', {
      weekday: 'short',
      timeZone: 'America/Sao_Paulo',
    });
    return (d.charAt(0).toUpperCase() + d.slice(1)).replace('.', '');
  }
  intervalo(semana: number) {
    const d = this.data();
    if (!d) return '';
    const offset = new Date(d.ano, d.mes - 1, 1).getDay();
    const ultimo = new Date(d.ano, d.mes, 0).getDate();
    const ini = Math.max(1, semana * 7 - offset + 1);
    const fim = Math.min(ultimo, semana * 7 - offset + 7);
    const mes = new Date(d.ano, d.mes - 1)
      .toLocaleDateString('pt-BR', { month: 'short' })
      .replace('.', '');
    return `${ini} a ${fim} ${mes}`;
  }
  hasMass(day: number) {
    return this.data()?.missas.some((m) => Number(m.data.slice(8, 10)) === day) ?? false;
  }
  scrollToDay(day: number) {
    const data = this.data();
    if (!data) return;
    const offset = new Date(data.ano, data.mes - 1, 1).getDay();
    document
      .getElementById(`semana-${Math.floor((day + offset - 1) / 7)}`)
      ?.scrollIntoView({ block: 'start' });
  }
  marked(day: number) {
    return this.data()?.missas.some(
      (m) => Number(m.data.slice(8, 10)) === day && this.selected().includes(m.id),
    );
  }
  async ngOnInit() {
    await this.load();
  }
  async load() {
    this.state.set('loading');
    this.error.set('');
    try {
      if (this.isScience) this.science.set(await firstValueFrom(this.api.ciencia(this.token)));
      else {
        const d = await firstValueFrom(this.api.disponibilidade(this.token));
        this.data.set(d);
        this.selected.set([...d.selecionadas]);
      }
      this.state.set('ready');
    } catch (e) {
      this.fail(e);
    }
  }
  private fail(e: unknown) {
    const status = (e as { status?: number }).status;
    this.state.set(status === 404 ? 'invalid' : status === 410 ? 'expired' : 'unavailable');
  }
  toggle(id: number) {
    this.saved.set(false);
    this.selected.update((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
  }
  async save() {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      if (this.isScience) this.science.set(await firstValueFrom(this.api.confirmar(this.token)));
      else {
        const d = await firstValueFrom(this.api.responder(this.token, this.selected()));
        this.data.set(d);
        this.selected.set(d.selecionadas);
      }
      this.saved.set(true);
    } catch (e) {
      if ([404, 410].includes((e as { status: number }).status)) this.fail(e);
      else this.error.set('Não foi possível salvar. Tente novamente.');
    } finally {
      this.busy.set(false);
    }
  }
}
