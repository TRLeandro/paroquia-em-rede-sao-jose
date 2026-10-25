import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { A11yModule } from '@angular/cdk/a11y';
import { finalize } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { hasRole, MANAGER_ROLES } from '../../core/auth/permissions';
import { CalendarioLiturgicoDTO, StatusCalendario } from '../../core/models/calendario.model';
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
export interface MesCard {
  mes: number;
  nome: string;
  calendario: CalendarioLiturgicoDTO | null;
}
function mensagemErro(err: unknown, padrao: string) {
  if (!(err instanceof HttpErrorResponse) || !err.error || typeof err.error !== 'object')
    return padrao;
  const e = err.error as Record<string, unknown>;
  const valor = e['detail'] ?? e['mes'] ?? e['ano'] ?? e['descricao'];
  const texto = Array.isArray(valor) ? valor[0] : valor;
  return typeof texto === 'string' && texto ? texto : padrao;
}
@Component({
  selector: 'app-calendario',
  standalone: true,
  imports: [CommonModule, FormsModule, A11yModule],
  templateUrl: './calendario.html',
  styleUrl: './calendario.css',
})
export class CalendarioComponent implements OnInit {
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
  readonly formAno = signal(this.ano());
  readonly formMes = signal<number | null>(null);
  readonly formDescricao = signal('');
  readonly formTentou = signal(false);
  readonly formErro = signal('');
  readonly salvando = signal(false);
  readonly cards = computed<MesCard[]>(() =>
    MESES.map((nome, i) => ({
      mes: i + 1,
      nome,
      calendario: this.calendarios().find((c) => c.mes === i + 1) ?? null,
    })),
  );
  readonly resumo = computed(() => {
    const cs = this.calendarios();
    return {
      abertos: cs.length,
      pendentes: cs.filter((c) => c.status === 'PENDENTE_APROVACAO').length,
      homologados: cs.filter((c) => c.status === 'PUBLICADO').length,
    };
  });
  readonly anosFormulario = computed(() => {
    const atual = new Date().getFullYear();
    return [...new Set([atual, atual + 1, this.ano()])].sort((a, b) => a - b);
  });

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
  mudarAno(delta: number) {
    if (this.carregando()) return;
    this.ano.update((a) => a + delta);
    this.aviso.set('');
    this.acaoErro.set('');
    this.carregar();
  }
  carregar() {
    const id = ++this.requisicao;
    this.erro.set('');
    this.carregando.set(true);
    this.calendarios.set([]);
    this.service
      .listar(this.ano())
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => id === this.requisicao && this.carregando.set(false)),
      )
      .subscribe({
        next: (cs) => {
          if (id === this.requisicao) this.calendarios.set(cs);
        },
        error: () => {
          if (id === this.requisicao)
            this.erro.set('Não foi possível carregar os calendários. Tente novamente.');
        },
      });
  }
  prepararAbertura(mes: number) {
    this.formAno.set(this.ano());
    this.formMes.set(mes);
    this.formErro.set('');
    this.formTentou.set(false);
    document.getElementById('cal-form-mes')?.focus();
  }
  abrirMes() {
    this.formTentou.set(true);
    const mes = this.formMes();
    if (!mes || this.salvando()) return;
    this.formErro.set('');
    this.aviso.set('');
    this.salvando.set(true);
    const ano = Number(this.formAno());
    this.service
      .criar({ ano, mes: Number(mes), descricao: this.formDescricao().trim() })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.salvando.set(false)),
      )
      .subscribe({
        next: (c) => {
          if (c.ano === this.ano())
            this.calendarios.update((cs) => [...cs, c].sort((a, b) => a.mes - b.mes));
          this.aviso.set(`Calendário de ${MESES[c.mes - 1]}/${c.ano} aberto em elaboração.`);
          this.formMes.set(null);
          this.formDescricao.set('');
          this.formTentou.set(false);
        },
        error: (err) => this.formErro.set(mensagemErro(err, 'Não foi possível abrir o mês.')),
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
