import { Injectable, computed, inject } from '@angular/core';
import { AuthService } from '../auth/auth.service';
import { hasRole, MANAGER_ROLES } from '../auth/permissions';
@Injectable({ providedIn: 'root' })
export class AuthPerfilService {
  private readonly auth = inject(AuthService);
  readonly usuario = this.auth.currentUser;
  readonly currentRole = computed(() => this.usuario()?.perfis.join(', ') ?? '');
  readonly userName = computed(() => this.usuario()?.nome_completo ?? '');
  readonly roleLabel = computed(
    () =>
      this.usuario()
        ?.perfis.map(
          (p) =>
            ({ PAROCO: 'Pároco', ADMINISTRADOR: 'Administrador', COORDENADOR: 'Coordenador' })[p],
        )
        .join(' / ') ?? '',
  );
  readonly visaoGlobal = computed(() => hasRole(this.usuario(), MANAGER_ROLES));
  readonly pastoralId = computed(() => this.usuario()?.pastoral_id ?? null);
  readonly canDesativar = this.visaoGlobal;
  readonly isAdmin = computed(() => hasRole(this.usuario(), ['ADMINISTRADOR']));
  readonly canEditar = computed(() =>
    hasRole(this.usuario(), ['PAROCO', 'ADMINISTRADOR', 'COORDENADOR']),
  );
  podeEditarMembro(membro: { pastoral_id?: number }): boolean {
    return (
      hasRole(this.usuario(), MANAGER_ROLES) ||
      (hasRole(this.usuario(), ['COORDENADOR']) &&
        this.pastoralId() !== null &&
        membro.pastoral_id === this.pastoralId())
    );
  }
  podeAvisar(membro: { pastoral_id?: number }): boolean {
    return this.podeEditarMembro(membro);
  }
}
