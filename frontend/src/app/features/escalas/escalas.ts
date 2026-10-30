import { Component, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MonthlyPage } from '../mvp/monthly-page';
import { MvpDialogComponent } from '../../shared/components/mvp-dialog/mvp-dialog';
import { MissaEscala, StatusEscala } from '../../core/models/mvp.model';

type Filtro = 'all' | 'vaga' | 'fds' | 'solene';

@Component({
  selector: 'app-escalas',
  imports: [CommonModule, FormsModule, MvpDialogComponent],
  templateUrl: './escalas.html',
  styleUrl: './escalas.css',
})
export class EscalasComponent extends MonthlyPage {
  override readonly mode = signal<'missas' | 'escalas' | 'ultima'>('escalas');
  readonly filtro = signal<Filtro>('all');
  readonly filtroAberto = signal(false);
  readonly pastoralDlg = signal(false);
  readonly infoAberta = signal(false);
  private readonly pastoralSel = signal(0);

  readonly statusBadge = computed(() => {
    const mapa: Record<StatusEscala, [string, string, string]> = {
      RASCUNHO: ['Rascunho', 'b-neutral', ''],
      EM_COLETA: ['Coleta aberta', 'b-navy', 'd-navy'],
      EM_MONTAGEM: ['Em montagem', 'b-navy', 'd-navy'],
      AGUARDANDO_PAROCO: [
        this.manager() ? 'Aguardando você' : 'Aguardando o pároco',
        'b-gold',
        'd-gold',
      ],
      PUBLICADA: ['Publicada', 'b-green', 'd-green'],
    };
    const [label, cls, dot] = mapa[this.monthState()?.status_escala ?? 'RASCUNHO'];
    return { label, cls, dot };
  });
  readonly pastoralShort = computed(
    () => this.pastorals().find((p) => p.id === this.pastoralSel())?.nome ?? 'Todas',
  );
  readonly pastoralFull = computed(() => {
    if (!this.manager()) {
      const nome = this.auth.currentUser()?.pastoral_nome;
      return nome ? 'Pastoral dos ' + nome : '';
    }
    const p = this.pastorals().find((x) => x.id === this.pastoralSel());
    return p ? 'Pastoral dos ' + p.nome : 'Todas as pastorais';
  });
  readonly vagasAbertas = computed(() =>
    this.schedule().reduce((n, m) => n + Math.max(0, this.vacancy(m) - m.escalados.length), 0),
  );
  readonly filtros = computed(() =>
    (
      [
        ['all', 'Todas'],
        ['vaga', 'Com vaga'],
        ['fds', 'Fim de semana'],
        ['solene', 'Solenes'],
      ] as [Filtro, string][]
    ).map(([id, label]) => ({
      id,
      label,
      n: this.schedule().filter((m) => this.combinaCom(m, id)).length,
    })),
  );
  readonly filtroAtual = computed(() => this.filtros().find((f) => f.id === this.filtro())!);
  readonly notaBloqueio = computed(() => {
    const st = this.monthState()?.status_escala;
    if (st === 'PUBLICADA') return 'Escala publicada: os servidores já receberam a convocação.';
    if (st === 'AGUARDANDO_PAROCO') return 'Escala enviada ao pároco; aguardando aprovação.';
    return 'A escala só pode ser editada depois de gerada a escala prévia.';
  });

  get monthTitle() {
    const t = this.monthLabel.replace(' de ', ' ');
    return t.charAt(0).toUpperCase() + t.slice(1);
  }
  diasAgenda() {
    return this.days.filter((d) => this.slots(d).some((m) => this.combina(m as MissaEscala)));
  }
  isToday(day: number) {
    const h = new Date();
    return h.getFullYear() === this.year && h.getMonth() + 1 === this.month && h.getDate() === day;
  }
  dow(day: number) {
    return this.weekdays[new Date(this.year, this.month - 1, day).getDay()];
  }
  ini(nome: string) {
    const p = nome.trim().split(/\s+/);
    return ((p[0]?.[0] ?? '') + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase();
  }
  combina(m: {
    data: string;
    tipo_missa: string;
    vagas: { pastoral_id: number; vagas: number }[];
  }) {
    return this.combinaCom(m as MissaEscala, this.filtro());
  }
  private combinaCom(m: MissaEscala, f: Filtro) {
    if (f === 'all') return true;
    if (f === 'vaga') return this.filled(m) < this.vacancy(m);
    if (f === 'solene') return m.tipo_missa === 'SOLENE';
    const dia = new Date(this.year, this.month - 1, Number(m.data.slice(8, 10))).getDay();
    return dia === 0 || dia === 6;
  }
  // Prazo da coleta: data no seletor de data e horário em duas listas (hora e minutos).
  prazoData = '';
  prazoHora = '23';
  prazoMin = '59';
  abrirPrazo() {
    this.prazoData = '';
    this.prazoHora = '23';
    this.prazoMin = '59';
    this.deadline = '';
    this.opening = true;
  }
  montarPrazo() {
    this.deadline = /^\d{4}-\d{2}-\d{2}$/.test(this.prazoData)
      ? `${this.prazoData}T${this.prazoHora}:${this.prazoMin}`
      : '';
  }
  async escolherPastoral(id: number) {
    this.pastoralDlg.set(false);
    this.pastoralSel.set(id);
    await this.filter(id);
  }
}
