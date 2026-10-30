import { MvpDialogComponent } from '../../shared/components/mvp-dialog/mvp-dialog';
import { CommonModule } from '@angular/common';
import { Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { telefoneFormatado } from '../../core/services/membro-data';
import { finalize } from 'rxjs';
import { MembroDetalhe } from '../../core/models/membro.model';
import { AuthService } from '../../core/auth/auth.service';
import { hasRole, MANAGER_ROLES } from '../../core/auth/permissions';
import { MembroService } from '../../core/services/membro.service';
type EstadoDecisao = 'idle' | 'recusando' | 'aprovado' | 'recusado';
@Component({
  selector: 'app-homologacao',
  standalone: true,
  imports: [CommonModule, MvpDialogComponent, RouterLink],
  templateUrl: './homologacao.html',
  styleUrl: './homologacao.css',
})
export class HomologacaoComponent implements OnInit {
  telefone(t: string | null | undefined): string {
    return telefoneFormatado(t);
  }
  private readonly membroService = inject(MembroService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  readonly papelAtual = computed(() => this.auth.currentUser()?.perfis.join(', ') ?? '');
  readonly isParoco = computed(() => hasRole(this.auth.currentUser(), MANAGER_ROLES));
  readonly filaPendentes = this.membroService.pendentes;
  readonly carregando = signal(false);
  readonly salvando = signal(false);
  readonly erro = signal('');
  readonly totalDecididosNaSessao = signal(0);
  readonly totalFilaSessao = signal(0);
  readonly membroDecidido = signal<MembroDetalhe | null>(null);
  readonly membroAtual = signal<MembroDetalhe | null>(null);
  readonly estadoDecisao = signal<EstadoDecisao>('idle');
  readonly membroExibido = computed(() => this.membroDecidido() ?? this.membroAtual());
  readonly filaVazia = computed(() => !this.filaPendentes().length);
  readonly numeroPendenciaAtual = computed(() =>
    Math.min(this.totalDecididosNaSessao() + 1, this.totalFilaSessao()),
  );
  readonly indicesBolinhas = computed(() =>
    Array.from({ length: this.totalFilaSessao() }, (_, i) => i),
  );
  ngOnInit() {
    this.carregar();
  }
  carregar() {
    if (!this.isParoco() || this.carregando() || this.salvando()) return;
    this.erro.set('');
    this.carregando.set(true);
    this.membroAtual.set(null);
    this.membroDecidido.set(null);
    this.estadoDecisao.set('idle');
    this.totalDecididosNaSessao.set(0);
    this.membroService
      .listar()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.totalFilaSessao.set(this.filaPendentes().length);
          this.carregarAtual();
        },
        error: () => {
          this.carregando.set(false);
          this.erro.set('Não foi possível carregar a fila. Tente novamente.');
        },
      });
  }
  private carregarAtual() {
    const membro = this.filaPendentes()[0];
    this.membroAtual.set(null);
    if (!membro) {
      this.carregando.set(false);
      return;
    }
    this.carregando.set(true);
    this.membroService
      .obterPorId(membro.id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.carregando.set(false)),
      )
      .subscribe({
        next: (m) => this.membroAtual.set(m),
        error: () => this.erro.set('Não foi possível carregar o cadastro. Tente novamente.'),
      });
  }
  obterIniciais(nome: string) {
    return nome
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0])
      .join('')
      .toUpperCase();
  }
  idade(value: string) {
    return this.membroService.calcularIdade(value);
  }
  readonly confirmarAprovacaoAberto = signal(false);
  aprovarCadastro() {
    if (this.isParoco() && this.membroAtual() && !this.salvando())
      this.confirmarAprovacaoAberto.set(true);
  }
  confirmarAprovacao() {
    if (this.confirmarAprovacaoAberto()) {
      this.confirmarAprovacaoAberto.set(false);
      this.decidir('APROVAR');
    }
  }
  iniciarRecusa() {
    if (this.isParoco() && !this.salvando() && this.membroAtual())
      this.estadoDecisao.set('recusando');
  }
  cancelarRecusa() {
    if (!this.salvando()) this.estadoDecisao.set('idle');
  }
  confirmarRecusa() {
    if (this.estadoDecisao() === 'recusando') this.decidir('RECUSAR');
  }
  private decidir(acao: 'APROVAR' | 'RECUSAR') {
    const membro = this.membroAtual();
    if (!this.isParoco() || !membro || this.salvando() || this.carregando()) return;
    this.salvando.set(true);
    this.erro.set('');
    const request =
      acao === 'APROVAR'
        ? this.membroService.homologar(membro.id)
        : this.membroService.recusar(membro.id);
    request
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.salvando.set(false)),
      )
      .subscribe({
        next: (r) => {
          this.membroDecidido.set({ ...membro, status_aprovacao: r.status_aprovacao });
          this.estadoDecisao.set(acao === 'APROVAR' ? 'aprovado' : 'recusado');
        },
        error: () => this.erro.set('Não foi possível registrar a decisão. Tente novamente.'),
      });
  }
  proximaPendencia() {
    if (!this.membroDecidido() || this.salvando()) return;
    this.totalDecididosNaSessao.update((n) => n + 1);
    this.membroDecidido.set(null);
    this.estadoDecisao.set('idle');
    this.carregarAtual();
  }
  voltarParaMembros() {
    void this.router.navigate(['/membros']);
  }
}
