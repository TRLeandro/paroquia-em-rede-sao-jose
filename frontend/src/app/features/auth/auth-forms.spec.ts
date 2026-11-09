import { usuarios } from '../../core/auth/mock-data';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { of } from 'rxjs';
import { signal } from '@angular/core';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AuthService, SESSION_STORAGE } from '../../core/auth/auth.service';
import { AUTH_MODE } from '../../core/auth/auth.api';
import { isolatedStorage } from '../../../testing/helpers';
import { LoginComponent } from './login/login';
import { RecuperarSenhaComponent } from './recuperar-senha/recuperar-senha';
import { deferred } from '../../../testing/helpers';
let storage: Storage;
let auth: {
  login: ReturnType<typeof vi.fn>;
  confirmarCodigo: ReturnType<typeof vi.fn>;
  reenviarCodigo: ReturnType<typeof vi.fn>;
  recuperarSenha: ReturnType<typeof vi.fn>;
  notice: ReturnType<typeof signal<string>>;
  logoutFalhou: ReturnType<typeof signal<boolean>>;
};
beforeEach(() => {
  storage = isolatedStorage();
  auth = {
    login: vi.fn(() => of({})),
    confirmarCodigo: vi.fn(() => of(usuarios[0])),
    reenviarCodigo: vi.fn(() =>
      of({ detail: 'ok', email: 'p***@x.org', reenvio_em_segundos: 60, reenvios_restantes: 2 }),
    ),
    recuperarSenha: vi.fn(() => of({ detail: 'ok' })),
    notice: signal(''),
    logoutFalhou: signal(false),
  };
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: AuthService, useValue: auth },
      { provide: SESSION_STORAGE, useValue: storage },
      { provide: AUTH_MODE, useValue: 'http' },
    ],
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
  pending.next(usuarios[0]);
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
const desafio = {
  mfa_required: true as const,
  desafio: 'd1',
  email: 'p***@x.org',
  reenvio_em_segundos: 60,
  lembrar_horas: 168,
};
function abrirDesafio() {
  // Confirmar o código navega para o painel; aqui só interessa o que foi enviado.
  vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
  auth.login.mockReturnValue(of(desafio));
  const fixture = TestBed.createComponent(LoginComponent);
  fixture.detectChanges();
  fixture.componentInstance.form.setValue({ email: 'padre@x.org', password: 'senha' });
  fixture.componentInstance.submit();
  fixture.detectChanges();
  return fixture;
}
it('código: reenviar só após a espera e reinicia a contagem', () => {
  vi.useFakeTimers();
  try {
    const fixture = abrirDesafio();
    const c = fixture.componentInstance;
    expect(c.esperaReenvio()).toBe(60);
    c.reenviarCodigo();
    expect(auth.reenviarCodigo).not.toHaveBeenCalled();
    vi.advanceTimersByTime(60_000);
    expect(c.esperaReenvio()).toBe(0);
    c.reenviarCodigo();
    expect(auth.reenviarCodigo).toHaveBeenCalledWith('d1');
    expect(c.avisoCodigo()).toContain('novo código');
    expect(c.esperaReenvio()).toBe(60);
  } finally {
    vi.useRealTimers();
  }
});
it('código: dispensa de sete dias exige seleção e é enviada na confirmação', () => {
  const fixture = abrirDesafio();
  const c = fixture.componentInstance;
  expect(fixture.nativeElement.querySelector('input[name="lembrar"]').checked).toBe(false);
  expect(fixture.nativeElement.textContent).toContain(
    'Não pedir código neste navegador por 7 dias',
  );
  fixture.componentInstance.lembrar.set(true);
  c.digitarCodigo('123456');
  c.confirmarCodigo();
  expect(auth.confirmarCodigo).toHaveBeenCalledWith('d1', '123456', true);
  c.voltar();
  auth.login.mockReturnValue(of({ ...desafio, lembrar_horas: 0 }));
  c.form.setValue({ email: 'padre@x.org', password: 'senha' });
  c.submit();
  fixture.detectChanges();
  expect(fixture.nativeElement.querySelector('input[name="lembrar"]')).toBeNull();
  c.digitarCodigo('123456');
  c.confirmarCodigo();
  expect(auth.confirmarCodigo).toHaveBeenLastCalledWith('d1', '123456', false);
});

it('lembrar e-mail começa desmarcado e só persiste o endereço com escolha explícita', () => {
  const fixture = TestBed.createComponent(LoginComponent);
  fixture.detectChanges();
  const c = fixture.componentInstance;
  c.form.setValue({ email: 'Pessoa@example.test', password: 'senha-ficticia' });
  expect(c.lembrarEmail()).toBe(false);
  expect(storage.length).toBe(0);
  c.alterarLembrarEmail(true);
  expect(storage.getItem('paroquia.email-lembrado.v1.http')).toBe('pessoa@example.test');
  expect(storage.length).toBe(1);
  c.form.controls.password.setValue('outra-senha-ficticia');
  expect(storage.length).toBe(1);
  c.alterarLembrarEmail(false);
  expect(storage.length).toBe(0);
});
it('preenche e-mail lembrado, sem preencher senha ou dispensar código automaticamente', () => {
  storage.setItem('paroquia.email-lembrado.v1.http', 'pessoa@example.test');
  const fixture = TestBed.createComponent(LoginComponent);
  fixture.detectChanges();
  expect(fixture.componentInstance.form.getRawValue()).toEqual({
    email: 'pessoa@example.test',
    password: '',
  });
  expect(fixture.componentInstance.lembrarEmail()).toBe(true);
  expect(fixture.componentInstance.lembrar()).toBe(false);
});
it('atualiza somente e-mail válido enquanto a preferência está marcada', () => {
  const fixture = TestBed.createComponent(LoginComponent);
  fixture.detectChanges();
  const c = fixture.componentInstance;
  c.alterarLembrarEmail(true);
  c.form.controls.email.setValue('email-invalido');
  expect(storage.length).toBe(0);
  c.form.controls.email.setValue('outro@example.test');
  expect(storage.getItem('paroquia.email-lembrado.v1.http')).toBe('outro@example.test');
});
it('descarta preferência inválida e mantém modos HTTP e mock separados', () => {
  storage.setItem('paroquia.email-lembrado.v1.http', '{invalido');
  storage.setItem('paroquia.email-lembrado.v1.mock', 'mock@example.test');
  const fixture = TestBed.createComponent(LoginComponent);
  fixture.detectChanges();
  expect(fixture.componentInstance.form.controls.email.value).toBe('');
  expect(storage.getItem('paroquia.email-lembrado.v1.http')).toBeNull();
  expect(storage.getItem('paroquia.email-lembrado.v1.mock')).toBe('mock@example.test');
});
it('armazenamento indisponível não impede o preenchimento e login', () => {
  TestBed.overrideProvider(SESSION_STORAGE, { useValue: null });
  vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
  const fixture = TestBed.createComponent(LoginComponent);
  fixture.detectChanges();
  fixture.componentInstance.form.setValue({ email: 'pessoa@example.test', password: 'senha' });
  fixture.componentInstance.alterarLembrarEmail(true);
  expect(() => fixture.componentInstance.submit()).not.toThrow();
  expect(auth.login).toHaveBeenCalled();
});
