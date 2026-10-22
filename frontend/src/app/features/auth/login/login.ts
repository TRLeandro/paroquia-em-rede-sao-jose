import { Component, DestroyRef, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import { safeReturnUrl } from '../../../core/auth/permissions';
import { AuthService } from '../../../core/auth/auth.service';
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
  readonly error = signal('');
  readonly submitted = signal(false);
  readonly wrongCredentials = signal(false);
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
        next: (user) => {
          void this.router.navigateByUrl(
            safeReturnUrl(this.route.snapshot.queryParamMap.get('returnUrl'), user),
          );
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
}
