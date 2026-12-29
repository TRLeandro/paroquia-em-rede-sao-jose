import { InfoDialogoComponent } from '../../shared/components/info-dialogo/info-dialogo';
import {
  AbaEnvioManual,
  EnvioManualWhatsappComponent,
} from '../../shared/components/envio-manual-whatsapp/envio-manual-whatsapp';
import { Component, computed, effect, signal, untracked } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MonthlyPage } from '../calendario/monthly-page';
import { DialogoComponent } from '../../shared/components/dialogo/dialogo';
import {
  Escalado,
  FuncaoPastoral,
  MissaEscala,
  StatusEscala,
} from '../../core/models/calendario.model';

/** Pessoa na lista do pop-up da missa: escalada, disponível ou que não marcou. */
type Candidato = Escalado & { grupo: 'escalado' | 'disponivel' | 'nao_marcou' };

function semAcento(texto: string) {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

type Filtro = 'all' | 'vaga' | 'fds' | 'solene';

@Component({
  selector: 'app-escalas',
  imports: [
    CommonModule,
    FormsModule,
    DialogoComponent,
    InfoDialogoComponent,
    EnvioManualWhatsappComponent,
  ],
  templateUrl: './escalas.html',
  styleUrl: './escalas.css',
})
export class EscalasComponent extends MonthlyPage {
  override readonly mode = signal<'missas' | 'escalas' | 'ultima'>('escalas');
  readonly filtro = signal<Filtro>('all');
  readonly filtroAberto = signal(false);
  readonly pastoralDlg = signal(false);
  readonly pdfDlg = signal(false);
  readonly infoAberta = signal(false);
  readonly envioManualAberto = signal(false);
  readonly envioManualAba = signal<AbaEnvioManual | null>(null);
  readonly podeEnvioManual = computed(() => {
    const pastoral = this.pastoralSel() || undefined;
    return (
      this.auth.currentUser()?.whatsapp_modo === 'manual' &&
      ((this.monthState()?.status_escala === 'EM_COLETA' &&
        this.can('disponibilidades.consultar', pastoral)) ||
        this.can('lgpd.reenviar', pastoral) ||
        (!!this.monthState() && this.can('escalas.exportar_pdf', pastoral)))
    );
  });
  pdfComunidadeId: number | null = null;
  private readonly pastoralSel = signal(0);

  readonly statusBadge = computed(() => {
    const mapa: Record<StatusEscala, [string, string, string]> = {
      RASCUNHO: ['Rascunho', 'b-neutral', ''],
      EM_COLETA: ['Coleta aberta', 'b-navy', 'd-navy'],
      EM_MONTAGEM: ['Em montagem', 'b-navy', 'd-navy'],
      AGUARDANDO_APROVACAO: ['Aguardando aprovação', 'b-gold', 'd-gold'],
      PUBLICADA: ['Publicada', 'b-green', 'd-green'],
    };
    const [label, cls, dot] = mapa[this.monthState()?.status_escala ?? 'RASCUNHO'];
    return { label, cls, dot };
  });
  readonly pastoralShort = computed(
    () => this.pastorals().find((p) => p.id === this.pastoralSel())?.nome ?? 'Todas',
  );
  readonly pastoralFull = computed(() => {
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
    if (st === 'AGUARDANDO_APROVACAO')
      return 'Escala enviada para aprovação; aguardando aprovação.';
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
  abrirDownloadPdf() {
    if (!this.instituicao.usaComunidades()) {
      void this.download();
      return;
    }
    this.pdfComunidadeId = null;
    this.pdfDlg.set(true);
  }
  abrirEnvioManual(aba: AbaEnvioManual | null = null) {
    this.envioManualAba.set(aba);
    this.envioManualAberto.set(true);
  }
  async confirmarDownloadPdf() {
    await this.download(this.pdfComunidadeId ?? undefined);
    this.pdfDlg.set(false);
  }
  /** A escala já foi gerada (prévia, aguardando aprovação ou publicada). */
  temEscala() {
    const s = this.monthState()?.status_escala;
    return s === 'EM_MONTAGEM' || s === 'AGUARDANDO_APROVACAO' || s === 'PUBLICADA';
  }
  readonly gerarDlg = signal(false);
  /** Nenhum servidor escalado no mês (na pastoral filtrada). */
  // Missa de última hora já vem montada da tela de Missas: não conta aqui.
  readonly semEscalados = computed(() =>
    this.schedule().every((m) => m.ultima_hora || m.escalados.length === 0),
  );
  /** Mostra "Gerar escala prévia": coleta encerrada ou montagem, e ninguém escalado ainda. */
  podeGerarEscala() {
    const s = this.monthState()?.status_escala;
    return (
      this.can('escalas.gerar_previa') &&
      this.semEscalados() &&
      (s === 'EM_MONTAGEM' || (s === 'EM_COLETA' && this.collectionClosed()))
    );
  }
  async gerarEscala(algoritmo: 'FIFO' | 'RODIZIO') {
    await this.run(async () => {
      const m = await this.ensureMonth();
      const r = await firstValueFrom(
        this.api.acaoMes(m.id, 'gerar-escala-previa', { algoritmo, pastoral: this.scope() }),
      );
      if (!('criadas' in r)) this.monthState.set(r);
      this.gerarDlg.set(false);
      await this.refresh();
      this.toast.success(
        algoritmo === 'FIFO'
          ? 'Escala gerada: quem marcou disponibilidade primeiro foi escalado primeiro.'
          : 'Escala gerada: quem serviu menos foi escalado primeiro.',
      );
    });
  }
  readonly funcoes = signal<FuncaoPastoral[]>([]);
  override async ngOnInit() {
    // As funções não dependem do mês: busca junto com o resto da tela, não depois.
    const funcoes = (async () => {
      try {
        return await firstValueFrom(this.api.funcoesEscolha());
      } catch {
        return [];
      }
    })();
    await super.ngOnInit();
    this.funcoes.set(await funcoes);
  }
  /** Funções da pastoral que existem na categoria da missa aberta (ex.: Naveta só em solenidade). */
  funcoesDe(pastoral?: number) {
    const tipo = this.selected()?.tipo_missa;
    return pastoral
      ? this.funcoes().filter(
          (f) =>
            f.pastoral_id === pastoral && (!tipo || !f.tipos_missa || f.tipos_missa.includes(tipo)),
        )
      : [];
  }
  temFuncao(pastoral: number | undefined, funcao: number) {
    return this.funcoesDe(pastoral).some((f) => f.id === funcao);
  }
  /** Rascunho do pop-up: membro marcado e a função escolhida (null = sem função). */
  protected readonly Math = Math;
  readonly marcados = signal(new Map<number, number | null>());
  readonly busca = signal('');

  constructor() {
    super();
    // Toda vez que abre (ou recarrega) uma missa, o rascunho volta ao que está salvo.
    effect(() => {
      const m = this.selected();
      untracked(() => {
        this.marcados.set(
          new Map((m?.escalados ?? []).map((p) => [p.membro_id, p.funcao_id ?? null])),
        );
        this.busca.set('');
      });
    });
  }

  readonly candidatos = computed<Candidato[]>(() => {
    const m = this.selected();
    if (!m) return [];
    return [
      ...m.escalados.map((p) => ({ ...p, grupo: 'escalado' as const })),
      ...m.disponiveis.map((p) => ({ ...p, grupo: 'disponivel' as const })),
      ...m.outros.map((p) => ({ ...p, grupo: 'nao_marcou' as const })),
    ];
  });
  readonly candidatosVisiveis = computed(() => {
    const termo = semAcento(this.busca().trim());
    const todos = this.candidatos();
    if (termo) return todos.filter((p) => semAcento(p.nome).includes(termo));
    return todos;
  });
  /** Missa de última hora: só os convocados, filtrados pela busca. */
  readonly convocadosFiltrados = computed(() => {
    const termo = semAcento(this.busca().trim());
    const escalados = this.selected()?.escalados ?? [];
    return termo ? escalados.filter((p) => semAcento(p.nome).includes(termo)) : escalados;
  });
  readonly totalMarcados = computed(() => this.marcados().size);
  readonly alterado = computed(() => {
    const m = this.selected();
    const atual = this.marcados();
    if (!m) return false;
    if (m.escalados.length !== atual.size) return true;
    return m.escalados.some(
      (p) => !atual.has(p.membro_id) || atual.get(p.membro_id) !== (p.funcao_id ?? null),
    );
  });

  marcado(id: number) {
    return this.marcados().has(id);
  }
  podeAlternar(p: Candidato) {
    if (!this.editableScale()) return false;
    return p.grupo === 'escalado' ? this.can('escalas.remover') : this.can('escalas.adicionar');
  }
  alternar(p: Candidato) {
    if (!this.podeAlternar(p)) return;
    const novo = new Map(this.marcados());
    if (novo.has(p.membro_id)) novo.delete(p.membro_id);
    else novo.set(p.membro_id, p.grupo === 'escalado' ? (p.funcao_id ?? null) : null);
    this.marcados.set(novo);
  }
  escolherFuncao(id: number, funcao: number | null) {
    this.marcados.set(new Map(this.marcados()).set(id, funcao));
  }
  funcaoMarcada(id: number) {
    return this.marcados().get(id) ?? null;
  }

  /** Grava a diferença entre o rascunho e o que está salvo: remove, adiciona e ajusta funções. */
  async salvarMissa() {
    const missa = this.selected();
    if (!missa || !this.alterado()) return;
    const atual = this.marcados();
    const salvos = new Map(missa.escalados.map((p) => [p.membro_id, p.funcao_id ?? null]));
    await this.run(async () => {
      try {
        await this.gravarDiferenca(missa.id, salvos, atual);
      } catch (erro) {
        // Parte pode ter sido gravada: recarrega a missa para o pop-up mostrar o estado real.
        await this.refresh();
        this.selected.set(this.schedule().find((m) => m.id === missa.id) ?? null);
        throw erro;
      }
      this.selected.set(null);
      await this.refresh();
      this.toast.success('Escala da missa salva.');
    });
  }
  private async gravarDiferenca(
    missa: number,
    salvos: Map<number, number | null>,
    atual: Map<number, number | null>,
  ) {
    {
      for (const id of salvos.keys())
        if (!atual.has(id)) await firstValueFrom(this.api.remover(missa, id));
      for (const [id, funcao] of atual) {
        if (!salvos.has(id)) {
          await firstValueFrom(this.api.escalar(missa, id));
          if (funcao !== null) await firstValueFrom(this.api.definirFuncao(missa, id, funcao));
        } else if (salvos.get(id) !== funcao) {
          await firstValueFrom(this.api.definirFuncao(missa, id, funcao));
        }
      }
    }
  }
}
