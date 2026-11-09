import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom, of, Subject, throwError } from 'rxjs';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AUTH_API, AUTH_MODE } from './auth.api';
import { AuthService, SESSION_STORAGE } from './auth.service';
import { usuarios } from './mock-data';
import { isolatedStorage } from '../../../testing/helpers';
const user = structuredClone(usuarios[0]);
let api: any;
let storage: Storage;
let auth: AuthService;
let router: any;
beforeEach(() => {
  storage = isolatedStorage();
  router = { navigate: vi.fn().mockResolvedValue(true) };
  api = {
    login: vi.fn(() => of({ user })),
    loginCodigo: vi.fn(() => of({ user })),
    me: vi.fn(() => of(structuredClone(user))),
    refresh: vi.fn(() => of({ detail: 'ok' })),
    logout: vi.fn(() => of({})),
    recover: vi.fn(() => of({ detail: 'ok' })),
    definePassword: vi.fn(() => of({ detail: 'ok' })),
    reenviarCodigo: vi.fn(() => of({ detail: 'ok' })),
  };
  TestBed.configureTestingModule({
    providers: [
      { provide: AUTH_API, useValue: api },
      { provide: AUTH_MODE, useValue: 'http' },
      { provide: SESSION_STORAGE, useValue: storage },
      { provide: Router, useValue: router },
    ],
  });
});
afterEach(() => TestBed.resetTestingModule());
function service() {
  return (auth ??= TestBed.inject(AuthService));
}
afterEach(() => {
  auth = undefined as any;
});
it('consulta a API antes de restaurar identidade, sem depender do armazenamento', async () => {
  expect(service().currentUser()).toBeNull();
  expect(await firstValueFrom(auth.ensureSession())).toEqual(user);
  expect(api.me).toHaveBeenCalledWith();
});
it('remove credenciais legadas e não as restaura', async () => {
  storage.setItem('paroquia.auth.v1.http', 'credencial-antiga');
  storage.setItem('paroquia.mfa-dispositivo.v1.http', 'segredo');
  service();
  expect(storage.getItem('paroquia.auth.v1.http')).toBeNull();
  expect(storage.getItem('paroquia.mfa-dispositivo.v1.http')).toBeNull();
});
it('login publica signal e observable sem persistir credenciais ou identidade', async () => {
  await firstValueFrom(service().login({ email: user.email, password: 'senha-ficticia' }));
  expect(auth.currentUser()).toEqual(user);
  const evento = JSON.parse(storage.getItem(auth.storageKey)!);
  expect(Object.keys(evento).sort()).toEqual(['evento', 'tipo']);
  expect(JSON.stringify(evento)).not.toContain(user.email);
});
it('desafio MFA não autoriza sessão', async () => {
  api.login.mockReturnValue(of({ mfa_required: true, desafio: 'ficticio' }));
  await firstValueFrom(service().login({ email: user.email, password: 'senha' }));
  expect(auth.currentUser()).toBeNull();
});
it('confirma código e deixa o navegador reconhecido exclusivamente com a API', async () => {
  await firstValueFrom(service().confirmarCodigo('desafio', '123456', true));
  expect(api.loginCodigo).toHaveBeenCalledWith('desafio', '123456', true);
  expect(auth.currentUser()).toEqual(user);
});
it('401 na restauração renova e consulta identidade atual', async () => {
  api.me
    .mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 401 })))
    .mockReturnValue(of(user));
  expect(await firstValueFrom(service().ensureSession())).toEqual(user);
  expect(api.refresh).toHaveBeenCalledTimes(1);
});
it('falha temporária não autoriza e permite tentar novamente', async () => {
  api.me
    .mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 503 })))
    .mockReturnValue(of(user));
  expect(await firstValueFrom(service().ensureSession())).toBeNull();
  expect(await firstValueFrom(auth.ensureSession())).toEqual(user);
});
it('refresh rejeitado limpa identidade e encaminha ao login', async () => {
  await firstValueFrom(service().login({ email: user.email, password: 'senha' }));
  api.me.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 401 })));
  api.refresh.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 401 })));
  expect(await firstValueFrom(service().ensureSession())).toBeNull();
  expect(router.navigate).toHaveBeenCalledWith(['/login']);
});
it('compartilha refresh concorrente', async () => {
  const pending = new Subject<any>();
  api.refresh.mockReturnValue(pending);
  const a = firstValueFrom(service().refreshToken());
  const b = firstValueFrom(auth.refreshToken());
  expect(api.refresh).toHaveBeenCalledTimes(1);
  pending.next({ detail: 'ok' });
  await Promise.all([a, b]);
});
it('logout limpa signal, chama servidor e encaminha ao login', async () => {
  await firstValueFrom(service().login({ email: user.email, password: 'senha' }));
  auth.logout();
  expect(auth.currentUser()).toBeNull();
  expect(api.logout).toHaveBeenCalledWith();
  expect(router.navigate).toHaveBeenCalledWith(['/login']);
});
it('falha de logout é informada, sem restaurar identidade', async () => {
  api.logout.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 503 })));
  service().logout();
  expect(auth.currentUser()).toBeNull();
  expect(auth.notice()).toContain('confirmar a saída');
});
it('resposta de login anterior ao logout não restaura identidade', async () => {
  const pending = new Subject<any>();
  api.login.mockReturnValue(pending);
  const result = firstValueFrom(service().login({ email: user.email, password: 'senha' }));
  const rejected = expect(result).rejects.toThrow('sessão mudou');
  auth.logout();
  pending.next({ user });
  await rejected;
  expect(auth.currentUser()).toBeNull();
});
it('refresh anterior ao logout é rejeitado', async () => {
  const pending = new Subject<any>();
  api.refresh.mockReturnValue(pending);
  const result = firstValueFrom(service().refreshToken());
  const rejected = expect(result).rejects.toThrow('sessão mudou');
  auth.logout();
  pending.next({ detail: 'ok' });
  await rejected;
  expect(auth.currentUser()).toBeNull();
});
it('login mais recente vence resposta atrasada', async () => {
  const pending = new Subject<any>();
  api.login.mockReturnValueOnce(pending);
  const old = firstValueFrom(service().login({ email: user.email, password: 'senha' }));
  const rejected = expect(old).rejects.toThrow();
  await firstValueFrom(auth.login({ email: user.email, password: 'senha' }));
  pending.next({ user });
  await rejected;
  expect(auth.currentUser()).toEqual(user);
});
it('atualização consulta permissões atuais', async () => {
  await firstValueFrom(service().login({ email: user.email, password: 'senha' }));
  api.me.mockReturnValue(of({ ...user, raiz: false, permissoes: [] }));
  await firstValueFrom(auth.atualizarIdentidade());
  expect(auth.currentUser()?.permissoes).toEqual([]);
});
it('conta ativa sem permissões mantém identidade', async () => {
  api.me.mockReturnValue(of({ ...user, raiz: false, permissoes: [] }));
  expect(await firstValueFrom(service().ensureSession())).toMatchObject({ permissoes: [] });
});
it('rejeita identidade inválida e desativada', async () => {
  api.me.mockReturnValue(of({ ...user, conta_ativa: false }));
  expect(await firstValueFrom(service().ensureSession())).toBeNull();
});
it('aceite LGPD atualiza apenas identidade em memória', async () => {
  await firstValueFrom(service().login({ email: user.email, password: 'senha' }));
  auth.marcarLgpdAceito();
  expect(auth.currentUser()?.precisa_aceitar_lgpd).toBe(false);
});
it('encaminha recuperação e definição de senha sem persistência', async () => {
  await firstValueFrom(service().recuperarSenha(user.email));
  const data = { uid: '1', token: 'ficticio', password: 'senha-ficticia' };
  await firstValueFrom(auth.definirSenha(data));
  expect(api.definePassword).toHaveBeenCalledWith(data);
  expect(storage.length).toBe(0);
});

it('restauração antiga rejeitada não agenda refresh após outro login', async () => {
  const pending = new Subject<any>();
  api.me.mockReturnValue(pending);
  const old = firstValueFrom(service().ensureSession());
  await firstValueFrom(auth.login({ email: user.email, password: 'senha' }));
  pending.error(new HttpErrorResponse({ status: 401 }));
  expect(await old).toBeNull();
  expect(api.refresh).not.toHaveBeenCalled();
  expect(auth.currentUser()).toEqual(user);
});

it('continua em memória com armazenamento indisponível', async () => {
  TestBed.overrideProvider(SESSION_STORAGE, { useValue: null });
  await firstValueFrom(service().login({ email: user.email, password: 'senha' }));
  expect(auth.currentUser()).toEqual(user);
});
it('saída com falha não restaura cookies ainda válidos até nova tentativa', async () => {
  api.logout.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 503 })));
  await firstValueFrom(service().login({ email: user.email, password: 'senha' }));
  auth.logout();
  api.me.mockClear();
  expect(await firstValueFrom(auth.ensureSession())).toBeNull();
  expect(api.me).not.toHaveBeenCalled();
  expect(auth.logoutFalhou()).toBe(true);
  api.logout.mockReturnValue(of({}));
  auth.logout();
  expect(auth.logoutFalhou()).toBe(false);
});

it('aguarda revogação antes de concluir redirecionamento de saída', async () => {
  const pending = new Subject<any>();
  api.logout.mockReturnValue(pending);
  service().logout();
  expect(router.navigate).not.toHaveBeenCalled();
  pending.next({});
  expect(router.navigate).toHaveBeenCalledWith(['/login']);
});

it('oculta esquecer navegador somente após revogação confirmada e reinicia no novo login', async () => {
  api.revogarNavegador = vi.fn(() => throwError(() => new Error('falha')));
  const s = service();
  await expect(firstValueFrom(s.revogarNavegador())).rejects.toThrow('falha');
  expect(s.navegadorEsquecido()).toBe(false);
  api.revogarNavegador.mockReturnValue(of({ detail: 'ok' }));
  await firstValueFrom(s.revogarNavegador());
  expect(s.navegadorEsquecido()).toBe(true);
  await firstValueFrom(s.login({ email: 'pessoa@example.test', password: 'ficticia' }));
  expect(s.navegadorEsquecido()).toBe(false);
});
