import { Component, inject } from '@angular/core';
import { AuthService } from '../../core/auth/auth.service';
@Component({
  selector: 'app-sem-acesso',
  template: `<div class="sem-acesso">
    <section aria-labelledby="sem-acesso-titulo">
      <h1 id="sem-acesso-titulo" class="h2">Nenhum acesso disponível</h1>
      <p>
        Sua conta está ativa, mas não possui acesso às áreas do sistema. Solicite a configuração a
        um gestor.
      </p>
      <button class="btn btn-secondary" (click)="auth.logout()">Sair</button>
    </section>
  </div>`,
  styles: `
    :host {
      flex: 1;
      display: grid;
    }
    .sem-acesso {
      display: grid;
      place-items: center;
      padding: 24px;
    }
    section {
      width: 100%;
      max-width: 480px;
      text-align: center;
    }
    h1 {
      margin: 0 0 12px;
    }
    p {
      margin: 0 0 24px;
      color: var(--ink-2);
      line-height: 1.5;
    }
  `,
})
export class SemAcessoComponent {
  readonly auth = inject(AuthService);
}
