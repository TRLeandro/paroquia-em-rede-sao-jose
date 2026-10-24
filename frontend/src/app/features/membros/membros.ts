import { CommonModule } from '@angular/common';
import { Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { MembroResumo } from '../../core/models/membro.model';
import { AuthService } from '../../core/auth/auth.service';
import { hasRole, MANAGER_ROLES } from '../../core/auth/permissions';
import { MembroService } from '../../core/services/membro.service';

type AbaFiltro = 'todos' | 'ativos' | 'pendentes' | 'inativos';
@Component({
  selector: 'app-membros',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './membros.html',
  styleUrl: './membros.css',
})
export class MembrosComponent implements OnInit {
  private readonly membroService = inject(MembroService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  readonly isParoco = computed(() => hasRole(this.auth.currentUser(), MANAGER_ROLES));
  readonly podeEditar = computed(() =>
    hasRole(this.auth.currentUser(), ['ADMINISTRADOR', 'COORDENADOR']),
  );
  readonly abaAtiva = signal<AbaFiltro>('todos');
  readonly termoBusca = signal('');
  readonly modalDesativarAberto = signal(false);
  readonly membroParaDesativar = signal<MembroResumo | null>(null);
  readonly feedbackMensagem = signal<string | null>(null);
  readonly erro = signal('');
  readonly carregando = signal(false);
  readonly salvando = signal(false);
  readonly membrosTodos = this.membroService.membros;
  readonly membrosPendentes = this.membroService.pendentes;
  readonly membrosAtivos = this.membroService.ativos;
  readonly membrosInativos = this.membroService.inativos;
  readonly totalTodos = computed(() => this.membrosTodos().length);
  readonly totalAtivos = computed(() => this.membrosAtivos().length);
  readonly totalPendentes = computed(() => this.membrosPendentes().length);
  readonly totalInativos = computed(() => this.membrosInativos().length);
  readonly membrosFiltrados = computed(() => {
    const lista =
      this.abaAtiva() === 'ativos'
        ? this.membrosAtivos()
        : this.abaAtiva() === 'pendentes'
          ? this.membrosPendentes()
          : this.abaAtiva() === 'inativos'
            ? this.membrosInativos()
            : this.membrosTodos();
    const busca = this.termoBusca().trim().toLowerCase();
    return lista.filter((m) => m.nome.toLowerCase().includes(busca));
  });
  ngOnInit() {
    this.carregar();
  }
  carregar() {
    if (this.carregando()) return;
    this.erro.set('');
    this.carregando.set(true);
    this.membroService
      .listar()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.carregando.set(false)),
      )
      .subscribe({
        error: () => this.erro.set('Não foi possível carregar os membros. Tente novamente.'),
      });
  }
  definirAba(aba: AbaFiltro) {
    this.abaAtiva.set(aba);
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
  irParaHomologacao() {
    if (this.isParoco()) void this.router.navigate(['/homologacao']);
  }
  abrirModalDesativar(membro: MembroResumo) {
    if (!this.isParoco() || !membro.ativo || membro.status_aprovacao !== 'APROVADO') return;
    this.membroParaDesativar.set(membro);
    this.modalDesativarAberto.set(true);
    this.erro.set('');
  }
  fecharModalDesativar() {
    if (this.salvando()) return;
    this.modalDesativarAberto.set(false);
    this.membroParaDesativar.set(null);
  }
  confirmarDesativacao() {
    const membro = this.membroParaDesativar();
    if (!this.isParoco() || !membro || this.salvando()) return;
    this.salvando.set(true);
    this.erro.set('');
    this.membroService
      .desativar(membro.id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.salvando.set(false)),
      )
      .subscribe({
        next: () => {
          this.modalDesativarAberto.set(false);
          this.membroParaDesativar.set(null);
          this.feedbackMensagem.set(`Membro ${membro.nome} desativado com sucesso.`);
        },
        error: () => this.erro.set('Não foi possível desativar o membro. Tente novamente.'),
      });
  }
}
