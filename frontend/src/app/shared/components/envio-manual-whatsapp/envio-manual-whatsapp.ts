import {
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import { AuthService } from '../../../core/auth/auth.service';
import { pode } from '../../../core/auth/permissions';
import { ComunidadeEscolha } from '../../../core/instituicao/instituicao.model';
import {
  EscalaMes,
  LinkColetaItem,
  LinkLgpdItem,
  LinkManualBase,
} from '../../../core/models/calendario.model';
import { CALENDARIO_API } from '../../../core/services/calendario-api';
import { telefoneFormatado } from '../../../core/services/membro-data';
import { ToastService } from '../../services/toast.service';
import { copiarTextoAreaTransferencia, urlWhatsappSegura } from '../../utils/whatsapp-manual';
import { DialogoComponent } from '../dialogo/dialogo';

export type AbaEnvioManual = 'coleta' | 'lgpd' | 'pdf';
export type SituacaoEnvioManual = 'Todos' | 'Falta enviar' | 'Link enviado' | 'Respondeu';

type ItemLista = LinkManualBase & { respondeu?: boolean };

function normalizar(texto: string): string {
  return String(texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function iniciais(nome: string): string {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  if (!partes.length) return '';
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
}

function lerIdsLocalStorage(chave: string): Set<number> {
  try {
    const bruto = localStorage.getItem(chave);
    if (!bruto) return new Set<number>();
    const parsed: unknown = JSON.parse(bruto);
    if (!Array.isArray(parsed)) return new Set<number>();
    const ids = parsed.filter(
      (valor): valor is number => typeof valor === 'number' && Number.isInteger(valor) && valor > 0,
    );
    return new Set<number>(ids);
  } catch {
    return new Set<number>();
  }
}

function salvarIdsLocalStorage(chave: string, ids: Set<number>): void {
  try {
    const seguros = [...ids].filter(
      (valor) => typeof valor === 'number' && Number.isInteger(valor) && valor > 0,
    );
    localStorage.setItem(chave, JSON.stringify(seguros));
  } catch {
    // Armazenamento indisponível ou bloqueado: mantém estado apenas em memória.
  }
}

@Component({
  selector: 'app-envio-manual-whatsapp',
  standalone: true,
  imports: [FormsModule, DialogoComponent],
  templateUrl: './envio-manual-whatsapp.html',
  styleUrl: './envio-manual-whatsapp.css',
})
export class EnvioManualWhatsappComponent {
  private readonly api = inject(CALENDARIO_API);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly destroyRef = inject(DestroyRef);

  readonly mes = input<EscalaMes | null>(null);
  readonly mesLabel = input<string>('');
  readonly comunidades = input<ComunidadeEscolha[]>([]);
  readonly usaComunidades = input<boolean>(false);
  readonly abaInicial = input<AbaEnvioManual | null>(null);
  readonly pastoralInicial = input<number | undefined>(undefined);

  readonly fechado = output<void>();
  readonly baixarPdf = output<number | undefined>();

  readonly ajudaAberta = signal(false);
  readonly busca = signal('');
  readonly pastoralFiltro = signal<number | null>(null);
  readonly situacaoFiltro = signal<SituacaoEnvioManual>('Todos');
  readonly comunidadeSelecionadaId = signal<number | null>(null);

  private readonly abaSelecionada = signal<AbaEnvioManual | null>(null);
  private readonly selecionadoPorAba = signal<{ coleta: number | null; lgpd: number | null }>({
    coleta: null,
    lgpd: null,
  });

  readonly carregandoColeta = signal(false);
  readonly erroColeta = signal('');
  readonly coletaItems = signal<LinkColetaItem[]>([]);
  readonly coletaFimPrazo = signal<string>('');
  private readonly coletaCarregadaParaMes = signal<number | null>(null);

  readonly carregandoLgpd = signal(false);
  readonly erroLgpd = signal('');
  readonly lgpdItems = signal<LinkLgpdItem[]>([]);
  private readonly lgpdCarregado = signal(false);

  readonly enviadosColeta = signal<Set<number>>(new Set<number>());
  readonly enviadosLgpd = signal<Set<number>>(new Set<number>());

  readonly abasDisponiveis = computed<{ id: AbaEnvioManual; label: string }[]>(() => {
    const user = this.auth.currentUser();
    const mesAtual = this.mes();
    const pastoral = this.pastoralInicial();
    const abas: { id: AbaEnvioManual; label: string }[] = [];
    if (
      mesAtual?.status_escala === 'EM_COLETA' &&
      pode(user, 'disponibilidades.consultar', pastoral)
    ) {
      abas.push({ id: 'coleta', label: 'Coleta de disponibilidade' });
    }
    if (pode(user, 'lgpd.reenviar', pastoral)) {
      abas.push({ id: 'lgpd', label: 'Termo LGPD pendente' });
    }
    if (mesAtual && pode(user, 'escalas.exportar_pdf', pastoral)) {
      abas.push({ id: 'pdf', label: 'Escala publicada (PDF)' });
    }
    return abas;
  });

  readonly abaAtiva = computed<AbaEnvioManual | null>(() => {
    const disponiveis = this.abasDisponiveis().map((a) => a.id);
    if (!disponiveis.length) return null;
    const escolhida = this.abaSelecionada();
    if (escolhida && disponiveis.includes(escolhida)) return escolhida;
    const inicial = this.abaInicial();
    if (inicial && disponiveis.includes(inicial)) return inicial;
    return disponiveis[0];
  });

  readonly itensAtuais = computed<ItemLista[]>(() =>
    this.abaAtiva() === 'lgpd' ? this.lgpdItems() : this.coletaItems(),
  );

  readonly carregandoAtual = computed(() =>
    this.abaAtiva() === 'lgpd' ? this.carregandoLgpd() : this.carregandoColeta(),
  );

  readonly erroAtual = computed(() =>
    this.abaAtiva() === 'lgpd' ? this.erroLgpd() : this.erroColeta(),
  );

  readonly pastoraisDisponiveis = computed<{ id: number; nome: string }[]>(() => {
    const mapa = new Map<number, string>();
    for (const item of this.itensAtuais()) {
      if (!mapa.has(item.pastoral_id)) mapa.set(item.pastoral_id, item.pastoral_nome);
    }
    return [...mapa.entries()]
      .map(([id, nome]) => ({ id, nome }))
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  });

  readonly itensDaPastoral = computed<ItemLista[]>(() => {
    const filtro = this.pastoralFiltro();
    const lista = this.itensAtuais();
    if (!filtro || this.pastoraisDisponiveis().length <= 1) return lista;
    return lista.filter((item) => item.pastoral_id === filtro);
  });

  readonly itensFiltrados = computed<ItemLista[]>(() => {
    const sit = this.situacaoFiltro();
    const termo = normalizar(this.busca().trim());
    return this.itensDaPastoral().filter((item) => {
      if (sit !== 'Todos' && this.situacaoItem(item) !== sit) return false;
      if (termo) {
        const alvo = normalizar(`${item.nome} ${item.destinatario_nome} ${item.pastoral_nome}`);
        if (!alvo.includes(termo)) return false;
      }
      return true;
    });
  });

  readonly itemSelecionado = computed<ItemLista | null>(() => {
    const aba = this.abaAtiva();
    if (aba !== 'coleta' && aba !== 'lgpd') return null;
    const filtrados = this.itensFiltrados();
    const idSel = this.selecionadoPorAba()[aba];
    if (idSel !== null) {
      const encontrado = filtrados.find((i) => i.membro_id === idSel);
      if (encontrado) return encontrado;
    }
    return filtrados[0] ?? null;
  });

  readonly chipsSituacao = computed<{ id: SituacaoEnvioManual; label: string; count: number }[]>(
    () => {
      const aba = this.abaAtiva();
      const base = this.itensDaPastoral();
      const opcoes: SituacaoEnvioManual[] =
        aba === 'coleta'
          ? ['Todos', 'Falta enviar', 'Link enviado', 'Respondeu']
          : ['Todos', 'Falta enviar', 'Link enviado'];
      return opcoes.map((id) => ({
        id,
        label: id,
        count:
          id === 'Todos' ? base.length : base.filter((i) => this.situacaoItem(i) === id).length,
      }));
    },
  );

  readonly resumoProgresso = computed(() => {
    const aba = this.abaAtiva();
    const itens = this.itensDaPastoral();
    const total = itens.length;
    const denom = total || 1;
    let responderam = 0;
    let enviados = 0;
    let faltam = 0;
    for (const item of itens) {
      const st = this.situacaoItem(item);
      if (st === 'Respondeu') responderam++;
      else if (st === 'Link enviado') enviados++;
      else faltam++;
    }
    const pctDone = Math.round((responderam / denom) * 100);
    const pctSent = Math.round((enviados / denom) * 100);
    const pctTotal = Math.round(((responderam + enviados) / denom) * 100);
    const prazo = this.formatarPrazo(this.coletaFimPrazo() || this.mes()?.fim_coleta || '');

    if (aba === 'coleta') {
      return {
        titulo: prazo ? `Prazo até ${prazo}` : 'Coleta aberta',
        subtitulo: `${responderam} responderam, ${enviados} ${enviados === 1 ? 'enviado' : 'enviados'}, ${faltam} ${faltam === 1 ? 'falta enviar' : 'faltam enviar'}`,
        labelEsquerda: 'Acompanhamento da coleta',
        labelDireita: `${pctTotal}% contatados`,
        pctDone,
        pctSent,
      };
    }

    return {
      titulo: 'Aceite LGPD pendente',
      subtitulo: `${enviados} ${enviados === 1 ? 'link já enviado' : 'links já enviados'}, ${faltam} ${faltam === 1 ? 'falta enviar' : 'faltam enviar'}`,
      labelEsquerda: 'Envios de termo pendentes',
      labelDireita: `${pctSent}% enviados`,
      pctDone: 0,
      pctSent,
    };
  });

  readonly contadorColeta = computed(() => {
    const mesId = this.mes()?.id ?? null;
    if (
      mesId === null ||
      this.coletaCarregadaParaMes() !== mesId ||
      this.carregandoColeta() ||
      this.erroColeta()
    ) {
      return null;
    }
    return this.coletaItems().length;
  });

  readonly contadorLgpd = computed(() => {
    if (!this.lgpdCarregado() || this.carregandoLgpd() || this.erroLgpd()) {
      return null;
    }
    return this.lgpdItems().length;
  });

  readonly comunidadeLabelSelecionada = computed(() => {
    const id = this.comunidadeSelecionadaId();
    if (!id || !this.usaComunidades()) return 'Todas as comunidades';
    return this.comunidades().find((c) => c.id === id)?.nome ?? 'Todas as comunidades';
  });

  readonly legendaGrupo = computed(() => {
    const referencia = this.mesLabel() || 'este mês';
    return `Paz e bem! Segue a escala de ${referencia} (${this.comunidadeLabelSelecionada()}). Confiram as datas e horários. Em caso de imprevisto, avisem a coordenação com antecedência.`;
  });

  constructor() {
    effect(() => {
      const mesAtual = this.mes();
      untracked(() => {
        if (mesAtual) {
          this.enviadosColeta.set(
            lerIdsLocalStorage(`paroquia:envio-manual:coleta:${mesAtual.id}`),
          );
        } else {
          this.enviadosColeta.set(new Set<number>());
        }
        if (this.coletaCarregadaParaMes() !== (mesAtual?.id ?? null)) {
          this.coletaItems.set([]);
          this.coletaFimPrazo.set('');
          this.erroColeta.set('');
          this.coletaCarregadaParaMes.set(null);
        }
        this.enviadosLgpd.set(lerIdsLocalStorage('paroquia:envio-manual:lgpd'));
      });
    });

    effect(() => {
      const aba = this.abaAtiva();
      const mesId = this.mes()?.id ?? null;
      untracked(() => {
        if (aba === 'coleta' && mesId !== null && this.coletaCarregadaParaMes() !== mesId) {
          this.carregarColeta();
        } else if (aba === 'lgpd' && !this.lgpdCarregado()) {
          this.carregarLgpd();
        }
      });
    });
  }

  selecionarAba(aba: AbaEnvioManual): void {
    if (!this.abasDisponiveis().some((item) => item.id === aba)) return;
    this.abaSelecionada.set(aba);
    this.situacaoFiltro.set('Todos');
    this.pastoralFiltro.set(null);
    this.busca.set('');
  }

  selecionarPastoralFiltro(valor: string): void {
    const num = Number(valor);
    this.pastoralFiltro.set(Number.isInteger(num) && num > 0 ? num : null);
  }

  selecionarComunidade(valor: string): void {
    const num = Number(valor);
    this.comunidadeSelecionadaId.set(Number.isInteger(num) && num > 0 ? num : null);
  }

  selecionarItem(membroId: number): void {
    const aba = this.abaAtiva();
    if (aba !== 'coleta' && aba !== 'lgpd') return;
    this.selecionadoPorAba.update((atual) => ({ ...atual, [aba]: membroId }));
  }

  tentarNovamente(): void {
    if (this.abaAtiva() === 'lgpd') this.carregarLgpd();
    else this.carregarColeta();
  }

  carregarColeta(): void {
    const mesId = this.mes()?.id;
    if (!mesId) return;
    this.carregandoColeta.set(true);
    this.erroColeta.set('');
    this.coletaItems.set([]);
    this.api
      .linksColeta(mesId, this.pastoralInicial())
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          if (mesId === this.mes()?.id) this.carregandoColeta.set(false);
        }),
      )
      .subscribe({
        next: (res) => {
          if (mesId !== this.mes()?.id) return;
          this.coletaFimPrazo.set(res.fim_coleta || '');
          this.coletaItems.set(res.membros ?? []);
          this.coletaCarregadaParaMes.set(mesId);
        },
        error: (err: { error?: { detail?: string } }) => {
          if (mesId !== this.mes()?.id) return;
          this.coletaItems.set([]);
          this.coletaCarregadaParaMes.set(null);
          this.erroColeta.set(
            err?.error?.detail ?? 'Não foi possível carregar os links da coleta. Tente novamente.',
          );
        },
      });
  }

  carregarLgpd(): void {
    this.carregandoLgpd.set(true);
    this.erroLgpd.set('');
    this.lgpdItems.set([]);
    this.api
      .linksLgpd(this.pastoralInicial())
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.carregandoLgpd.set(false)),
      )
      .subscribe({
        next: (itens) => {
          this.lgpdItems.set(itens ?? []);
          this.lgpdCarregado.set(true);
        },
        error: (err: { error?: { detail?: string } }) => {
          this.lgpdItems.set([]);
          this.lgpdCarregado.set(false);
          this.erroLgpd.set(
            err?.error?.detail ?? 'Não foi possível carregar os links de LGPD. Tente novamente.',
          );
        },
      });
  }

  podeAbrirWhatsapp(item: ItemLista): boolean {
    return !item.sem_telefone && urlWhatsappSegura(item.wa_url) !== null;
  }

  situacaoItem(item: ItemLista): Exclude<SituacaoEnvioManual, 'Todos'> {
    if (this.abaAtiva() === 'coleta' && item.respondeu) return 'Respondeu';
    const enviados = this.abaAtiva() === 'lgpd' ? this.enviadosLgpd() : this.enviadosColeta();
    if (enviados.has(item.membro_id)) return 'Link enviado';
    return 'Falta enviar';
  }

  classeBadge(item: ItemLista): string {
    const sit = this.situacaoItem(item);
    if (sit === 'Respondeu') return 'b-green';
    if (sit === 'Link enviado') return 'b-navy';
    return 'b-gold';
  }

  classeAvatar(item: ItemLista): string {
    const sit = this.situacaoItem(item);
    if (sit === 'Respondeu') return 'emw-av-green';
    if (sit === 'Falta enviar') return 'emw-av-gold';
    return '';
  }

  iniciaisDe(nome: string): string {
    return iniciais(nome);
  }

  formatarTelefone(telefone: string): string {
    return telefoneFormatado(telefone);
  }

  subtituloMembro(item: ItemLista): string {
    if (item.menor && item.para_responsavel && item.destinatario_nome) {
      return `${item.pastoral_nome} · Menor (Resp.: ${item.destinatario_nome})`;
    }
    if (item.menor) return `${item.pastoral_nome} · Menor`;
    return `${item.pastoral_nome} · Adulto`;
  }

  abrirWhatsApp(item: ItemLista): void {
    const urlSegura = urlWhatsappSegura(item.wa_url);
    if (item.sem_telefone || !urlSegura) return;
    const aba = this.abaAtiva();
    if (aba !== 'coleta' && aba !== 'lgpd') return;
    window.open(urlSegura, '_blank', 'noopener,noreferrer');
    this.marcarComoEnviado(item.membro_id, aba);
    this.selecionarItem(item.membro_id);
    const destino = item.para_responsavel ? item.destinatario_nome : item.nome;
    this.toast.success(`Conversa aberta no WhatsApp para ${destino}.`);
  }

  async copiarLink(item: ItemLista): Promise<void> {
    const ok = await copiarTextoAreaTransferencia(item.link);
    if (ok) {
      this.toast.success(`Link individual de ${item.nome} copiado.`);
    } else {
      this.toast.error('Não foi possível copiar automaticamente neste navegador.');
    }
  }

  async copiarMensagem(item: ItemLista): Promise<void> {
    const ok = await copiarTextoAreaTransferencia(item.mensagem);
    if (ok) {
      this.toast.success(`Mensagem pronta de ${item.nome} copiada.`);
    } else {
      this.toast.error('Não foi possível copiar automaticamente neste navegador.');
    }
  }

  async copiarLegendaGrupo(): Promise<void> {
    const ok = await copiarTextoAreaTransferencia(this.legendaGrupo());
    if (ok) {
      this.toast.success('Aviso para o grupo copiado. Agora basta anexar o PDF.');
    } else {
      this.toast.error('Não foi possível copiar automaticamente neste navegador.');
    }
  }

  emitirBaixarPdf(): void {
    this.baixarPdf.emit(this.comunidadeSelecionadaId() ?? undefined);
  }

  private marcarComoEnviado(membroId: number, aba: 'coleta' | 'lgpd'): void {
    if (!Number.isInteger(membroId) || membroId <= 0) return;
    if (aba === 'coleta') {
      const mesId = this.mes()?.id;
      const proximo = new Set(this.enviadosColeta());
      proximo.add(membroId);
      this.enviadosColeta.set(proximo);
      if (mesId) salvarIdsLocalStorage(`paroquia:envio-manual:coleta:${mesId}`, proximo);
      return;
    }
    const proximo = new Set(this.enviadosLgpd());
    proximo.add(membroId);
    this.enviadosLgpd.set(proximo);
    salvarIdsLocalStorage('paroquia:envio-manual:lgpd', proximo);
  }

  private formatarPrazo(iso: string): string {
    if (!iso) return '';
    const data = new Date(iso);
    if (Number.isNaN(data.getTime())) return '';
    const dia = new Intl.DateTimeFormat('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      timeZone: 'America/Sao_Paulo',
    }).format(data);
    const hora = new Intl.DateTimeFormat('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone: 'America/Sao_Paulo',
    }).format(data);
    return `${dia} às ${hora}`;
  }
}
