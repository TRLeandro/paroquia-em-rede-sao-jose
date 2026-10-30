import { Component, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MonthlyPage } from '../mvp/monthly-page';
import { MembroResumo } from '../../core/models/membro.model';
import { TipoMissa } from '../../core/models/mvp.model';

@Component({
  selector: 'app-ultima-hora',
  imports: [CommonModule, FormsModule],
  templateUrl: './ultima-hora.html',
  styleUrl: './ultima-hora.css',
})
export class UltimaHoraComponent extends MonthlyPage {
  override readonly mode = signal<'missas' | 'escalas' | 'ultima'>('ultima');
  readonly filtroAberto = signal(false);
  /** Fecha o pop-up; `criada` indica que uma missa foi criada (a grade de Missas recarrega). */
  readonly fechar = output<boolean>();
  fecharPopup() {
    this.fechar.emit(!!this.createdId);
  }
  readonly categoriasUH = ['Missa Exequial', 'Missa Votiva', 'Solenidade', 'Missa Semanal'];

  constructor() {
    super();
    const hoje = new Date();
    this.form.day = hoje.getDate();
    this.form.nome = '';
    this.form.categoria = 'Missa Exequial';
  }

  get dataISO() {
    return `${this.year}-${String(this.month).padStart(2, '0')}-${String(this.form.day).padStart(2, '0')}`;
  }
  setData(valor: string) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor ?? '');
    if (!m) return;
    const [ano, mes, dia] = [Number(m[1]), Number(m[2]), Number(m[3])];
    if (ano !== this.year || mes !== this.month) {
      this.year = ano;
      this.month = mes;
      // O mês da missa muda: o mês da escala é buscado (ou criado) ao convocar.
      this.monthState.set(null);
    }
    this.form.day = dia;
  }
  override payload() {
    const tipo: TipoMissa = this.form.categoria === 'Solenidade' ? 'SOLENE' : 'COMUM';
    return { ...super.payload(), tipo_missa: tipo };
  }
  totalVagas() {
    return this.form.vagas.reduce((n, v) => n + (Number(v.vagas) || 0), 0);
  }
  resumoVagas() {
    return this.form.vagas
      .map((v) => {
        const sel = this.members
          .ativos()
          .filter((m) => m.pastoral === v.pastoral_nome && this.convocados.includes(m.id)).length;
        return `${v.pastoral_nome} ${sel} de ${Number(v.vagas) || 0}`;
      })
      .join(' · ');
  }
  filtroLabel() {
    return this.pastorals().find((p) => p.id === this.pastoral)?.nome ?? 'Todos';
  }
  contar(nome: string) {
    return this.members.ativos().filter((m) => m.pastoral === nome).length;
  }
  infoMembro(m: MembroResumo) {
    const partes = [m.pastoral];
    if (m.idade !== null) partes.push(`${m.idade} anos`);
    if (m.responsavel?.nome) partes.push(`resp. ${m.responsavel.nome}`);
    return partes.join(' · ');
  }
  textoBotao() {
    return this.convocados.length === 0 ? 'Selecione quem convocar' : 'Criar missa';
  }
  ini(nome: string) {
    const p = nome.trim().split(/\s+/);
    return ((p[0]?.[0] ?? '') + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase();
  }
}
