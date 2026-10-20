import { Component, DestroyRef, inject, signal } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import { PERFIS_API } from '../perfis.api';
import { AlterarPerfil, Pastoral, UsuarioPerfil } from '../perfis.models';
export interface AlterarPerfilData {
  user: UsuarioPerfil;
  pastorais: Pastoral[];
  coordenadores: UsuarioPerfil[];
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
  readonly demote = this.data.user.perfil === 'COORDENADOR';
  readonly saving = signal(false);
  readonly error = signal('');
  readonly submitted = signal(false);
  readonly form = inject(FormBuilder).group({
    pastoralId: [null as number | null, this.demote ? [] : [Validators.required]],
    motivo: [''],
    substituir: [false],
    confirmarPendencias: [false],
  });
  currentCoordinator() {
    return this.data.coordenadores.find(
      (user) => user.pastoral_id === this.form.controls.pastoralId.value,
    );
  }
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
    if (!this.demote && this.currentCoordinator() && !value.substituir) {
      this.error.set('Confirme a substituição do coordenador atual.');
      return;
    }
    if (this.demote && this.data.user.possui_pendencias && !value.confirmarPendencias) {
      this.error.set('Confirme que a pastoral ficará sem coordenador.');
      return;
    }
    const change: AlterarPerfil = this.demote
      ? {
          perfil: 'MEMBRO',
          pastoral_id: this.data.user.pastoral_id,
          motivo: value.motivo?.trim() || undefined,
          confirmar_sem_coordenador: value.confirmarPendencias ?? false,
        }
      : {
          perfil: 'COORDENADOR',
          pastoral_id: value.pastoralId,
          substituir_coordenador: value.substituir ?? false,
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
        error: (error: unknown) =>
          this.error.set(
            error instanceof HttpErrorResponse && [400, 403, 404].includes(error.status)
              ? error.error?.detail || 'Não foi possível alterar o perfil.'
              : 'Não foi possível alterar o perfil. Tente novamente.',
          ),
      });
  }
}
