import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { of } from 'rxjs';
import { signal } from '@angular/core';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AuthService } from '../../core/auth/auth.service';
import { LoginComponent } from './login/login';
import { RecuperarSenhaComponent } from './recuperar-senha/recuperar-senha';
import { deferred } from '../../../testing/helpers';
let auth: {
  login: ReturnType<typeof vi.fn>;
  recuperarSenha: ReturnType<typeof vi.fn>;
  notice: ReturnType<typeof signal<string>>;
};
beforeEach(() => {
  auth = {
    login: vi.fn(() => of({})),
    recuperarSenha: vi.fn(() => of({ detail: 'ok' })),
    notice: signal(''),
  };
  TestBed.configureTestingModule({
    providers: [provideRouter([]), { provide: AuthService, useValue: auth }],
  });
});
afterEach(() => {
  TestBed.resetTestingModule();
  vi.restoreAllMocks();
});
it('login valida campos e associa mensagens acessíveis', () => {
  const fixture = TestBed.createComponent(LoginComponent);
  fixture.detectChanges();
  fixture.componentInstance.submit();
  fixture.detectChanges();
  expect(auth.login).not.toHaveBeenCalled();
  expect(fixture.nativeElement.querySelector('#email').getAttribute('aria-describedby')).toBe(
    'email-error',
  );
  fixture.componentInstance.form.setValue({ email: 'inválido', password: 'senha' });
  fixture.componentInstance.submit();
  expect(auth.login).not.toHaveBeenCalled();
  expect(fixture.nativeElement.querySelector('#password').getAttribute('autocomplete')).toBe(
    'current-password',
  );
});
it('login bloqueia duplo envio, mostra carregamento e navega após sucesso', () => {
  const pending = deferred<any>();
  auth.login.mockReturnValue(pending);
  const router = TestBed.inject(Router);
  const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
  const fixture = TestBed.createComponent(LoginComponent);
  fixture.componentInstance.form.setValue({ email: 'padre@paroquia.org', password: 'senha' });
  fixture.componentInstance.submit();
  fixture.componentInstance.submit();
  fixture.detectChanges();
  expect(auth.login).toHaveBeenCalledOnce();
  expect(fixture.nativeElement.querySelector('button[type=submit]').disabled).toBe(true);
  pending.next({});
  pending.complete();
  expect(navigate).toHaveBeenCalledWith('/dashboard');
  expect(fixture.componentInstance.loading()).toBe(false);
});
it.each([401, 0])('login exibe falha %s e permite repetir', (status) => {
  const pending = deferred<any>();
  auth.login.mockReturnValue(pending);
  const fixture = TestBed.createComponent(LoginComponent);
  fixture.componentInstance.form.setValue({ email: 'a@b.org', password: 'senha' });
  fixture.componentInstance.submit();
  pending.error(new HttpErrorResponse({ status }));
  fixture.detectChanges();
  expect(fixture.nativeElement.querySelector('[role=alert]').textContent).toContain(
    status === 401 ? 'incorretos' : 'conexão',
  );
  expect(fixture.componentInstance.loading()).toBe(false);
  auth.login.mockReturnValue(deferred());
  fixture.componentInstance.submit();
  expect(auth.login).toHaveBeenCalledTimes(2);
});
it('recuperação valida e-mail, confirma genericamente e fornece retorno', () => {
  const fixture = TestBed.createComponent(RecuperarSenhaComponent);
  fixture.componentInstance.submit();
  fixture.detectChanges();
  expect(auth.recuperarSenha).not.toHaveBeenCalled();
  fixture.componentInstance.form.setValue({ email: 'a@b.org' });
  fixture.componentInstance.submit();
  fixture.detectChanges();
  expect(auth.recuperarSenha).toHaveBeenCalledWith('a@b.org');
  expect(fixture.nativeElement.querySelector('[role=status]').textContent).toContain(
    'Se o e-mail estiver cadastrado',
  );
  expect(fixture.nativeElement.querySelector('a').getAttribute('href')).toBe('/login');
});
it('recuperação bloqueia duplo envio e permite repetir após falha', () => {
  const pending = deferred<any>();
  auth.recuperarSenha.mockReturnValue(pending);
  const fixture = TestBed.createComponent(RecuperarSenhaComponent);
  fixture.componentInstance.form.setValue({ email: 'a@b.org' });
  fixture.componentInstance.submit();
  fixture.componentInstance.submit();
  fixture.detectChanges();
  expect(auth.recuperarSenha).toHaveBeenCalledOnce();
  expect(fixture.nativeElement.querySelector('button[type=submit]').disabled).toBe(true);
  pending.error(Error());
  fixture.detectChanges();
  expect(fixture.nativeElement.querySelector('[role=alert]')).not.toBeNull();
  expect(fixture.componentInstance.loading()).toBe(false);
});
