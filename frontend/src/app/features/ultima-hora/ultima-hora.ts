import { Component, input, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MonthlyPage } from '../calendario/monthly-page';
import { MembroResumo } from '../../core/models/membro.model';
import { Missa, TipoMissa } from '../../core/models/calendario.model';
import { firstValueFrom } from 'rxjs';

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
  /** Missa de última hora já criada: abre só para consultar as ciências. */
  readonly missa = input<Missa | null>(null);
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

  override async ngOnInit() {
    const m = this.missa();
    if (!m) return super.ngOnInit();
    this.year = Number(m.data.slice(0, 4));
    this.month = Number(m.data.slice(5, 7));
    Object.assign(this.form, {
      day: Number(m.data.slice(8, 10)),
      hour: m.data.slice(11, 13),
      minute: m.data.slice(14, 16),
      nome: m.nome,
      categoria: m.tipo_missa === 'SOLENE' ? 'Solenidade' : 'Missa Exequial',
      vagas: m.vagas.map((v) => ({ ...v })),
    });
    this.createdId = m.id;
    await this.load();
    await this.reloadSciences();
  }
  excluir() {
    this.ask(
      'A missa de última hora será removida, junto com as convocações e as ciências registradas. Essa ação não pode ser desfeita.',
      async () => {
        await firstValueFrom(this.api.excluirMissa(this.createdId!));
        this.confirmation = null;
        this.toast.success('Missa excluída.');
        this.fechar.emit(true);
      },
      { titulo: 'Excluir esta missa?', botao: 'Excluir missa', perigo: true },
    );
  }
  cientes() {
    return this.sciences().filter((c) => c.confirmado_em).length;
  }
  resumoCiencias() {
    const total = this.sciences().length;
    const ok = this.sciences().filter((c) => c.confirmado_em).length;
    return `${ok} de ${total} com ciência`;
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
    if (m.lgpd_aceito === false) partes.push('termo LGPD pendente');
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
