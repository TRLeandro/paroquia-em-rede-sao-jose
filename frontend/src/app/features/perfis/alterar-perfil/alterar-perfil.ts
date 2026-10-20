import { Component, DestroyRef, inject, signal } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import { PERFIS_API } from '../perfis.api';
import { AlterarPerfil, isCoordinator, Pastoral, PessoaPerfil } from '../perfis.models';
export interface AlterarPerfilData {
  user: PessoaPerfil;
  pastorais: Pastoral[];
}
@Component({
  selector: 'app-alterar-perfil',
  standalone: true,
  imports: [ReactiveFormsModule, MatDialogModule],
  templateUrl: './alterar-perfil.html',
  styleUrl: './alterar-perfil.css',
})
export class AlterarPerfilComponent {
  readonly data = inject<AlterarPerfilData>(MAT_DIALOG_DATA);
  private readonly ref = inject(MatDialogRef<AlterarPerfilComponent>);
  private readonly api = inject(PERFIS_API);
  private readonly destroyRef = inject(DestroyRef);
  readonly demote = isCoordinator(this.data.user);
  readonly needsEmail = !this.demote && !this.data.user.usuario;
  readonly saving = signal(false);
  readonly error = signal('');
  readonly submitted = signal(false);
  readonly form = inject(FormBuilder).nonNullable.group({
    pastoralId: [null as number | null, this.demote ? [] : [Validators.required]],
    email: ['', this.needsEmail ? [Validators.required, Validators.email] : []],
  });
  cancel() {
    if (!this.saving()) this.ref.close();
  }
  submit() {
    if (this.saving()) return;
    this.submitted.set(true);
    this.error.set('');
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    const change: AlterarPerfil = this.demote
      ? { acao: 'REBAIXAR' }
      : {
          acao: 'PROMOVER',
          pastoral_id: value.pastoralId!,
          ...(this.needsEmail ? { email: value.email.trim().toLowerCase() } : {}),
        };
    this.saving.set(true);
    this.ref.disableClose = true;
    this.api
      .change(this.data.user.id, change)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => {
          this.saving.set(false);
          this.ref.disableClose = false;
        }),
      )
      .subscribe({
        next: () => this.ref.close(true),
        error: (error: unknown) => {
          const body = error instanceof HttpErrorResponse ? error.error : null;
          const message = body?.detail ?? body?.email ?? body?.pastoral_id ?? body?.acao;
          this.error.set(
            typeof message === 'string'
              ? message
              : Array.isArray(message)
                ? message.join(' ')
                : 'Não foi possível alterar o perfil. Tente novamente.',
          );
        },
      });
  }
}
