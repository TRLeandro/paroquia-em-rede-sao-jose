import { Component, DestroyRef, computed, inject, output, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { MatDialog } from '@angular/material/dialog';
import { forkJoin } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ToastService } from '../../shared/services/toast.service';
import { AuthService } from '../../core/auth/auth.service';
import { hasRole, PROFILE_MANAGER_ROLES } from '../../core/auth/permissions';
import { PERFIS_API } from './perfis.api';
import {
  isCoordinator,
  isEligible,
  isLastCoordinator,
  Pastoral,
  PessoaPerfil,
} from './perfis.models';
import { AlterarPerfilComponent } from './alterar-perfil/alterar-perfil';
@Component({
  selector: 'app-perfis',
  standalone: true,
  imports: [],
  templateUrl: './perfis.html',
  styleUrl: './perfis.css',
})
export class PerfisComponent {
  /** Fecha o pop-up (aberto pela tela de Membros). */
  readonly fechar = output<void>();
  private readonly api = inject(PERFIS_API);
  private readonly toast = inject(ToastService);
  private readonly dialog = inject(MatDialog);
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly success = signal('');
  readonly users = signal<PessoaPerfil[]>([]);
  readonly pastorais = signal<Pastoral[]>([]);
  readonly search = signal('');
  readonly pastoralFilter = signal<number | null>(null);
  readonly coordenadores = computed(() =>
    this.users().filter(
      (u) =>
        isCoordinator(u) &&
        (this.pastoralFilter() === null || u.usuario?.pastoral_id === this.pastoralFilter()),
    ),
  );
  readonly elegiveis = computed(() =>
    this.users().filter(
      (user) =>
        isEligible(user) &&
        this.canChange(user) &&
        user.nome_completo
          .toLocaleLowerCase('pt-BR')
          .includes(this.search().trim().toLocaleLowerCase('pt-BR')),
    ),
  );
  readonly canManage = computed(() => hasRole(this.auth.currentUser(), PROFILE_MANAGER_ROLES));
  constructor() {
    this.load();
  }
  load() {
    if (!this.canManage() || this.loading()) return;
    this.loading.set(true);
    this.error.set('');
    forkJoin({ users: this.api.pessoas(), pastorais: this.api.pastorais() })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (data) => {
          this.users.set(data.users);
          this.pastorais.set(data.pastorais);
          this.loading.set(false);
        },
        error: (error: unknown) => {
          this.users.set([]);
          this.pastorais.set([]);
          this.error.set(
            error instanceof HttpErrorResponse && [404, 501].includes(error.status)
              ? 'A gestão de perfis está indisponível no momento. Tente novamente mais tarde.'
              : 'Não foi possível carregar os perfis. Tente novamente.',
          );
          this.loading.set(false);
        },
      });
  }
  initials(name: string) {
    return name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join('');
  }
  pastoralName(id: number | null) {
    return this.pastorais().find((pastoral) => pastoral.id === id)?.nome ?? 'Sem pastoral';
  }
  canChange(user: PessoaPerfil) {
    return (
      this.canManage() &&
      !this.loading() &&
      !this.error() &&
      user.usuario?.id !== this.auth.currentUser()?.id
    );
  }
  open(user: PessoaPerfil) {
    if (!this.canChange(user) || !(isCoordinator(user) || isEligible(user))) return;
    const demote = isCoordinator(user);
    this.dialog
      .open(AlterarPerfilComponent, {
        panelClass: 'profile-dialog',
        backdropClass: 'profile-dialog-backdrop',
        width: '520px',
        maxWidth: 'calc(100vw - 32px)',
        autoFocus: 'first-tabbable',
        restoreFocus: true,
        ariaLabel: demote ? 'Retirar perfil de Coordenador' : 'Promover a Coordenador',
        data: {
          user,
          pastorais: this.pastorais(),
          lastCoordinator: isLastCoordinator(user, this.users()),
        },
      })
      .afterClosed()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((changed) => {
        if (changed) {
          this.success.set(
            demote
              ? 'Perfil de Coordenador retirado com sucesso!'
              : 'Pessoa promovida a Coordenador com sucesso!',
          );
          this.toast.success(this.success());
          this.load();
        }
      });
  }
}
