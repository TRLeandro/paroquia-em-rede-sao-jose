import { Component, DestroyRef, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import { AuthService } from '../../../core/auth/auth.service';
import { AuthLayoutComponent } from '../auth-layout/auth-layout';

@Component({
  selector: 'app-definir-senha',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, AuthLayoutComponent],
  templateUrl: './definir-senha.html',
  styleUrls: ['../auth-form.css', './definir-senha.css'],
})
export class DefinirSenhaComponent {
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly params = inject(ActivatedRoute).snapshot.queryParamMap;
  private readonly uid = this.params.get('uid') ?? '';
  private readonly token = this.params.get('token') ?? '';
  readonly hasLink = !!this.uid && !!this.token;
  readonly loading = signal(false);
  /** Olhinho: mostra ou esconde a senha digitada. */
  readonly verSenha = signal(false);
  readonly verConfirmacao = signal(false);
  readonly saved = signal(false);
  readonly error = signal('');
  readonly submitted = signal(false);
  readonly form = inject(FormBuilder).nonNullable.group(
    {
      password: ['', Validators.required],
      confirmation: ['', Validators.required],
    },
    {
      validators: (control) =>
        control.get('password')?.value === control.get('confirmation')?.value
          ? null
          : { passwordMismatch: true },
    },
  );

  invalid(field: 'password' | 'confirmation') {
    const control = this.form.controls[field];
    return control.invalid && (control.touched || this.submitted());
  }

  mismatch() {
    return (
      this.form.hasError('passwordMismatch') &&
      (this.form.controls.confirmation.touched || this.submitted())
    );
  }

  submit() {
    if (!this.hasLink || this.loading() || this.saved()) return;
    this.submitted.set(true);
    this.error.set('');
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.auth
      .definirSenha({
        uid: this.uid,
        token: this.token,
        password: this.form.getRawValue().password,
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: () => {
          this.form.reset();
          this.saved.set(true);
        },
        error: (error: unknown) => {
          const body = error instanceof HttpErrorResponse ? error.error : null;
          const message = body?.detail ?? body?.password;
          this.error.set(
            typeof message === 'string'
              ? message
              : Array.isArray(message)
                ? message.join(' ')
                : 'Não foi possível definir a senha. Verifique sua conexão e tente novamente.',
          );
        },
      });
  }
}
