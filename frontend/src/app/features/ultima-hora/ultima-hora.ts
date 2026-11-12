import { Component, ElementRef, input, output, signal, viewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MonthlyPage } from '../calendario/monthly-page';
import { MembroResumo } from '../../core/models/membro.model';
import {
  CelebracaoLiturgica,
  FuncaoPastoral,
  GrauLiturgico,
  Missa,
  TipoMissa,
} from '../../core/models/calendario.model';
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
  /** Aba do pop-up: dados da celebração ou escolha dos convocados. */
  readonly aba = signal<'celebracao' | 'convocar'>('celebracao');
  private readonly pane = viewChild<ElementRef<HTMLElement>>('pane');
  /** A aba Convocar usa a altura da Celebração: trocar de aba não muda o tamanho do pop-up. */
  alturaCelebracao: number | null = null;
  trocarAba(aba: 'celebracao' | 'convocar') {
    if (this.aba() === 'celebracao')
      this.alturaCelebracao = this.pane()?.nativeElement.offsetHeight ?? null;
    this.aba.set(aba);
  }
  /** Fecha o pop-up; `criada` indica que uma missa foi criada (a grade de Missas recarrega). */
  readonly fechar = output<boolean>();
  /** Missa de última hora já criada: abre só para consultar as ciências. */
  readonly missa = input<Missa | null>(null);
  fecharPopup() {
    this.fechar.emit(!!this.createdId);
  }
  /** Dia clicado no calendário de missas (abre já com a data e a celebração do dia). */
  readonly dataInicial = input<{ ano: number; mes: number; dia: number } | null>(null);
  readonly categoriasUH = ['Missa Semanal', 'Missa Dominical', 'Solenidade', 'Outras missas'];
  readonly celebracoesMes = signal<CelebracaoLiturgica[]>([]);
  readonly funcoes = signal<FuncaoPastoral[]>([]);
  /** Função escolhida para cada convocado (null = sem função). */
  funcoesConvocados: Record<number, number | null> = {};
  private categoriaManual = false;
  private personalizadaManual = false;
  private readonly nomesGrau: Record<GrauLiturgico, string> = {
    S: 'Solenidade',
    F: 'Festa',
    M: 'Memória',
    m: 'Memória facultativa',
    '': '',
  };

  constructor() {
    super();
    const hoje = new Date();
    this.form.day = hoje.getDate();
    this.form.nome = '';
    this.form.categoria = 'Missa Semanal';
  }

  override async ngOnInit() {
    const m = this.missa();
    if (!m) {
      const d = this.dataInicial();
      if (d) {
        this.year = d.ano;
        this.month = d.mes;
        this.form.day = d.dia;
      }
      const funcoes = firstValueFrom(this.api.funcoesEscolha()).catch(() => []);
      await Promise.all([super.ngOnInit(), this.carregarCelebracoes()]);
      this.funcoes.set(await funcoes);
      this.alterarDataHora();
      return;
    }
    this.year = Number(m.data.slice(0, 4));
    this.month = Number(m.data.slice(5, 7));
    Object.assign(this.form, {
      day: Number(m.data.slice(8, 10)),
      hour: m.data.slice(11, 13),
      minute: m.data.slice(14, 16),
      nome: m.nome,
      cor_liturgica: m.cor_liturgica,
      categoria:
        m.tipo_missa === 'SOLENE'
          ? 'Solenidade'
          : m.tipo_missa === 'DOMINICAL'
            ? 'Missa Dominical'
            : m.tipo_missa === 'OUTRA'
              ? 'Outras missas'
              : 'Missa Semanal',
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
  /** Missa de última hora só a partir de hoje. */
  get hojeISO() {
    const h = new Date();
    return `${h.getFullYear()}-${String(h.getMonth() + 1).padStart(2, '0')}-${String(h.getDate()).padStart(2, '0')}`;
  }
  async setData(valor: string) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor ?? '');
    if (!m) return;
    if (valor < this.hojeISO) {
      this.toast.error('A missa de última hora precisa ser de hoje em diante.');
      return;
    }
    const [ano, mes, dia] = [Number(m[1]), Number(m[2]), Number(m[3])];
    this.form.day = dia;
    if (ano !== this.year || mes !== this.month) {
      this.year = ano;
      this.month = mes;
      // O mês da missa muda: o mês da escala é buscado (ou criado) ao convocar.
      this.monthState.set(null);
      await this.carregarCelebracoes();
    }
    this.alterarDataHora();
  }

  // ------------------------------------------------ celebração do dia (igual ao editor de missas)
  async carregarCelebracoes() {
    const [ano, mes] = [this.year, this.month];
    const proximo = new Date(ano, mes, 1);
    const [atual, seguinte] = await Promise.all([
      firstValueFrom(this.api.celebracoes(ano, mes)).catch(() => []),
      firstValueFrom(this.api.celebracoes(proximo.getFullYear(), proximo.getMonth() + 1)).catch(
        () => [],
      ),
    ]);
    if (this.year === ano && this.month === mes)
      this.celebracoesMes.set([...atual, ...seguinte.filter((c) => c.data.endsWith('-01'))]);
  }
  nomeGrau(g: GrauLiturgico) {
    return this.nomesGrau[g];
  }
  /** Celebrações do dia da missa; a missa de sábado à tarde (vigília) usa as de domingo. */
  celebracoesDoDia() {
    const dia = new Date(this.year, this.month - 1, Number(this.form.day));
    if (dia.getDay() === 6 && this.form.categoria === 'Missa Dominical')
      dia.setDate(dia.getDate() + 1);
    const data = `${dia.getFullYear()}-${String(dia.getMonth() + 1).padStart(2, '0')}-${String(dia.getDate()).padStart(2, '0')}`;
    return this.celebracoesMes()
      .filter((c) => c.data === data)
      .sort((a, b) => Number(b.padrao) - Number(a.padrao));
  }
  sugerirCategoria() {
    if (this.categoriaManual) return;
    const dia = new Date(this.year, this.month - 1, Number(this.form.day)).getDay();
    this.form.categoria =
      dia === 0 || (dia === 6 && Number(this.form.hour) >= 17)
        ? 'Missa Dominical'
        : 'Missa Semanal';
  }
  alterarDataHora() {
    this.sugerirCategoria();
    if (!this.personalizadaManual) this.aplicarPadrao();
  }
  alterarCategoria(categoria: string) {
    this.form.categoria = categoria;
    this.categoriaManual = true;
    if (!this.personalizadaManual) this.aplicarPadrao();
  }
  aplicarPadrao() {
    const padrao = this.celebracoesDoDia()[0];
    if (padrao) this.escolherCelebracao(padrao);
    else this.form.celebracao_id = null;
  }
  escolherCelebracao(c: CelebracaoLiturgica) {
    this.personalizadaManual = false;
    this.form.celebracao_id = c.id;
    this.form.nome = c.nome;
    this.form.cor_liturgica = c.cor_liturgica;
    if (c.tipo_missa === 'SOLENE' && !this.categoriaManual) this.form.categoria = 'Solenidade';
  }
  personalizar(titulo: HTMLInputElement) {
    if (this.form.celebracao_id === null) return;
    this.form.celebracao_id = null;
    this.personalizadaManual = true;
    this.form.nome = '';
    setTimeout(() => titulo.focus());
  }
  travadoPelaCelebracao() {
    return this.form.celebracao_id !== null;
  }

  // ------------------------------------------------ convocados e funções
  pastoralId(m: MembroResumo) {
    return this.pastorals().find((p) => p.nome === m.pastoral)?.id;
  }
  /** Tipo da missa pela categoria escolhida. */
  tipoMissa(): TipoMissa {
    return this.form.categoria === 'Solenidade'
      ? 'SOLENE'
      : this.form.categoria === 'Missa Dominical'
        ? 'DOMINICAL'
        : this.form.categoria === 'Outras missas'
          ? 'OUTRA'
          : 'COMUM';
  }
  /** Funções da pastoral do membro que existem na categoria desta missa. */
  funcoesDe(m: MembroResumo) {
    const id = this.pastoralId(m);
    const tipo = this.tipoMissa();
    return id
      ? this.funcoes().filter(
          (f) => f.pastoral_id === id && (!f.tipos_missa || f.tipos_missa.includes(tipo)),
        )
      : [];
  }
  convocado(id: number) {
    return this.convocados.includes(id);
  }
  /** Sem "vagas por pastoral": as vagas são os próprios convocados de cada pastoral. */
  override payload() {
    const tipo = this.tipoMissa();
    const vagas = this.pastorals().map((p) => ({
      pastoral_id: p.id,
      vagas: this.members
        .ativos()
        .filter((m) => m.pastoral === p.nome && this.convocados.includes(m.id)).length,
    }));
    // Função que não vale na categoria escolhida (trocou a categoria depois) não vai.
    const validas = new Set(
      this.funcoes()
        .filter((f) => !f.tipos_missa || f.tipos_missa.includes(tipo))
        .map((f) => f.id),
    );
    const funcoes = Object.fromEntries(
      this.convocados
        .filter(
          (id) => this.funcoesConvocados[id] != null && validas.has(this.funcoesConvocados[id]!),
        )
        .map((id) => [id, this.funcoesConvocados[id]]),
    );
    return {
      ...super.payload(),
      tipo_missa: tipo,
      vagas,
      celebracao_id: this.form.celebracao_id,
      funcoes,
    };
  }
  filtroLabel() {
    return this.pastorals().find((p) => p.id === this.pastoral)?.nome ?? 'Todos';
  }
  contar(nome: string) {
    return this.members.ativos().filter((m) => m.pastoral === nome).length;
  }
  infoMembro(m: MembroResumo) {
    const partes = [m.pastoral];
    if (m.responsavel?.nome) partes.push(`resp. ${m.responsavel.nome}`);
    if (m.lgpd_aceito === false) partes.push('termo LGPD pendente');
    return partes.join(' · ');
  }
  ini(nome: string) {
    const p = nome.trim().split(/\s+/);
    return ((p[0]?.[0] ?? '') + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase();
  }
}
