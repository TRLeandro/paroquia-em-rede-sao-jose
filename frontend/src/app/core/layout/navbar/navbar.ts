import { Component, inject } from '@angular/core';
import { MatMenuModule } from '@angular/material/menu';
import { RouterLink } from '@angular/router';
import { AuthPerfilService, UserRole } from '../../services/auth-perfil.service';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [MatMenuModule, RouterLink],
  templateUrl: './navbar.html',
  styleUrl: './navbar.css',
})
export class NavbarComponent {
  readonly authService = inject(AuthPerfilService);

  trocarPerfil(perfil: UserRole): void {
    this.authService.setRole(perfil);
  }
}
