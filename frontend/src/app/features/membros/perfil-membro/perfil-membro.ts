import { CommonModule, ViewportScroller } from '@angular/common';
import { Component, OnInit, afterNextRender, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { BehaviorSubject, catchError, combineLatest, defer, finalize, of, switchMap } from 'rxjs';
import { MembroDetalhe, MembroItem } from '../../../core/models/membro.model';
import { MembroAcoes } from '../membro-acoes';
import { MembroDialogosComponent } from '../membro-dialogos';
@Component({
  selector: 'app-perfil-membro',
  standalone: true,
  imports: [CommonModule, RouterLink, MembroDialogosComponent],
  templateUrl: './perfil-membro.html',
  styleUrl: './perfil-membro.css',
})
export class PerfilMembroComponent extends MembroAcoes implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly viewport = inject(ViewportScroller);
  constructor() {
    super();
    afterNextRender(() => this.viewport.scrollToPosition([0, 0]));
  }
  private readonly recarregar = new BehaviorSubject<void>(undefined);
  readonly perfil = signal<MembroDetalhe | null>(null);
  readonly carregando = signal(false);
  readonly erro = signal('');
  readonly resumo = computed<MembroItem | null>(() => {
    const m = this.perfil();
    if (!m || !m.status_aprovacao || typeof m.ativo !== 'boolean') return null;
    return {
      id: m.id,
      nome: m.nome,
      idade: this.membroService.calcularIdade(m.data_nascimento),
      telefone: m.telefone ?? '',
      pastoral: m.pastoral.nome,
      pastoral_id: m.pastoral.id,
      responsavel: m.responsavel ?? null,
      status_aprovacao: m.status_aprovacao,
      ativo: m.ativo,
    };
  });
  ngOnInit(): void {
    combineLatest([this.route.paramMap, this.recarregar])
      .pipe(
        switchMap(([params]) =>
          defer(() => {
            this.perfil.set(null);
            this.erro.set('');
            this.carregando.set(true);
            const id = params.get('id');
            if (!id || !/^[1-9]\d*$/.test(id)) {
              this.erro.set('Membro não encontrado.');
              this.carregando.set(false);
              return of(null);
            }
            return this.membroService.obterPorId(Number(id)).pipe(
              catchError((error) => {
                this.erro.set(
                  error.status === 403
                    ? 'Você não tem permissão para visualizar este membro.'
                    : error.status === 404
                      ? 'Membro não encontrado.'
                      : 'Não foi possível carregar o perfil. Tente novamente.',
                );
                return of(null);
              }),
              finalize(() => this.carregando.set(false)),
            );
          }),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((m) => this.perfil.set(m));
  }
  tentarNovamente(): void {
    this.recarregar.next();
  }
  override confirmarDesativacao(): void {
    const membro = this.membroParaDesativar();
    if (!membro || !this.authService.canDesativar() || this.isDesativando()) return;
    this.isDesativando.set(true);
    this.membroService
      .desativar(membro.id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isDesativando.set(false)),
      )
      .subscribe({
        next: (response) => {
          this.perfil.update((m) => (m ? { ...m, ativo: response.ativo } : m));
          this.isDesativando.set(false);
          this.fecharConfirmarDesativar();
          this.toastService.success('Membro desativado com sucesso.');
        },
        error: () => this.toastService.error('Não foi possível desativar o membro.'),
      });
  }
}
