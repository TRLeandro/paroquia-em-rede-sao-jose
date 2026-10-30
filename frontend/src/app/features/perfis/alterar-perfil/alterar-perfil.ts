import { Component, DestroyRef, inject, signal } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import { AuthService } from '../../../core/auth/auth.service';
import { hasRole, PROFILE_MANAGER_ROLES } from '../../../core/auth/permissions';
import { PERFIS_API } from '../perfis.api';
import { AlterarPerfil, isCoordinator, Pastoral, PessoaPerfil } from '../perfis.models';
export interface AlterarPerfilData {
  user: PessoaPerfil;
  pastorais: Pastoral[];
  lastCoordinator?: boolean;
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
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);
  readonly demote = isCoordinator(this.data.user);
  readonly needsEmail = !this.demote && !this.data.user.usuario;
  readonly lastCoordinator = this.demote && this.data.lastCoordinator === true;
  readonly saving = signal(false);
  /** Explicação da ação fica atrás do ícone (i), como no resto do sistema. */
  readonly info = signal(false);
  get iniciais(): string {
    const p = this.data.user.nome_completo.trim().split(/\s+/);
    return ((p[0]?.[0] ?? '') + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase();
  }
  readonly error = signal('');
  readonly submitted = signal(false);
  readonly form = inject(FormBuilder).nonNullable.group({
    pastoralId: [null as number | null, this.demote ? [] : [Validators.required]],
    email: ['', this.needsEmail ? [Validators.required, Validators.email] : []],
    confirmLastCoordinator: [false, this.lastCoordinator ? [Validators.requiredTrue] : []],
  });
  cancel() {
    if (!this.saving()) this.ref.close();
  }
  submit() {
    if (this.saving()) return;
    this.submitted.set(true);
    this.error.set('');
    if (!hasRole(this.auth.currentUser(), PROFILE_MANAGER_ROLES)) {
      this.error.set('Apenas o Pároco ou o Administrador podem alterar perfis de acesso.');
      return;
    }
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
