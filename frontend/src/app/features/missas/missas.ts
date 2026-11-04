import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MonthlyPage } from '../mvp/monthly-page';
import { UltimaHoraComponent } from '../ultima-hora/ultima-hora';
import { firstValueFrom } from 'rxjs';
import {
  CelebracaoLiturgica,
  GrauLiturgico,
  Missa,
  MissaEscala,
  Vaga,
} from '../../core/models/mvp.model';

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
  readonly ultimaAberta = signal(false);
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

  // ---------------------------------------------------------------- calendário litúrgico
  /** Celebrações do mês visível (vazio se o calendário do ano não foi importado). */
  readonly celebracoesMes = signal<CelebracaoLiturgica[]>([]);
  private readonly nomesGrau: Record<GrauLiturgico, string> = {
    S: 'Solenidade',
    F: 'Festa',
    M: 'Memória',
    m: 'Memória facultativa',
    '': '',
  };
  nomeGrau(g: GrauLiturgico) {
    return this.nomesGrau[g];
  }
  override async load() {
    const ano = this.year;
    const mes = this.month;
    this.celebracoesMes.set([]);
    const celebracoes = firstValueFrom(this.api.celebracoes(ano, mes)).catch(() => []);
    await super.load();
    const lista = await celebracoes;
    if (this.year === ano && this.month === mes) this.celebracoesMes.set(lista);
  }
  dataDia(day: number) {
    return `${this.year}-${String(this.month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  }
  /** Celebrações do dia, com a padrão primeiro. */
  celebracoes(day: number) {
    const data = this.dataDia(Number(day));
    return this.celebracoesMes()
      .filter((c) => c.data === data)
      .sort((a, b) => Number(b.padrao) - Number(a.padrao));
  }
  override openEditor(m?: Missa) {
    super.openEditor(m);
    this.form.celebracao_id = m?.celebracao_id ?? null;
  }
  override openDay(day: number) {
    super.openDay(day);
    if (this.editor) this.aplicarPadrao();
  }
  /** Ao escolher o dia de uma missa, sugere a celebração padrão daquele dia. */
  aplicarPadrao() {
    const padrao = this.celebracoes(Number(this.form.day))[0];
    if (padrao) this.escolherCelebracao(padrao);
    else this.form.celebracao_id = null;
  }
  escolherCelebracao(c: CelebracaoLiturgica) {
    this.form.celebracao_id = c.id;
    this.form.nome = c.nome;
    this.form.cor_liturgica = c.cor_liturgica;
    if (c.tipo_missa === 'SOLENE') this.form.categoria = 'Solenidade';
    else if (c.tipo_missa === 'DOMINICAL') this.form.categoria = this.dominicalLabel;
    else if (this.form.categoria === 'Solenidade') this.form.categoria = 'Missa Semanal';
  }
  /** Celebração personalizada: desvincula do calendário e libera título e cor. */
  personalizar(titulo: HTMLInputElement) {
    if (this.form.celebracao_id === null) return;
    this.form.celebracao_id = null;
    this.form.nome = '';
    setTimeout(() => titulo.focus());
  }
  /** Com uma celebração do calendário escolhida, título e cor vêm dela (só Personalizada libera). */
  travadoPelaCelebracao() {
    return (
      !this.weeklyEditor &&
      this.form.celebracao_id !== null &&
      this.celebracoes(Number(this.form.day)).length > 0
    );
  }
  override payload() {
    const base = super.payload();
    return this.weeklyEditor ? base : { ...base, celebracao_id: this.form.celebracao_id };
  }
}
