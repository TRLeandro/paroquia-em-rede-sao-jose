import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { of, throwError } from 'rxjs';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AuthService } from '../../core/auth/auth.service';
import { authStub } from '../../../testing/auth-stub';
import { deferred, controlClock } from '../../../testing/helpers';
import { usuarios, pastorais } from '../../../testing/fixtures';
import { PERFIS_API, PerfisApi } from './perfis.api';
import { UsuarioPerfil } from './perfis.models';
import { PerfisComponent } from './perfis';
import { AlterarPerfilComponent } from './alterar-perfil/alterar-perfil';
let api: PerfisApi;
let stub: ReturnType<typeof authStub>;
let ref: { close: ReturnType<typeof vi.fn>; disableClose: boolean };
let data: { user: UsuarioPerfil; pastorais: typeof pastorais; coordenadores: UsuarioPerfil[] };
let dialog: { open: ReturnType<typeof vi.fn> };
beforeEach(() => {
  controlClock();
  stub = authStub();
  ref = { close: vi.fn(), disableClose: false };
  data = {
    user: { ...usuarios[3] } as UsuarioPerfil,
    pastorais,
    coordenadores: [{ ...usuarios[2] } as UsuarioPerfil],
  };
  dialog = { open: vi.fn(() => ({ afterClosed: () => of(true) })) };
  api = {
    users: vi.fn(() => of(usuarios.map((user) => ({ ...user })) as UsuarioPerfil[])),
    pastorais: vi.fn(() => of(pastorais)),
    change: vi.fn(() => of({ ...usuarios[3] } as UsuarioPerfil)),
  };
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: AuthService, useValue: stub },
      { provide: PERFIS_API, useValue: api },
      { provide: MatDialog, useValue: dialog },
      { provide: MatDialogRef, useValue: ref },
      { provide: MAT_DIALOG_DATA, useValue: data },
    ],
  });
});
afterEach(() => {
  TestBed.resetTestingModule();
  vi.useRealTimers();
  vi.restoreAllMocks();
});
it('lista coordenadores e apenas membros elegíveis', () => {
  const fixture = TestBed.createComponent(PerfisComponent);
  fixture.detectChanges();
  const text = fixture.nativeElement.textContent;
  expect(text).toContain('Mateus Viana');
  expect(text).toContain('Maria Silva');
  expect(text).not.toContain('Pedro Santos');
  expect(text).not.toContain('Ana Souza');
  expect(text).not.toContain('Pe. Antônio');
});
it('mostra carregamento e listas vazias', () => {
  const pending = deferred<UsuarioPerfil[]>();
  vi.mocked(api.users).mockReturnValue(pending);
  const fixture = TestBed.createComponent(PerfisComponent);
  fixture.detectChanges();
  expect(fixture.nativeElement.textContent).toContain('Carregando');
  pending.next([]);
  pending.complete();
  fixture.detectChanges();
  expect(fixture.nativeElement.textContent).toContain('Nenhum membro elegível');
});
it('preserva lista após erro e permite nova tentativa', () => {
  const fixture = TestBed.createComponent(PerfisComponent);
  vi.mocked(api.users).mockReturnValueOnce(throwError(() => Error()));
  fixture.componentInstance.load();
  fixture.detectChanges();
  expect(fixture.nativeElement.querySelector('[role=alert]')).not.toBeNull();
  expect(fixture.componentInstance.users()).toHaveLength(6);
  fixture.nativeElement.querySelector('.error button').click();
  fixture.detectChanges();
  expect(fixture.componentInstance.error()).toBe('');
});
it('não consulta nem mostra ações ao coordenador', () => {
  stub.currentUser.update((user) => ({ ...user!, perfil: 'COORDENADOR' }));
  const fixture = TestBed.createComponent(PerfisComponent);
  fixture.detectChanges();
  expect(api.users).not.toHaveBeenCalled();
  expect(fixture.nativeElement.querySelector('button')).toBeNull();
});
it('cancelamento não recarrega; sucesso recarrega e mostra confirmação', () => {
  dialog.open.mockReturnValueOnce({ afterClosed: () => of(undefined) });
  const fixture = TestBed.createComponent(PerfisComponent);
  fixture.componentInstance.open(data.user);
  expect(api.users).toHaveBeenCalledOnce();
  fixture.componentInstance.open(data.user);
  expect(api.users).toHaveBeenCalledTimes(2);
  expect(fixture.componentInstance.success()).toContain('promovido');
});
it('diálogo exige pastoral e confirmação de substituição', () => {
  const fixture = TestBed.createComponent(AlterarPerfilComponent);
  const component = fixture.componentInstance;
  component.submit();
  fixture.detectChanges();
  expect(api.change).not.toHaveBeenCalled();
  expect(fixture.nativeElement.querySelector('#pastoral-error')).not.toBeNull();
  component.form.controls.pastoralId.setValue(1);
  component.submit();
  expect(component.error()).toContain('substituição');
  expect(api.change).not.toHaveBeenCalled();
  component.form.controls.substituir.setValue(true);
  component.submit();
  expect(api.change).toHaveBeenCalledWith(4, {
    perfil: 'COORDENADOR',
    pastoral_id: 1,
    substituir_coordenador: true,
  });
  expect(ref.close).toHaveBeenCalledWith(true);
});
it('diálogo bloqueia duplicidade e mantém erro sem fechar', () => {
  const pending = deferred<any>();
  vi.mocked(api.change).mockReturnValue(pending);
  const fixture = TestBed.createComponent(AlterarPerfilComponent);
  const component = fixture.componentInstance;
  component.form.controls.pastoralId.setValue(2);
  component.submit();
  component.submit();
  component.cancel();
  expect(api.change).toHaveBeenCalledOnce();
  expect(ref.disableClose).toBe(true);
  expect(ref.close).not.toHaveBeenCalled();
  pending.error(Error());
  expect(component.error()).toContain('Tente novamente');
  expect(ref.disableClose).toBe(false);
  component.cancel();
  expect(ref.close).toHaveBeenCalledWith();
});
it('diálogo de rebaixamento aceita motivo opcional e exige confirmação de pendências', () => {
  data.user = { ...usuarios[2] } as UsuarioPerfil;
  const fixture = TestBed.createComponent(AlterarPerfilComponent);
  const component = fixture.componentInstance;
  component.submit();
  expect(api.change).not.toHaveBeenCalled();
  component.form.controls.confirmarPendencias.setValue(true);
  component.submit();
  expect(api.change).toHaveBeenCalledWith(3, {
    perfil: 'MEMBRO',
    pastoral_id: 1,
    motivo: undefined,
    confirmar_sem_coordenador: true,
  });
});
