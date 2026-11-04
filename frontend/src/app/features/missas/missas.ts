import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MonthlyPage } from '../mvp/monthly-page';
import { UltimaHoraComponent } from '../ultima-hora/ultima-hora';
import { ActivatedRoute } from '@angular/router';
import { inject } from '@angular/core';
import { Missa, MissaEscala, Vaga } from '../../core/models/mvp.model';

@Component({
  selector: 'app-missas',
  imports: [CommonModule, FormsModule, UltimaHoraComponent],
  templateUrl: './missas.html',
  styleUrl: './missas.css',
})
export class MissasComponent extends MonthlyPage {
  override readonly mode = signal<'missas' | 'escalas' | 'ultima'>('missas');
  readonly homologarAberto = signal(false);
  /** Pop-up de missa de última hora (antes era uma tela própria). */
  readonly ultimaAberta = signal(!!inject(ActivatedRoute).snapshot?.queryParamMap?.get('ultima'));
  /** Missa de última hora aberta para consultar as ciências. */
  readonly ultimaMissa = signal<Missa | null>(null);
  override open(m?: Missa | MissaEscala) {
    if (m && 'ultima_hora' in m && m.ultima_hora && 'cor_liturgica' in m) {
      this.ultimaMissa.set(m);
      return;
    }
    super.open(m);
  }
  async fecharUltima(criada: boolean) {
    this.ultimaAberta.set(false);
    this.ultimaMissa.set(null);
    if (criada) await this.run(() => this.refresh());
  }
  readonly infoGrade = signal(false);
  readonly categorias = ['Missa Dominical', 'Missa Semanal', 'Vigília Dominical', 'Solenidade'];
  readonly diasSemana = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

  get monthTitle() {
    const t = this.monthLabel.replace(' de ', ' ');
    return t.charAt(0).toUpperCase() + t.slice(1);
  }
  isToday(day: number) {
    const h = new Date();
    return h.getFullYear() === this.year && h.getMonth() + 1 === this.month && h.getDate() === day;
  }
  diaSemana(i: number) {
    return this.diasSemana[i] ?? '';
  }
  vagaDe(vagas: Vaga[], pastoral: number) {
    return vagas.find((v) => v.pastoral_id === pastoral)?.vagas ?? 0;
  }
  gradeCols() {
    const n = this.pastorals().length;
    return `90px 64px minmax(140px,1fr) ${'84px '.repeat(n)}176px`;
  }
  async homologar() {
    // A confirmação é o próprio pop-up "Homologar o calendário?"; executa a ação sem um segundo pop-up.
    this.action('homologar-calendario', '');
    const pendente = this.confirmation;
    this.confirmation = null;
    if (!pendente) return;
    await this.run(async () => {
      await pendente.action();
      this.homologarAberto.set(false);
      this.toast.success('Calendário homologado.');
    });
  }
  /** Dias com missa, para a lista do celular. */
  diasAgenda() {
    return this.days.filter((d) => this.slots(d).length > 0);
  }
  diaCurto(day: number) {
    return this.weekdays[new Date(this.year, this.month - 1, day).getDay()];
  }
}
