import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../auth/auth.service';
import { canSeeNavigation, hasRole, MANAGER_ROLES } from '../../auth/permissions';
import { NAV_ITEMS } from '../../navigation/nav-items';
import { ToastService } from '../../../shared/services/toast.service';
export const DESKTOP_QUERY = '(min-width: 761px)';
@Component({
  selector: 'app-sidebar',
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './sidebar.html',
  styleUrl: './sidebar.css',
})
export class SidebarComponent {
  readonly auth = inject(AuthService);
  readonly toast = inject(ToastService);
  readonly mobileOpen = signal(false);
  readonly account = signal(false);
  readonly profiles = signal(false);
  readonly availableProfiles = computed(
    () => this.auth.availableProfiles?.() ?? this.auth.currentUser()?.perfis ?? [],
  );
  readonly roleLabel = computed(
    () =>
      this.auth
        .currentUser()
        ?.perfis.map(
          (p) =>
            ({ PAROCO: 'Pároco', ADMINISTRADOR: 'Administrador', COORDENADOR: 'Coordenador' })[p] +
            (p === 'COORDENADOR' && this.auth.currentUser()?.pastoral_nome
              ? ' · ' + this.auth.currentUser()?.pastoral_nome
              : ''),
        )
        .join(' / ') ?? '',
  );
  readonly manager = computed(() => hasRole(this.auth.currentUser(), MANAGER_ROLES));
  readonly navItems = computed(() =>
    NAV_ITEMS.filter(
      (item) => !item.unavailable && canSeeNavigation(item, this.auth.currentUser()),
    ),
  );
}
