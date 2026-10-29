import { Component, DestroyRef, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import { safeReturnUrl } from '../../../core/auth/permissions';
import { AuthService } from '../../../core/auth/auth.service';
import { AuthUser, isMfaChallenge, MfaChallenge } from '../../../core/auth/auth.models';
import { AuthLayoutComponent } from '../auth-layout/auth-layout';
@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, AuthLayoutComponent],
  templateUrl: './login.html',
  styleUrls: ['../auth-form.css', './login.css'],
})
export class LoginComponent {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  readonly loading = signal(false);
  /** Olhinho: mostra ou esconde a senha digitada. */
  readonly verSenha = signal(false);
  readonly error = signal('');
  readonly submitted = signal(false);
  readonly wrongCredentials = signal(false);
  /** Segundo passo: código de 6 dígitos enviado por e-mail. */
  readonly desafio = signal<MfaChallenge | null>(null);
  readonly codigo = signal('');
  readonly erroCodigo = signal('');
  readonly form = inject(FormBuilder).nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });
  constructor() {
    this.form.controls.password.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.wrongCredentials.set(false));
  }
  invalid(field: 'email' | 'password') {
    const control = this.form.controls[field];
    return control.invalid && (control.touched || this.submitted());
  }
  submit() {
    if (this.loading()) return;
    this.submitted.set(true);
    this.error.set('');
    this.wrongCredentials.set(false);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    const value = this.form.getRawValue();
    this.auth
      .login({ ...value, email: value.email.trim().toLowerCase() })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: (resultado) => {
          if (isMfaChallenge(resultado)) {
            this.codigo.set('');
            this.erroCodigo.set('');
            this.desafio.set(resultado);
            return;
          }
          this.entrar(resultado);
        },
        error: (error: unknown) => {
          this.wrongCredentials.set(error instanceof HttpErrorResponse && error.status === 401);
          this.error.set(
            error instanceof HttpErrorResponse && error.status === 401
              ? 'E-mail ou senha incorretos. Confira os dados e tente de novo.'
              : 'Não foi possível entrar. Verifique sua conexão e tente novamente.',
          );
        },
      });
  }
  private entrar(user: AuthUser) {
    void this.router.navigateByUrl(
      safeReturnUrl(this.route.snapshot.queryParamMap.get('returnUrl'), user),
    );
  }
  digitarCodigo(valor: string) {
    this.codigo.set(valor.replace(/\D/g, '').slice(0, 6));
    this.erroCodigo.set('');
  }
  confirmarCodigo() {
    const d = this.desafio();
    if (!d || this.loading()) return;
    if (this.codigo().length !== 6) {
      this.erroCodigo.set('Digite os 6 números do código.');
      return;
    }
    this.loading.set(true);
    this.auth
      .confirmarCodigo(d.desafio, this.codigo())
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: (user) => this.entrar(user),
        error: (e: unknown) => {
          const detalhe = e instanceof HttpErrorResponse ? e.error?.detail : '';
          const codigo = e instanceof HttpErrorResponse ? e.error?.code : '';
          if (codigo === 'mfa_expirado' || codigo === 'mfa_bloqueado') {
            this.voltar();
            this.error.set(detalhe);
            return;
          }
          this.erroCodigo.set(detalhe || 'Não foi possível validar o código. Tente de novo.');
        },
      });
  }
  voltar() {
    this.desafio.set(null);
    this.codigo.set('');
    this.erroCodigo.set('');
    this.form.controls.password.setValue('');
  }
}
