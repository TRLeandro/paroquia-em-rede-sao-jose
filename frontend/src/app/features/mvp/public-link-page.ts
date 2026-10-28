import { Directive, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { MVP_API } from '../../core/services/mvp-api';
import { Ciencia, Disponibilidade } from '../../core/models/mvp.model';
import { environment } from '../../../environments/environment';
@Directive()
export class PublicLinkPage implements OnInit {
  private api = inject(MVP_API);
  private route = inject(ActivatedRoute);
  readonly isScience: boolean = false;
  readonly mock = environment.useMock;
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
    const groups = new Map<number, Disponibilidade['missas']>();
    for (const m of [...(this.data()?.missas ?? [])].sort((a, b) => a.data.localeCompare(b.data))) {
      const day = Number(m.data.slice(8, 10));
      const offset = new Date(this.data()!.ano, this.data()!.mes - 1, 1).getDay();
      const week = Math.floor((day + offset - 1) / 7);
      groups.set(week, [...(groups.get(week) ?? []), m]);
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
    return days ? `${days} dias e ${hours} horas` : hours ? `${hours} horas` : `${minutes} minutos`;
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
