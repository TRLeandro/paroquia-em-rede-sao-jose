import { computed, inject } from '@angular/core';
import { AuthService } from '../../auth/auth.service';
import { Component } from '@angular/core';
import { MatMenuModule } from '@angular/material/menu';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [MatMenuModule, RouterLink],
  templateUrl: './navbar.html',
  styleUrl: './navbar.css',
})
export class NavbarComponent {
  readonly auth = inject(AuthService);
  readonly user = this.auth.currentUser;
  readonly pastoralName = computed(() => this.user()?.pastoral_nome?.trim() || '');
  readonly initials = computed(() =>
    (this.user()?.nome_completo ?? '')
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((name) => name[0])
      .join(''),
  );
  readonly role = computed(
    () =>
      this.user()
        ?.perfis.map((perfil) =>
          perfil === 'COORDENADOR' && this.pastoralName()
            ? `Coordenador · ${this.pastoralName()}`
            : { PAROCO: 'Pároco', ADMINISTRADOR: 'Administrador', COORDENADOR: 'Coordenador' }[
                perfil
              ],
        )
        .join(' / ') ?? '',
  );
}
