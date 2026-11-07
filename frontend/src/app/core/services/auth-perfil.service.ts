import { Injectable, computed, inject } from '@angular/core';
import { AuthService } from '../auth/auth.service';
import { pode } from '../auth/permissions';
@Injectable({ providedIn: 'root' })
export class AuthPerfilService {
  private readonly auth = inject(AuthService);
  readonly usuario = this.auth.currentUser;
  readonly userName = computed(() => this.usuario()?.nome_completo ?? '');
  readonly currentRole = computed(() => (this.usuario()?.raiz ? 'Raiz' : 'Usuário'));
  readonly roleLabel = this.currentRole;
  readonly visaoGlobal = computed(() => true);
  readonly pastoralId = computed<number | null>(() => null);
  readonly canDesativar = computed(() => pode(this.usuario(), 'membros.desativar'));
  readonly isAdmin = computed(() => pode(this.usuario(), 'lgpd.revogar'));
  readonly canEditar = computed(() => pode(this.usuario(), 'membros.editar'));
  podeEditarMembro(m: { pastoral_id?: number }) {
    return pode(this.usuario(), 'membros.editar', m.pastoral_id);
  }
  podeAvisar(m: { pastoral_id?: number }) {
    return pode(this.usuario(), 'membros.enviar_aviso', m.pastoral_id);
  }
}
