import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { A11yModule } from '@angular/cdk/a11y';
import { finalize } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { hasRole, MANAGER_ROLES } from '../../core/auth/permissions';
import {
  CelebracaoDTO,
  CelebracaoEscrita,
  CalendarioLiturgicoDTO,
  StatusCalendario,
} from '../../core/models/calendario.model';
import { CalendarioService } from '../../core/services/calendario.service';

export const MESES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
] as const;
const STATUS: Record<StatusCalendario, { label: string; cls: string }> = {
  RASCUNHO: { label: 'Em elaboração', cls: 'badge-navy' },
  PENDENTE_APROVACAO: { label: 'Aguardando pároco', cls: 'badge-gold' },
  PUBLICADO: { label: 'Homologado', cls: 'badge-green' },
  CANCELADO: { label: 'Cancelado', cls: 'badge-muted' },
};
function mensagemErro(err: unknown, padrao: string) {
  if (!(err instanceof HttpErrorResponse) || !err.error || typeof err.error !== 'object')
    return padrao;
  const e = err.error as Record<string, unknown>;
  const valor = e['detail'] ?? e['mes'] ?? e['ano'] ?? e['descricao'];
  const texto = Array.isArray(valor) ? valor[0] : valor;
  return typeof texto === 'string' && texto ? texto : padrao;
}
@Component({
  selector: 'app-gestao-calendario',
  standalone: true,
  imports: [CommonModule, FormsModule, A11yModule],
  templateUrl: './gestao-calendario.html',
  styleUrl: './gestao-calendario.css',
})
export class GestaoCalendarioComponent implements OnInit {
  private readonly service = inject(CalendarioService);
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);
  private requisicao = 0;
  readonly meses = MESES;
  readonly suportaSubmissao = this.service.suportaSubmissao;
  readonly podeHomologar = computed(() => hasRole(this.auth.currentUser(), MANAGER_ROLES));
  readonly podeSubmeter = computed(() => hasRole(this.auth.currentUser(), ['COORDENADOR']));
  readonly ano = signal(new Date().getFullYear());
  readonly calendarios = signal<CalendarioLiturgicoDTO[]>([]);
  readonly carregando = signal(false);
  readonly erro = signal('');
  readonly acaoEmCurso = signal<number | null>(null);
  readonly acaoErro = signal('');
  readonly aviso = signal('');
  readonly confirmando = signal<CalendarioLiturgicoDTO | null>(null);
  readonly mes = signal(new Date().getMonth() + 1);
  readonly calendario = computed(
    () => this.calendarios().find((c) => c.mes === this.mes()) ?? null,
  );
  readonly celebracoes = signal<CelebracaoDTO[]>([]);
  readonly carregandoCelebracoes = signal(false);
  readonly erroCelebracoes = signal('');
  readonly suportaCelebracoes = this.service.suportaCelebracoes;
  readonly selecionada = signal<number | null>(null);
  readonly form = signal<CelebracaoEscrita>(this.formVazio());
  readonly formTentou = signal(false);
  readonly formErro = signal('');
  readonly salvando = signal(false);
  readonly excluindo = signal(false);
  readonly semanas = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  readonly editavel = computed(
    () =>
      this.calendario()?.status === 'RASCUNHO' &&
      this.suportaCelebracoes &&
      !this.carregandoCelebracoes() &&
      !this.erroCelebracoes(),
  );
  readonly ocupado = computed(
    () =>
      this.carregando() ||
      this.carregandoCelebracoes() ||
      this.salvando() ||
      this.acaoEmCurso() !== null,
  );
  readonly totalPostos = computed(() => this.celebracoes().reduce((n, c) => n + c.servidores, 0));
  readonly dias = computed(() => {
    const inicio = new Date(this.ano(), this.mes() - 1, 1).getDay();
    const total = new Date(this.ano(), this.mes(), 0).getDate();
    const hoje = new Date();
    return Array.from({ length: Math.ceil((inicio + total) / 7) * 7 }, (_, i) => {
      const dia = i - inicio + 1;
      const valido = dia > 0 && dia <= total;
      return {
        dia: valido ? dia : null,
        hoje:
          valido &&
          hoje.getFullYear() === this.ano() &&
          hoje.getMonth() + 1 === this.mes() &&
          hoje.getDate() === dia,
        celebracoes: valido
          ? this.celebracoes()
              .filter((c) => Number(c.data.slice(-2)) === dia)
              .sort((a, b) => a.horario.localeCompare(b.horario) || a.id - b.id)
          : [],
      };
    });
  });
  private formVazio(): CelebracaoEscrita {
    return {
      data: '',
      horario: '',
      titulo: '',
      cor: 'Verde',
      servidores: 4,
      categoria: 'Missa Semanal',
      coroinhas: true,
      acolitos: true,
    };
  }
  alterar<K extends keyof CelebracaoEscrita>(campo: K, valor: CelebracaoEscrita[K]) {
    this.form.update((f) => ({ ...f, [campo]: valor }));
  }
  novaCelebracao() {
    if (!this.editavel() || this.ocupado()) return;
    this.selecionada.set(null);
    this.form.set(this.formVazio());
    this.formTentou.set(false);
    this.formErro.set('');
    document.getElementById('celebracao-data')?.focus();
  }
  selecionar(c: CelebracaoDTO) {
    if (this.ocupado()) return;
    this.selecionada.set(c.id);
    this.form.set({ ...c });
    this.formTentou.set(false);
    this.formErro.set('');
  }
  formularioValido() {
    const f = this.form();
    const data = new Date(`${f.data}T12:00:00`);
    return (
      !!f.titulo.trim() &&
      f.titulo.trim().length <= 200 &&
      /^([01]\d|2[0-3]):[0-5]\d$/.test(f.horario) &&
      !Number.isNaN(data.getTime()) &&
      data.getFullYear() === this.ano() &&
      data.getMonth() + 1 === this.mes() &&
      data.getDate() === Number(f.data.slice(-2)) &&
      Number.isInteger(f.servidores) &&
      f.servidores > 0 &&
      (f.coroinhas || f.acolitos)
    );
  }
  salvarCelebracao() {
    this.formTentou.set(true);
    const c = this.calendario();
    if (!c || !this.editavel() || this.ocupado() || !this.formularioValido()) return;
    this.salvando.set(true);
    this.formErro.set('');
    this.aviso.set('');
    const { data, horario, titulo, cor, servidores, categoria, coroinhas, acolitos } = this.form();
    this.service
      .salvarCelebracao(
        c.id,
        { data, horario, titulo: titulo.trim(), cor, servidores, categoria, coroinhas, acolitos },
        this.selecionada() ?? undefined,
      )
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.salvando.set(false)),
      )
      .subscribe({
        next: (item) => {
          this.celebracoes.update((cs) => [...cs.filter((x) => x.id !== item.id), item]);
          this.selecionada.set(item.id);
          this.form.set({ ...item });
          this.formTentou.set(false);
          this.atualizarTotal(c.id);
          this.aviso.set('Celebração salva no calendário.');
        },
        error: (err) =>
          this.formErro.set(mensagemErro(err, 'Não foi possível salvar a celebração.')),
      });
  }
  excluirCelebracao() {
    const c = this.calendario();
    const id = this.selecionada();
    if (!c || id === null || !this.editavel() || this.ocupado()) return;
    this.salvando.set(true);
    this.formErro.set('');
    this.service
      .excluirCelebracao(c.id, id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.salvando.set(false)),
      )
      .subscribe({
        next: () => {
          this.celebracoes.update((cs) => cs.filter((x) => x.id !== id));
          this.atualizarTotal(c.id);
          this.excluindo.set(false);
          this.selecionada.set(null);
          this.form.set(this.formVazio());
          this.formTentou.set(false);
          this.aviso.set('Celebração excluída do calendário.');
        },
        error: (err) => {
          this.excluindo.set(false);
          this.formErro.set(mensagemErro(err, 'Não foi possível excluir a celebração.'));
        },
      });
  }
  private atualizarTotal(id: number) {
    this.calendarios.update((cs) =>
      cs.map((c) => (c.id === id ? { ...c, total_missas: this.celebracoes().length } : c)),
    );
  }
  carregarCelebracoes() {
    const c = this.calendario();
    this.celebracoes.set([]);
    this.selecionada.set(null);
    this.form.set(this.formVazio());
    this.erroCelebracoes.set('');
    if (!c || !this.suportaCelebracoes) return;
    this.carregandoCelebracoes.set(true);
    this.service
      .listarCelebracoes(c.id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.carregandoCelebracoes.set(false)),
      )
      .subscribe({
        next: (cs) => {
          this.celebracoes.set(cs);
          const inicial = cs.find((x) => x.data.endsWith('-12')) ?? cs[0];
          if (inicial) {
            this.selecionada.set(inicial.id);
            this.form.set({ ...inicial });
          }
        },
        error: () =>
          this.erroCelebracoes.set('Não foi possível carregar as celebrações. Tente novamente.'),
      });
  }
  ngOnInit() {
    this.carregar();
  }
  status(c: CalendarioLiturgicoDTO) {
    return STATUS[c.status];
  }
  podeHomologarCalendario(c: CalendarioLiturgicoDTO) {
    return this.podeHomologar() && (c.status === 'RASCUNHO' || c.status === 'PENDENTE_APROVACAO');
  }
  podeSubmeterCalendario(c: CalendarioLiturgicoDTO) {
    return this.podeSubmeter() && c.status === 'RASCUNHO';
  }
  mudarMes(delta: number) {
    if (this.ocupado() || this.confirmando() || this.excluindo()) return;
    const data = new Date(this.ano(), this.mes() - 1 + delta, 1);
    this.ano.set(data.getFullYear());
    this.mes.set(data.getMonth() + 1);
    this.aviso.set('');
    this.acaoErro.set('');
    this.formErro.set('');
    this.formTentou.set(false);
    this.carregar();
  }
  carregar() {
    const id = ++this.requisicao;
    this.erro.set('');
    this.carregando.set(true);
    this.calendarios.set([]);
    this.celebracoes.set([]);
    this.selecionada.set(null);
    this.form.set(this.formVazio());
    this.service
      .listar(this.ano())
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => id === this.requisicao && this.carregando.set(false)),
      )
      .subscribe({
        next: (cs) => {
          if (id === this.requisicao) {
            this.calendarios.set(cs);
            this.carregarCelebracoes();
          }
        },
        error: () => {
          if (id === this.requisicao)
            this.erro.set('Não foi possível carregar os calendários. Tente novamente.');
        },
      });
  }
  abrirMes() {
    if (this.ocupado() || this.erro() || this.calendario()) return;
    this.salvando.set(true);
    this.acaoErro.set('');
    this.service
      .criar({ ano: this.ano(), mes: this.mes(), descricao: '' })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.salvando.set(false)),
      )
      .subscribe({
        next: (c) => {
          this.calendarios.update((cs) => [...cs, c]);
          this.carregarCelebracoes();
          this.aviso.set(`Calendário de ${MESES[c.mes - 1]}/${c.ano} aberto em elaboração.`);
        },
        error: (err) => this.acaoErro.set(mensagemErro(err, 'Não foi possível abrir o mês.')),
      });
  }
  submeter(c: CalendarioLiturgicoDTO) {
    if (!this.podeSubmeterCalendario(c) || !this.suportaSubmissao || this.acaoEmCurso()) return;
    this.executar(c, 'submeter');
  }
  pedirHomologacao(c: CalendarioLiturgicoDTO) {
    if (!this.podeHomologarCalendario(c) || this.acaoEmCurso()) return;
    this.acaoErro.set('');
    this.confirmando.set(c);
  }
  cancelarHomologacao() {
    if (!this.acaoEmCurso()) this.confirmando.set(null);
  }
  confirmarHomologacao() {
    const c = this.confirmando();
    if (!c || !this.podeHomologarCalendario(c) || this.acaoEmCurso()) return;
    this.executar(c, 'homologar');
  }
  private executar(c: CalendarioLiturgicoDTO, acao: 'submeter' | 'homologar') {
    this.acaoEmCurso.set(c.id);
    this.acaoErro.set('');
    this.aviso.set('');
    const nome = `${MESES[c.mes - 1]}/${c.ano}`;
    const request =
      acao === 'homologar' ? this.service.homologar(c.id) : this.service.submeter(c.id);
    request
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.acaoEmCurso.set(null)),
      )
      .subscribe({
        next: (r) => {
          this.calendarios.update((cs) => cs.map((x) => (x.id === c.id ? { ...x, ...r } : x)));
          this.confirmando.set(null);
          this.aviso.set(
            acao === 'homologar'
              ? `Calendário de ${nome} homologado e publicado.`
              : `Calendário de ${nome} enviado para homologação do Pároco.`,
          );
        },
        error: (err) =>
          this.acaoErro.set(
            mensagemErro(
              err,
              acao === 'homologar'
                ? 'Não foi possível homologar o calendário. Tente novamente.'
                : 'Não foi possível enviar o calendário ao Pároco. Tente novamente.',
            ),
          ),
      });
  }
}
