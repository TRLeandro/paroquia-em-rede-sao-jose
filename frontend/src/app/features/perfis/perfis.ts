import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { forkJoin } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { PageHeaderComponent } from '../../shared/components/page-header/page-header';
import { AuthService } from '../../core/auth/auth.service';
import { hasRole, MANAGER_ROLES } from '../../core/auth/permissions';
import { PERFIS_API } from './perfis.api';
import { isEligible, Pastoral, UsuarioPerfil } from './perfis.models';
import { AlterarPerfilComponent } from './alterar-perfil/alterar-perfil';
@Component({
  selector: 'app-perfis',
  standalone: true,
  imports: [PageHeaderComponent],
  templateUrl: './perfis.html',
  styleUrl: './perfis.css',
})
export class PerfisComponent {
  private readonly api = inject(PERFIS_API);
  private readonly dialog = inject(MatDialog);
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly success = signal('');
  readonly users = signal<UsuarioPerfil[]>([]);
  readonly pastorais = signal<Pastoral[]>([]);
  readonly coordenadores = computed(() =>
    this.users().filter((user) => user.perfil === 'COORDENADOR'),
  );
  readonly elegiveis = computed(() => this.users().filter((user) => isEligible(user)));
  readonly canManage = computed(() => hasRole(this.auth.currentUser(), MANAGER_ROLES));
  constructor() {
    this.load();
  }
  load() {
    if (!this.canManage()) return;
    this.loading.set(true);
    this.error.set('');
    forkJoin({ users: this.api.users(), pastorais: this.api.pastorais() })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (data) => {
          this.users.set(data.users);
          this.pastorais.set(data.pastorais);
          this.loading.set(false);
        },
        error: () => {
          this.error.set('Não foi possível carregar os perfis. Tente novamente.');
          this.loading.set(false);
        },
      });
  }
  pastoralName(id: number | null) {
    return this.pastorais().find((pastoral) => pastoral.id === id)?.nome ?? 'Sem pastoral';
  }
  open(user: UsuarioPerfil) {
    if (!this.canManage() || !(user.perfil === 'COORDENADOR' || isEligible(user))) return;
    const demote = user.perfil === 'COORDENADOR';
    this.dialog
      .open(AlterarPerfilComponent, {
        panelClass: 'profile-dialog',
        backdropClass: 'profile-dialog-backdrop',
        width: '520px',
        maxWidth: 'calc(100vw - 32px)',
        autoFocus: 'first-tabbable',
        restoreFocus: true,
        ariaLabel: demote ? 'Rebaixar a Membro' : 'Promover a Coordenador',
        data: { user, pastorais: this.pastorais(), coordenadores: this.coordenadores() },
      })
      .afterClosed()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((changed) => {
        if (changed) {
          this.success.set(
            demote
              ? 'Coordenador rebaixado a Membro com sucesso!'
              : 'Membro promovido a Coordenador com sucesso!',
          );
          this.load();
        }
      });
  }
}
