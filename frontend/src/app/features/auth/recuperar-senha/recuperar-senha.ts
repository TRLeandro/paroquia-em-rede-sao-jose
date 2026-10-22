import { Component, DestroyRef, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import { AuthService } from '../../../core/auth/auth.service';
import { AuthLayoutComponent } from '../auth-layout/auth-layout';
@Component({
  selector: 'app-recuperar-senha',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, AuthLayoutComponent],
  templateUrl: './recuperar-senha.html',
  styleUrls: ['../auth-form.css', './recuperar-senha.css'],
})
export class RecuperarSenhaComponent {
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);
  readonly loading = signal(false);
  readonly sent = signal(false);
  readonly error = signal('');
  readonly submitted = signal(false);
  readonly form = inject(FormBuilder).nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
  });
  invalid() {
    const control = this.form.controls.email;
    return control.invalid && (control.touched || this.submitted());
  }
  submit() {
    if (this.loading()) return;
    this.submitted.set(true);
    this.error.set('');
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.loading.set(true);
    this.auth
      .recuperarSenha(this.form.getRawValue().email.trim().toLowerCase())
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.loading.set(false)),
      )
      .subscribe({
        next: () => this.sent.set(true),
        error: () => this.error.set('Não foi possível enviar as instruções. Tente novamente.'),
      });
  }
}
