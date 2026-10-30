import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { of, throwError } from 'rxjs';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AuthService } from '../../core/auth/auth.service';
import { authStub } from '../../../testing/auth-stub';
import { deferred } from '../../../testing/helpers';
import { pessoas, pastorais } from '../../core/auth/mock-data';
import { PERFIS_API, PerfisApi } from './perfis.api';
import { PessoaPerfil, PerfilAlterado } from './perfis.models';
import { PerfisComponent } from './perfis';
import { AlterarPerfilComponent, AlterarPerfilData } from './alterar-perfil/alterar-perfil';
let api: PerfisApi;
let stub: ReturnType<typeof authStub>;
let ref: { close: ReturnType<typeof vi.fn>; disableClose: boolean };
let data: AlterarPerfilData;
let dialog: { open: ReturnType<typeof vi.fn> };
beforeEach(() => {
  stub = authStub();
  ref = { close: vi.fn(), disableClose: false };
  data = { user: structuredClone(pessoas[3]), pastorais };
  dialog = { open: vi.fn(() => ({ afterClosed: () => of(true) })) };
  api = {
    pessoas: vi.fn(() => of(structuredClone(pessoas))),
    pastorais: vi.fn(() => of(pastorais)),
    change: vi.fn(() =>
      of({
        id: 104,
        nome_completo: 'Maria Silva',
        perfis: ['COORDENADOR' as const],
        pastoral_id: 1,
      }),
    ),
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
  vi.restoreAllMocks();
});
it('lista pessoas ativas e coordenadores, sem Admin entre os promovíveis', () => {
  const fixture = TestBed.createComponent(PerfisComponent);
  fixture.detectChanges();
  const text = fixture.nativeElement.textContent;
  for (const name of ['Mateus Viana', 'Maria Silva', 'Pedro Santos']) expect(text).toContain(name);
  for (const name of ['Ana Souza', 'Pe. Antônio', 'Suporte UNITINS'])
    expect(text).not.toContain(name);
});
it('mostra carregamento e listas vazias', () => {
  const pending = deferred<PessoaPerfil[]>();
  vi.mocked(api.pessoas).mockReturnValue(pending);
  const fixture = TestBed.createComponent(PerfisComponent);
  fixture.detectChanges();
  expect(fixture.nativeElement.textContent).toContain('Carregando');
  pending.next([]);
  pending.complete();
  fixture.detectChanges();
  expect(fixture.nativeElement.textContent).toContain('Nenhuma pessoa elegível');
});
it('limpa ações após erro e permite nova tentativa', () => {
  const fixture = TestBed.createComponent(PerfisComponent);
  vi.mocked(api.pessoas).mockReturnValueOnce(throwError(() => Error()));
  fixture.componentInstance.load();
  fixture.detectChanges();
  expect(fixture.nativeElement.querySelector('[role=alert]')).not.toBeNull();
  expect(fixture.componentInstance.users()).toHaveLength(0);
  fixture.componentInstance.open(data.user);
  expect(dialog.open).not.toHaveBeenCalled();
  fixture.nativeElement.querySelector('.error button').click();
  expect(fixture.componentInstance.error()).toBe('');
});
it('consulta perfis como ADMINISTRADOR', () => {
  stub.currentUser.update((user) => ({ ...user!, perfis: ['ADMINISTRADOR'] }));
  const fixture = TestBed.createComponent(PerfisComponent);
  fixture.detectChanges();
  expect(api.pessoas).toHaveBeenCalled();
});
it.each(['COORDENADOR'] as const)('não consulta perfis como %s', (perfil) => {
  stub.currentUser.update((user) => ({ ...user!, perfis: [perfil] }));
  const fixture = TestBed.createComponent(PerfisComponent);
  fixture.detectChanges();
  expect(api.pessoas).not.toHaveBeenCalled();
});
it('exibe indisponibilidade sem listas vazias quando a API não oferece a listagem', () => {
  vi.mocked(api.pessoas).mockReturnValue(throwError(() => new HttpErrorResponse({ status: 404 })));
  const fixture = TestBed.createComponent(PerfisComponent);
  fixture.detectChanges();
  expect(fixture.nativeElement.querySelector('[role=alert]').textContent).toContain('indisponível');
  expect(fixture.nativeElement.querySelector('.profiles-grid')).toBeNull();
  expect(api.change).not.toHaveBeenCalled();
});
it('envia ao modal o alerta sobre o último coordenador ativo', () => {
  const fixture = TestBed.createComponent(PerfisComponent);
  fixture.componentInstance.open(pessoas[2]);
  expect(dialog.open).toHaveBeenCalledWith(
    AlterarPerfilComponent,
    expect.objectContaining({ data: expect.objectContaining({ lastCoordinator: true }) }),
  );
});
it('cancelamento não recarrega; sucesso recarrega', () => {
  dialog.open.mockReturnValueOnce({ afterClosed: () => of(undefined) });
  const fixture = TestBed.createComponent(PerfisComponent);
  fixture.componentInstance.open(data.user);
  expect(api.pessoas).toHaveBeenCalledOnce();
  fixture.componentInstance.open(data.user);
  expect(api.pessoas).toHaveBeenCalledTimes(2);
  expect(fixture.componentInstance.success()).toContain('promovida');
});
it('promoção exige pastoral e email para pessoa sem conta', () => {
  const fixture = TestBed.createComponent(AlterarPerfilComponent);
  const component = fixture.componentInstance;
  component.submit();
  fixture.detectChanges();
  expect(api.change).not.toHaveBeenCalled();
  expect(fixture.nativeElement.querySelector('#pastoral-error')).not.toBeNull();
  component.form.controls.pastoralId.setValue(1);
  component.submit();
  expect(api.change).not.toHaveBeenCalled();
  component.form.controls.email.setValue('Maria@paroquia.org');
  component.submit();
  expect(api.change).toHaveBeenCalledWith(104, {
    acao: 'PROMOVER',
    pastoral_id: 1,
    email: 'maria@paroquia.org',
  });
  expect(ref.close).toHaveBeenCalledWith(true);
});
it('conta existente não exige email nem substitui coordenadores', () => {
  data.user = structuredClone(pessoas[1]);
  const component = TestBed.createComponent(AlterarPerfilComponent).componentInstance;
  component.form.controls.pastoralId.setValue(1);
  component.submit();
  expect(api.change).toHaveBeenCalledWith(102, { acao: 'PROMOVER', pastoral_id: 1 });
});
it('bloqueia envio duplicado e exibe erros de campo do Django', () => {
  const pending = deferred<PerfilAlterado>();
  vi.mocked(api.change).mockReturnValue(pending);
  const component = TestBed.createComponent(AlterarPerfilComponent).componentInstance;
  component.form.patchValue({ pastoralId: 2, email: 'maria@paroquia.org' });
  component.submit();
  component.submit();
  component.cancel();
  expect(api.change).toHaveBeenCalledOnce();
  expect(ref.disableClose).toBe(true);
  expect(ref.close).not.toHaveBeenCalled();
  pending.error(
    new HttpErrorResponse({ status: 400, error: { email: ['Este e-mail já está em uso.'] } }),
  );
  expect(component.error()).toContain('já está em uso');
  expect(ref.disableClose).toBe(false);
  component.cancel();
  expect(ref.close).toHaveBeenCalledWith();
});
it('rebaixamento envia somente a ação e preserva outros perfis', () => {
  data.user = structuredClone(pessoas[2]);
  const component = TestBed.createComponent(AlterarPerfilComponent).componentInstance;
  component.submit();
  expect(api.change).toHaveBeenCalledWith(103, { acao: 'REBAIXAR' });
});
it('exige confirmação explícita para retirar o último coordenador e permite cancelar', () => {
  data.user = structuredClone(pessoas[2]);
  data.lastCoordinator = true;
  const fixture = TestBed.createComponent(AlterarPerfilComponent);
  const component = fixture.componentInstance;
  component.submit();
  fixture.detectChanges();
  expect(fixture.nativeElement.querySelector('.warning').textContent).toContain('sem Coordenador');
  expect(api.change).not.toHaveBeenCalled();
  component.cancel();
  expect(ref.close).toHaveBeenCalledWith();
});
it('confirma retirada do último coordenador sem enviar campos não suportados pela API', () => {
  data.user = structuredClone(pessoas[2]);
  data.lastCoordinator = true;
  const component = TestBed.createComponent(AlterarPerfilComponent).componentInstance;
  component.form.controls.confirmLastCoordinator.setValue(true);
  component.submit();
  expect(api.change).toHaveBeenCalledWith(103, { acao: 'REBAIXAR' });
});
it('não envia alteração se o operador perder o perfil de gestão com o modal aberto', () => {
  data.user = structuredClone(pessoas[2]);
  const component = TestBed.createComponent(AlterarPerfilComponent).componentInstance;
  stub.currentUser.update((user) => ({ ...user!, perfis: ['COORDENADOR'] }));
  component.submit();
  expect(api.change).not.toHaveBeenCalled();
  expect(component.error()).toContain('Apenas o Pároco ou o Administrador');
});

it('oculta rebaixamento do próprio usuário mesmo com múltiplos perfis', () => {
  const list = structuredClone(pessoas);
  list[0].usuario!.perfis.push('COORDENADOR');
  list[0].usuario!.pastoral_id = 1;
  vi.mocked(api.pessoas).mockReturnValue(of(list));
  const fixture = TestBed.createComponent(PerfisComponent);
  fixture.detectChanges();
  const button = fixture.nativeElement.querySelector('button[aria-label="Rebaixar Pe. Antônio"]');
  expect(button).toBeNull();
  fixture.componentInstance.open(list[0]);
  expect(dialog.open).not.toHaveBeenCalled();
});

it('chips filtram os coordenadores pela pastoral sem ocultar elegíveis sem conta', () => {
  const fixture = TestBed.createComponent(PerfisComponent);
  fixture.detectChanges();
  const c = fixture.componentInstance;
  c.pastoralFilter.set(1);
  expect(c.coordenadores().every((u) => u.usuario?.pastoral_id === 1)).toBe(true);
  expect(c.elegiveis().some((u) => !u.usuario)).toBe(true);
});
