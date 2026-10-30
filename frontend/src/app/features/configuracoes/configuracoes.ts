import { inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { hasRole, PROFILE_MANAGER_ROLES } from '../../core/auth/permissions';
import { Component } from '@angular/core';
import { PagePlaceholderComponent } from '../../shared/components/page-placeholder/page-placeholder';

@Component({
  selector: 'app-configuracoes',
  standalone: true,
  imports: [PagePlaceholderComponent, RouterLink],
  templateUrl: './configuracoes.html',
  styleUrl: './configuracoes.css',
})
export class ConfiguracoesComponent {
  readonly auth = inject(AuthService);
  readonly canManage = () => hasRole(this.auth.currentUser(), PROFILE_MANAGER_ROLES);
}
