import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { A11yModule } from '@angular/cdk/a11y';
import { AuthService } from '../../core/auth/auth.service';
import { pode } from '../../core/auth/permissions';
import { firstValueFrom } from 'rxjs';
import { PastoralItem } from '../../core/models/membro.model';
import {
  TipoMissa,
  AnoLiturgico,
  FuncaoPastoral,
  MensagemModelo,
  PreviaCalendario,
} from '../../core/models/calendario.model';
import { CALENDARIO_API } from '../../core/services/calendario-api';
import { ToastService } from '../../shared/services/toast.service';

@Component({
  selector: 'app-configuracoes',
  standalone: true,
  imports: [FormsModule, A11yModule],
  templateUrl: './configuracoes.html',
  styleUrl: './configuracoes.css',
})
export class ConfiguracoesComponent implements OnInit {
  can(codigo: string, pastoral?: number) {
    return pode(this.auth.currentUser(), codigo, pastoral);
  }
  readonly verLiturgia = computed(
    () => this.can('liturgia.consultar') || this.can('liturgia.consultar_anos'),
  );
  readonly verPastorais = computed(
    () => this.can('pastorais.consultar') || this.can('funcoes.consultar'),
  );
  readonly verMensagens = computed(() => this.can('mensagens.consultar'));

  private readonly api = inject(CALENDARIO_API);
  private readonly toast = inject(ToastService);
  private readonly auth = inject(AuthService);

  readonly anosLiturgicos = signal<AnoLiturgico[]>([]);
  readonly importarAberto = signal(false);
  readonly previaCal = signal<PreviaCalendario | null>(null);
  readonly arquivoNome = signal('');
  readonly erroArquivo = signal('');
  readonly lendoArquivo = signal(false);
  private arquivo: File | null = null;
  readonly coresPrevia = [
    { chave: 'VERDE', nome: 'Verde' },
    { chave: 'BRANCO', nome: 'Branco' },
    { chave: 'VERMELHO', nome: 'Vermelho' },
    { chave: 'ROXO', nome: 'Roxo' },
    { chave: 'ROSA', nome: 'Rosa' },
  ] as const;

  readonly pastorais = signal<PastoralItem[]>([]);
  readonly funcoes = signal<FuncaoPastoral[]>([]);
  readonly carregando = signal(true);
  readonly busy = signal(false);
  /** Texto do campo "nova função" de cada pastoral. */
  novas: Record<number, string> = {};
  editandoId: number | null = null;
  editandoNome = '';
  excluindo = signal<FuncaoPastoral | null>(null);
  /** Campo "Nova pastoral" aberto e seu texto. */
  readonly criandoPastoral = signal(false);
  novaPastoral = '';
  readonly editandoPastoralId = signal<number | null>(null);
  editandoPastoralNome = '';
  readonly excluindoPastoral = signal<PastoralItem | null>(null);
  readonly mensagens = signal<MensagemModelo[]>([]);
  /** Rascunho de cada mensagem enquanto o Administrador edita. */
  rascunhos: Record<string, string> = {};
  aberta: string | null = null;
  private readonly exemplo: Record<string, string> = {
    nome: 'Ana Souza',
    mes: 'dezembro de 2026',
    prazo: '28/11 às 23:59',
    missa: 'Missa Dominical',
    data: '07/12',
    hora: '19:00',
    funcao: 'Turíbulo',
    link: 'https://paroquiaemrede.com.br/x/abc123',
  };

  readonly porPastoral = computed(() =>
    this.pastorais().map((p) => ({
      pastoral: p,
      funcoes: this.funcoes().filter((f) => f.pastoral_id === p.id),
    })),
  );

  readonly pastoralSelecionadaId = signal<number | null>(null);
  readonly pastoralSelecionada = computed(() => {
    const grupos = this.porPastoral();
    return grupos.find((g) => g.pastoral.id === this.pastoralSelecionadaId()) ?? grupos[0] ?? null;
  });
  readonly pastoralEmEdicao = computed(
    () => this.pastorais().find((p) => p.id === this.editandoPastoralId()) ?? null,
  );

  selecionarPastoral(id: number) {
    this.pastoralSelecionadaId.set(id);
    this.editandoId = null;
  }

  fecharPastoral() {
    this.criandoPastoral.set(false);
    this.editandoPastoralId.set(null);
  }

  async ngOnInit() {
    const [pastorais, funcoes, mensagens, anos] = await Promise.allSettled([
      this.can('pastorais.consultar') ? firstValueFrom(this.api.pastorais()) : Promise.resolve([]),
      this.can('funcoes.consultar') ? firstValueFrom(this.api.funcoes()) : Promise.resolve([]),
      this.can('mensagens.consultar') ? firstValueFrom(this.api.mensagens()) : Promise.resolve([]),
      this.can('liturgia.consultar_anos')
        ? firstValueFrom(this.api.anosLiturgicos())
        : Promise.resolve([]),
    ]);
    if (pastorais.status === 'fulfilled') this.pastorais.set(pastorais.value);
    if (funcoes.status === 'fulfilled') this.funcoes.set(funcoes.value);
    if (mensagens.status === 'fulfilled') this.definirMensagens(mensagens.value);
    if (anos.status === 'fulfilled') this.anosLiturgicos.set(anos.value);
    if ([pastorais, funcoes, mensagens, anos].some((r) => r.status === 'rejected'))
      this.toast.error('Parte das configurações não carregou. Tente recarregar a página.');
    this.carregando.set(false);
  }

  /** Recarrega pastorais e funções: contagens e versões mudam a cada gravação. */
  private async recarregar() {
    const [pastorais, funcoes] = await Promise.all([
      this.can('pastorais.consultar') ? firstValueFrom(this.api.pastorais()) : Promise.resolve([]),
      this.can('funcoes.consultar') ? firstValueFrom(this.api.funcoes()) : Promise.resolve([]),
    ]);
    this.pastorais.set(pastorais);
    this.funcoes.set(funcoes);
  }

  private async executar(acao: () => Promise<void>) {
    if (this.busy()) return;
    this.busy.set(true);
    try {
      await acao();
    } catch (e) {
      const err = e as { status?: number; error?: { nome?: string[]; detail?: string } };
      this.toast.error(err.error?.nome?.[0] ?? err.error?.detail ?? 'Não foi possível salvar.');
      // Em conflito de versão, a tela passa a mostrar o que está gravado agora.
      if (err.status === 409) {
        this.editandoId = null;
        this.editandoPastoralId.set(null);
      }
    } finally {
      try {
        await this.recarregar();
      } catch {
        this.toast.error('Não foi possível atualizar a lista. Recarregue a página.');
      }
      this.busy.set(false);
    }
  }

  abrirNovaPastoral() {
    this.editandoPastoralId.set(null);
    this.novaPastoral = '';
    this.criandoPastoral.set(true);
  }

  criarPastoral() {
    const nome = this.novaPastoral.trim();
    if (!nome) return;
    void this.executar(async () => {
      const criada = await firstValueFrom(this.api.salvarPastoral({ nome }));
      this.pastoralSelecionadaId.set(criada.id);
      this.novaPastoral = '';
      this.criandoPastoral.set(false);
      this.toast.success('Pastoral cadastrada.');
    });
  }

  editarPastoral(p: PastoralItem) {
    this.criandoPastoral.set(false);
    this.editandoPastoralNome = p.nome;
    this.editandoPastoralId.set(p.id);
  }

  salvarPastoral(p: PastoralItem) {
    const nome = this.editandoPastoralNome.trim();
    if (!nome || nome === p.nome) {
      this.editandoPastoralId.set(null);
      return;
    }
    void this.executar(async () => {
      await firstValueFrom(this.api.salvarPastoral({ nome, version: p.version }, p.id));
      this.editandoPastoralId.set(null);
      this.toast.success('Pastoral renomeada.');
    });
  }

  confirmarExclusaoPastoral() {
    const p = this.excluindoPastoral();
    if (!p || (p.total_membros ?? 0) > 0) return;
    void this.executar(async () => {
      try {
        await firstValueFrom(this.api.excluirPastoral(p.id));
        this.toast.success('Pastoral excluída.');
      } finally {
        this.excluindoPastoral.set(null);
      }
    });
  }

  /** Categorias de missa de cada função (a escala só oferece a função nessas categorias). */
  readonly categorias: { tipo: TipoMissa; nome: string }[] = [
    { tipo: 'COMUM', nome: 'Semanal' },
    { tipo: 'DOMINICAL', nome: 'Dominical' },
    { tipo: 'SOLENE', nome: 'Solenidade' },
    { tipo: 'OUTRA', nome: 'Outras missas' },
  ];
  private readonly todas: TipoMissa[] = ['COMUM', 'DOMINICAL', 'SOLENE', 'OUTRA'];
  /** Funções expandidas (mostram o seletor de categorias), como nas permissões. */
  readonly abertas = signal(new Set<number>());
  expandir(id: number) {
    const novo = new Set(this.abertas());
    if (novo.has(id)) novo.delete(id);
    else novo.add(id);
    this.abertas.set(novo);
  }
  resumoCategorias(f: FuncaoPastoral) {
    const tipos = this.tiposDe(f);
    return tipos.length === this.todas.length
      ? 'Todas as categorias'
      : this.categorias
          .filter((c) => tipos.includes(c.tipo))
          .map((c) => c.nome)
          .join(', ');
  }
  tiposDe(f: FuncaoPastoral) {
    return f.tipos_missa ?? this.todas;
  }
  alternarCategoria(f: FuncaoPastoral, tipo: TipoMissa, caixa?: HTMLInputElement) {
    const atual = this.tiposDe(f);
    const tipos = atual.includes(tipo) ? atual.filter((t) => t !== tipo) : [...atual, tipo];
    if (!tipos.length) {
      if (caixa) caixa.checked = true;
      this.toast.error('A função precisa valer para pelo menos uma categoria de missa.');
      return;
    }
    this.gravarCategorias(f, tipos);
  }
  /**
   * Muda na tela na hora e grava por trás, sem travar a tela (o "busy" fazia a caixinha
   * e o botão Nova pastoral piscarem). Se o servidor recusar, volta ao que estava.
   */
  private gravarCategorias(f: FuncaoPastoral, tipos: TipoMissa[]) {
    const ordem = this.todas.filter((t) => tipos.includes(t));
    const antes = f.tipos_missa;
    const trocar = (valor: Partial<FuncaoPastoral>) =>
      this.funcoes.update((l) => l.map((x) => (x.id === f.id ? { ...x, ...valor } : x)));
    trocar({ tipos_missa: ordem });
    firstValueFrom(
      this.api.salvarFuncao(
        { pastoral_id: f.pastoral_id, nome: f.nome, version: f.version, tipos_missa: ordem },
        f.id,
      ),
    )
      .then((salva) => trocar({ version: salva.version, tipos_missa: salva.tipos_missa ?? ordem }))
      .catch(() => {
        trocar({ tipos_missa: antes });
        this.toast.error('Não foi possível salvar as categorias.');
      });
  }

  adicionar(pastoral: PastoralItem) {
    const nome = (this.novas[pastoral.id] ?? '').trim();
    if (!nome) return;
    void this.executar(async () => {
      await firstValueFrom(
        this.api.salvarFuncao({
          pastoral_id: pastoral.id,
          nome,
        }),
      );
      this.novas[pastoral.id] = '';
      this.toast.success('Função adicionada.');
    });
  }

  editar(f: FuncaoPastoral) {
    this.editandoId = f.id;
    this.editandoNome = f.nome;
  }

  salvarEdicao(f: FuncaoPastoral) {
    const nome = this.editandoNome.trim();
    if (!nome || nome === f.nome) {
      this.editandoId = null;
      return;
    }
    void this.executar(async () => {
      await firstValueFrom(
        this.api.salvarFuncao({ pastoral_id: f.pastoral_id, nome, version: f.version }, f.id),
      );
      this.editandoId = null;
      this.toast.success('Função renomeada.');
    });
  }

  confirmarExclusao() {
    const f = this.excluindo();
    if (!f) return;
    void this.executar(async () => {
      await firstValueFrom(this.api.excluirFuncao(f.id));
      this.excluindo.set(null);
      this.toast.success('Função excluída.');
    });
  }

  avisoExclusaoPastoral(p: PastoralItem) {
    const funcoes = p.total_funcoes
      ? ` junto com ${this.plural(p.total_funcoes, 'função cadastrada', 'funções cadastradas')}`
      : '';
    return (
      `"${p.nome}" deixa de existir${funcoes}. Se ela ainda tiver configurações de acesso, vagas em missas ` +
      'ou escalas registradas, a exclusão será recusada.'
    );
  }

  plural(n: number | undefined, um: string, varios: string) {
    const total = n ?? 0;
    return `${total} ${total === 1 ? um : varios}`;
  }

  private definirMensagens(lista: MensagemModelo[]) {
    this.mensagens.set(lista);
    for (const m of lista) this.rascunhos[m.chave] = m.texto;
    if (!this.aberta || !lista.some((m) => m.chave === this.aberta))
      this.aberta = lista[0]?.chave ?? null;
  }
  alternar(m: MensagemModelo) {
    this.aberta = this.aberta === m.chave ? null : m.chave;
  }
  mudou(m: MensagemModelo) {
    return (this.rascunhos[m.chave] ?? '').trim() !== m.texto;
  }
  previa(m: MensagemModelo) {
    const nomes = new Set(m.variaveis.map((v) => v.nome));
    return (this.rascunhos[m.chave] ?? '').replace(/\{(\w+)\}/g, (todo, v: string) =>
      nomes.has(v) ? (this.exemplo[v] ?? todo) : todo,
    );
  }
  inserir(m: MensagemModelo, variavel: string, campo: HTMLTextAreaElement) {
    const atual = this.rascunhos[m.chave] ?? '';
    const ini = campo.selectionStart ?? atual.length;
    const fim = campo.selectionEnd ?? atual.length;
    const trecho = `{${variavel}}`;
    this.rascunhos[m.chave] = atual.slice(0, ini) + trecho + atual.slice(fim);
    setTimeout(() => {
      campo.focus();
      campo.setSelectionRange(ini + trecho.length, ini + trecho.length);
    });
  }
  private async gravarMensagem(acao: () => Promise<MensagemModelo>, aviso: string) {
    if (this.busy()) return;
    this.busy.set(true);
    try {
      const nova = await acao();
      this.mensagens.update((l) => l.map((x) => (x.chave === nova.chave ? nova : x)));
      this.rascunhos[nova.chave] = nova.texto;
      this.toast.success(aviso);
    } catch (e) {
      const err = e as { error?: { detail?: string } };
      this.toast.error(err.error?.detail ?? 'Não foi possível salvar a mensagem.');
    } finally {
      this.busy.set(false);
    }
  }
  salvarMensagem(m: MensagemModelo) {
    void this.gravarMensagem(
      () => firstValueFrom(this.api.salvarMensagem(m.chave, this.rascunhos[m.chave].trim())),
      'Mensagem salva.',
    );
  }
  restaurarMensagem(m: MensagemModelo) {
    void this.gravarMensagem(
      () => firstValueFrom(this.api.restaurarMensagem(m.chave)),
      'Texto padrão restaurado.',
    );
  }

  abrirImportacao() {
    this.arquivo = null;
    this.previaCal.set(null);
    this.arquivoNome.set('');
    this.erroArquivo.set('');
    this.importarAberto.set(true);
  }
  async escolherArquivo(ev: Event) {
    const arq = (ev.target as HTMLInputElement).files?.[0];
    this.arquivo = arq ?? null;
    this.previaCal.set(null);
    this.erroArquivo.set('');
    this.arquivoNome.set(arq?.name ?? '');
    if (!arq) return;
    this.lendoArquivo.set(true);
    try {
      this.previaCal.set(await firstValueFrom(this.api.previaCalendario(arq)));
    } catch (e) {
      const err = e as { error?: { detail?: string; arquivo?: string[] } };
      this.erroArquivo.set(
        err.error?.detail ?? err.error?.arquivo?.[0] ?? 'Não foi possível ler o arquivo.',
      );
    } finally {
      this.lendoArquivo.set(false);
    }
  }
  async confirmarImportacao() {
    const p = this.previaCal();
    if (!p || !this.arquivo || this.busy()) return;
    this.busy.set(true);
    try {
      await firstValueFrom(this.api.importarCalendario(this.arquivo));
      this.anosLiturgicos.set(
        this.can('liturgia.consultar_anos') ? await firstValueFrom(this.api.anosLiturgicos()) : [],
      );
      this.importarAberto.set(false);
      this.toast.success(`Calendário litúrgico de ${p.ano} importado.`);
    } catch (e) {
      const err = e as { error?: { detail?: string } };
      this.erroArquivo.set(err.error?.detail ?? 'Não foi possível importar o calendário.');
    } finally {
      this.busy.set(false);
    }
  }
  dataHora(iso: string | null) {
    return iso
      ? new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
      : '';
  }
}
