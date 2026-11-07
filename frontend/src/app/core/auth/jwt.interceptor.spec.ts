import { TestBed } from '@angular/core/testing';
import {
  HttpClient,
  HttpErrorResponse,
  provideHttpClient,
  withInterceptors,
} from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router } from '@angular/router';
import { firstValueFrom, of, throwError } from 'rxjs';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AUTH_API, AUTH_MODE, AuthApi } from './auth.api';
import { AuthService, SESSION_STORAGE } from './auth.service';
import { jwtInterceptor } from './jwt.interceptor';
import { AuthUser } from './auth.models';
import { token, usuarios } from './mock-data';
import { deferred, isolatedStorage } from '../../../testing/helpers';
let http: HttpTestingController;
let client: HttpClient;
let auth: AuthService;
let api: AuthApi;
const user: AuthUser = structuredClone(usuarios[0]);
beforeEach(async () => {
  api = {
    login: vi.fn(() => of({ user, access: token(), refresh: token(Date.now() / 1000 + 86400) })),
    me: vi.fn(() => of(user)),
    refresh: vi.fn(() => of({ access: token(Date.now() / 1000 + 1800) })),
    recover: vi.fn(),
    definePassword: vi.fn(),

    loginCodigo: vi.fn(),
    reenviarCodigo: vi.fn(),
    logout: vi.fn(() => of({})),
  };
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(withInterceptors([jwtInterceptor])),
      provideHttpClientTesting(),
      { provide: AUTH_API, useValue: api },
      { provide: AUTH_MODE, useValue: 'mock' },
      { provide: SESSION_STORAGE, useValue: isolatedStorage() },
      { provide: Router, useValue: { navigate: vi.fn().mockResolvedValue(true) } },
    ],
  });
  http = TestBed.inject(HttpTestingController);
  client = TestBed.inject(HttpClient);
  auth = TestBed.inject(AuthService);
  await firstValueFrom(auth.login({ email: '', password: '' }));
});
afterEach(() => {
  http.verify();
  TestBed.resetTestingModule();
  vi.restoreAllMocks();
});
it.each(['/api/membros/', '/api?x=1'])('adiciona Bearer na API %s', (url) => {
  client.get(url).subscribe();
  const req = http.expectOne(url);
  expect(req.request.headers.get('Authorization')).toBe(`Bearer ${auth.accessToken}`);
  req.flush([]);
});
it.each([
  'https://example.org/api/membros/',
  'https://example.org/api.evil',
  '/api-falsa/membros/',
  '/api/auth/login/',
  '/api/auth/refresh/',
  '/api/auth/recuperar-senha/',
  '/api/auth/definir-senha/',
])('não vaza Bearer em %s', (url) => {
  client.get(url).subscribe();
  const req = http.expectOne(url);
  expect(req.request.headers.has('Authorization')).toBe(false);
  req.flush({});
});
it('não renova sem sessão', () => {
  auth.logout();
  client.get('/api/membros/').subscribe({ error: () => {} });
  const req = http.expectOne('/api/membros/');
  expect(req.request.headers.has('Authorization')).toBe(false);
  req.flush({}, { status: 401, statusText: 'Unauthorized' });
  expect(api.refresh).not.toHaveBeenCalled();
});
it('repete uma vez preservando corpo e parâmetros', async () => {
  const result = firstValueFrom(
    client.post('/api/membros/', { nome: 'Maria' }, { params: { page: '2' } }),
  );
  http.expectOne('/api/membros/?page=2').flush({}, { status: 401, statusText: 'Unauthorized' });
  const retry = http.expectOne('/api/membros/?page=2');
  expect(retry.request.body).toEqual({ nome: 'Maria' });
  expect(retry.request.headers.get('Authorization')).toBe(`Bearer ${auth.accessToken}`);
  retry.flush({ ok: true });
  expect(await result).toEqual({ ok: true });
  expect(api.refresh).toHaveBeenCalledOnce();
});
it('compartilha refresh entre 401 concorrentes e reaproveita token em 401 atrasado', () => {
  const pending = deferred<{ access: string }>();
  vi.mocked(api.refresh).mockReturnValue(pending);
  for (const suffix of ['a', 'b', 'c']) client.get(`/api/${suffix}`).subscribe();
  const a = http.expectOne('/api/a');
  const b = http.expectOne('/api/b');
  const c = http.expectOne('/api/c');
  a.flush({}, { status: 401, statusText: 'Unauthorized' });
  b.flush({}, { status: 401, statusText: 'Unauthorized' });
  expect(api.refresh).toHaveBeenCalledOnce();
  pending.next({ access: token(Date.now() / 1000 + 1800) });
  pending.complete();
  http.expectOne('/api/a').flush({});
  http.expectOne('/api/b').flush({});
  c.flush({}, { status: 401, statusText: 'Unauthorized' });
  http.expectOne('/api/c').flush({});
  expect(api.refresh).toHaveBeenCalledOnce();
});
it('segundo 401 encerra sessão sem loop', () => {
  client.get('/api/membros/').subscribe({ error: () => {} });
  http.expectOne('/api/membros/').flush({}, { status: 401, statusText: 'Unauthorized' });
  http.expectOne('/api/membros/').flush({}, { status: 401, statusText: 'Unauthorized' });
  expect(auth.currentUser()).toBeNull();
  expect(api.refresh).toHaveBeenCalledOnce();
});
it.each([401, 503, 0])('trata falha de refresh %s sem simular sucesso', (status) => {
  vi.mocked(api.refresh).mockReturnValue(throwError(() => new HttpErrorResponse({ status })));
  client.get('/api/membros/').subscribe({ error: () => {} });
  http.expectOne('/api/membros/').flush({}, { status: 401, statusText: 'Unauthorized' });
  expect(auth.currentUser() === null).toBe(status === 401);
});
it.each([403, 500, 0])('não renova em erro %s', (status) => {
  client.get('/api/membros/').subscribe({ error: () => {} });
  const req = http.expectOne('/api/membros/');
  if (status) req.flush({}, { status, statusText: 'Error' });
  else req.error(new ProgressEvent('error'));
  expect(api.refresh).not.toHaveBeenCalled();
  expect(auth.currentUser()).toEqual(user);
});
it('logout durante refresh não restaura sessão nem repete requisição', () => {
  const pending = deferred<{ access: string }>();
  vi.mocked(api.refresh).mockReturnValue(pending);
  client.get('/api/membros/').subscribe({ error: () => {} });
  http.expectOne('/api/membros/').flush({}, { status: 401, statusText: 'Unauthorized' });
  auth.logout();
  pending.next({ access: token() });
  expect(auth.currentUser()).toBeNull();
});
it('401 de sessão anterior não encerra novo login', async () => {
  client.get('/api/membros/').subscribe({ error: () => {} });
  const req = http.expectOne('/api/membros/');
  await firstValueFrom(auth.login({ email: '', password: '' }));
  req.flush({}, { status: 401, statusText: 'Unauthorized' });
  expect(auth.currentUser()).toEqual(user);
  expect(api.refresh).not.toHaveBeenCalled();
});

it.each(['/api/publico/disponibilidade/token/', '/api/publico/ciencia/token/'])(
  'não envia JWT nem renova sessão no link público %s',
  (path) => {
    client.get(path).subscribe({ error: () => {} });
    const request = http.expectOne(path);
    expect(request.request.headers.has('Authorization')).toBe(false);
    request.flush({ detail: 'Link inválido' }, { status: 404, statusText: 'Not Found' });
    expect(api.refresh).not.toHaveBeenCalled();
    expect(auth.currentUser()).toBeTruthy();
  },
);
