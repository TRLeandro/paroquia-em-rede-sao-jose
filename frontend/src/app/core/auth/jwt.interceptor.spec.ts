import { TestBed } from '@angular/core/testing';
import {
  HttpClient,
  HttpErrorResponse,
  provideHttpClient,
  withInterceptors,
} from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { of, Subject, throwError } from 'rxjs';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { jwtInterceptor, isApiUrl } from './jwt.interceptor';
import { AuthService } from './auth.service';
import { CsrfService } from './csrf.service';
let http: HttpTestingController;
let client: HttpClient;
let auth: any;
let csrf: any;
beforeEach(() => {
  auth = { sessionVersion: 0, refreshToken: vi.fn(() => of('')), logout: vi.fn() };
  csrf = { token: vi.fn(() => of('csrf-ficticio')) };
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(withInterceptors([jwtInterceptor])),
      provideHttpClientTesting(),
      { provide: AuthService, useValue: auth },
      { provide: CsrfService, useValue: csrf },
    ],
  });
  http = TestBed.inject(HttpTestingController);
  client = TestBed.inject(HttpClient);
});
afterEach(() => {
  http.verify();
  TestBed.resetTestingModule();
});
it('restringe origem e caminho da API', () => {
  expect(isApiUrl('/api/membros/')).toBe(true);
  expect(isApiUrl('https://invasor.example/api/')).toBe(false);
  expect(isApiUrl('/api-falsa/')).toBe(false);
});
it('envia cookies à API sem Bearer', () => {
  client.get('/api/membros/').subscribe();
  const r = http.expectOne('/api/membros/');
  expect(r.request.withCredentials).toBe(true);
  expect(r.request.headers.has('Authorization')).toBe(false);
  r.flush([]);
});
it('não envia credenciais a terceiros', () => {
  client.post('https://invasor.example/api/', {}).subscribe();
  const r = http.expectOne('https://invasor.example/api/');
  expect(r.request.withCredentials).toBe(false);
  expect(r.request.headers.has('X-CSRFToken')).toBe(false);
  r.flush({});
});
it('não acrescenta cookies nem CSRF a links públicos', () => {
  client.post('/api/publico/lgpd/ficticio/', {}).subscribe();
  const r = http.expectOne('/api/publico/lgpd/ficticio/');
  expect(r.request.credentials).toBe('omit');
  expect(r.request.withCredentials).toBe(false);
  expect(csrf.token).not.toHaveBeenCalled();
  r.flush({});
});
it('envia CSRF nas mutações incluindo login', () => {
  client.post('/api/auth/login/', { email: 'ficticio' }).subscribe();
  const r = http.expectOne('/api/auth/login/');
  expect(r.request.headers.get('X-CSRFToken')).toBe('csrf-ficticio');
  r.flush({});
});
it('renova em 401 e repete preservando corpo e parâmetros', () => {
  client.post('/api/membros/?p=1', { nome: 'Fictício' }).subscribe();
  http.expectOne('/api/membros/?p=1').flush({}, { status: 401, statusText: 'Unauthorized' });
  const r = http.expectOne('/api/membros/?p=1');
  expect(r.request.body).toEqual({ nome: 'Fictício' });
  expect(r.request.headers.get('X-CSRFToken')).toBe('csrf-ficticio');
  r.flush({});
  expect(auth.refreshToken).toHaveBeenCalledTimes(1);
});
it('segundo 401 encerra sessão sem loop', () => {
  client.get('/api/membros/').subscribe({ error: () => {} });
  http.expectOne('/api/membros/').flush({}, { status: 401, statusText: 'Unauthorized' });
  http.expectOne('/api/membros/').flush({}, { status: 401, statusText: 'Unauthorized' });
  expect(auth.logout).toHaveBeenCalledTimes(1);
});
it('não trata 403 de permissão como expiração', () => {
  client.get('/api/membros/').subscribe({ error: () => {} });
  http.expectOne('/api/membros/').flush({}, { status: 403, statusText: 'Forbidden' });
  expect(auth.refreshToken).not.toHaveBeenCalled();
});
it('401 antigo não afeta novo login', () => {
  client.get('/api/membros/').subscribe({ error: () => {} });
  auth.sessionVersion++;
  http.expectOne('/api/membros/').flush({}, { status: 401, statusText: 'Unauthorized' });
  expect(auth.logout).not.toHaveBeenCalled();
  expect(auth.refreshToken).not.toHaveBeenCalled();
});
it('falha de refresh propaga sem repetir a operação', () => {
  auth.refreshToken.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 401 })));
  client.get('/api/membros/').subscribe({ error: () => {} });
  http.expectOne('/api/membros/').flush({}, { status: 401, statusText: 'Unauthorized' });
  http.expectNone('/api/membros/');
});

it('401 atrasado usa cookie já renovado sem outro refresh', () => {
  auth.credentialVersion = 0;
  client.get('/api/membros/').subscribe();
  const first = http.expectOne('/api/membros/');
  auth.credentialVersion = 1;
  first.flush({}, { status: 401, statusText: 'Unauthorized' });
  http.expectOne('/api/membros/').flush([]);
  expect(auth.refreshToken).not.toHaveBeenCalled();
});
