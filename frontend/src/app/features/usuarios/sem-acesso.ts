import { Component, inject } from '@angular/core';
import { AuthService } from '../../core/auth/auth.service';
@Component({
  selector: 'app-sem-acesso',
  template: `<h1 class="h2">Nenhum acesso disponível</h1>
    <p>
      Sua conta está ativa, mas não possui acesso às áreas do sistema. Solicite a configuração a um
      gestor.
    </p>
    <button class="btn btn-secondary" (click)="auth.logout()">Sair</button>`,
})
export class SemAcessoComponent {
  readonly auth = inject(AuthService);
}
