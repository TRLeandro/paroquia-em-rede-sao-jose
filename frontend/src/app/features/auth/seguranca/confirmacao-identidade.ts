import { Component, DestroyRef, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { DialogoComponent } from '../../../shared/components/dialogo/dialogo';
import { ConfirmacaoService } from '../../../core/auth/confirmacao.service';
import { SegurancaApi } from '../../../core/auth/seguranca.api';
import { AuthService } from '../../../core/auth/auth.service';
import { isMfaChallenge } from '../../../core/auth/auth.models';

@Component({
  selector: 'app-confirmacao-identidade',
  imports: [DialogoComponent, FormsModule],
  styleUrl: '../auth-form.css',
  template: `@if (confirmacao.aberta()) {
    <app-dialogo title="Confirme sua identidade" [error]="erro()" (closed)="cancelar()">
      <p class="subtitle" style="margin: -5px 0 12px">
        Para proteger sua conta, confirme sua identidade antes de continuar.
      </p>
      <form (ngSubmit)="confirmar()">
        @if (desafio()) {
          <p>Enviamos um código para {{ email() }}. Ele vale por dez minutos.</p>
          <div class="field">
            <label for="confirmacao-codigo">Código de acesso</label>
            <input
              id="confirmacao-codigo"
              name="codigo"
              autocomplete="one-time-code"
              inputmode="numeric"
              maxlength="6"
              [ngModel]="codigo()"
              (ngModelChange)="codigo.set($event)"
            />
          </div>
          <button
            class="btn btn-secondary"
            type="button"
            [disabled]="ocupado() || espera() > 0"
            (click)="reenviar()"
          >
            {{ espera() > 0 ? 'Reenviar código em ' + espera() + 's' : 'Reenviar código' }}
          </button>
        } @else {
          <div class="field">
            <label for="confirmacao-senha">Sua senha</label>
            <input
              id="confirmacao-senha"
              name="password"
              type="password"
              autocomplete="current-password"
              [ngModel]="senha()"
              (ngModelChange)="senha.set($event)"
            />
          </div>
        }
        <div style="display:flex;justify-content:flex-end;gap:12px;margin-top:16px">
          <button class="btn btn-secondary" type="button" (click)="cancelar()">Cancelar</button>
          <button class="btn btn-primary" type="submit" [disabled]="ocupado()">
            {{ ocupado() ? 'Confirmando…' : 'Confirmar' }}
          </button>
        </div>
      </form>
    </app-dialogo>
  }`,
})
export class ConfirmacaoIdentidadeComponent {
  readonly confirmacao = inject(ConfirmacaoService);
  private readonly api = inject(SegurancaApi);
  private readonly auth = inject(AuthService);
  readonly senha = signal('');
  readonly codigo = signal('');
  readonly desafio = signal('');
  readonly email = signal('');
  readonly erro = signal('');
  readonly ocupado = signal(false);
  readonly espera = signal(0);
  constructor() {
    effect(() => {
      if (!this.confirmacao.aberta() || !this.auth.currentUser()) {
        this.senha.set('');
        this.codigo.set('');
        this.desafio.set('');
        this.erro.set('');
        this.ocupado.set(false);
        if (!this.auth.currentUser()) this.confirmacao.concluir(false);
      }
    });
    const timer = window.setInterval(() => this.espera.update((v) => Math.max(0, v - 1)), 1000);
    inject(DestroyRef).onDestroy(() => {
      window.clearInterval(timer);
      this.confirmacao.concluir(false);
    });
  }
  cancelar() {
    this.confirmacao.concluir(false);
  }
  confirmar() {
    if (this.ocupado()) return;
    if ((!this.desafio() && !this.senha()) || (this.desafio() && !/^\d{6}$/.test(this.codigo()))) {
      this.erro.set(this.desafio() ? 'Informe os seis números do código.' : 'Informe sua senha.');
      return;
    }
    const geracao = this.confirmacao.geracao();
    const dados = this.desafio()
      ? { desafio: this.desafio(), codigo: this.codigo() }
      : {
          password: this.senha(),
          ...(this.confirmacao.somenteSenha() ? { escopo: 'acessos' as const } : {}),
        };
    this.ocupado.set(true);
    this.erro.set('');
    this.api.confirmar(dados).subscribe({
      next: (r) => {
        if (geracao !== this.confirmacao.geracao()) return;
        this.ocupado.set(false);
        this.senha.set('');
        if (isMfaChallenge(r)) {
          this.desafio.set(r.desafio);
          this.email.set(r.email);
          this.espera.set(r.reenvio_em_segundos ?? 60);
        } else this.confirmacao.concluir(true);
      },
      error: (e: unknown) => {
        if (geracao !== this.confirmacao.geracao()) return;
        this.ocupado.set(false);
        this.senha.set('');
        this.erro.set(
          e instanceof HttpErrorResponse
            ? (e.error?.detail ?? 'Não foi possível confirmar.')
            : 'Não foi possível confirmar.',
        );
      },
    });
  }
  reenviar() {
    if (this.ocupado() || this.espera() > 0) return;
    const geracao = this.confirmacao.geracao();
    this.ocupado.set(true);
    this.auth.reenviarCodigo(this.desafio()).subscribe({
      next: (r) => {
        if (geracao !== this.confirmacao.geracao()) return;
        this.ocupado.set(false);
        this.codigo.set('');
        this.espera.set(r.reenvio_em_segundos);
        this.erro.set('');
      },
      error: () => {
        if (geracao !== this.confirmacao.geracao()) return;
        this.ocupado.set(false);
        this.erro.set('Não foi possível reenviar. Aguarde ou cancele para tentar novamente.');
      },
    });
  }
}
