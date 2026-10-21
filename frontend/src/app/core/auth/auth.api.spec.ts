import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { AUTH_API, BYPASS_AUTH, HttpAuthApi } from './auth.api';
let http: HttpTestingController;
let api: HttpAuthApi;
beforeEach(() => {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  http = TestBed.inject(HttpTestingController);
  api = TestBed.inject(HttpAuthApi);
});
afterEach(() => {
  http.verify();
  TestBed.resetTestingModule();
});
it('usa HTTP por padrão e preserva contratos sem fallback', () => {
  expect(TestBed.inject(AUTH_API)).toBe(api);
  api.login({ email: 'a@b.org', password: 'senha' }).subscribe();
  const login = http.expectOne('/api/auth/login/');
  expect(login.request.method).toBe('POST');
  expect(login.request.body).toEqual({ email: 'a@b.org', password: 'senha' });
  login.flush({});
  api.refresh('refresh').subscribe();
  const refresh = http.expectOne('/api/auth/refresh/');
  expect(refresh.request.body).toEqual({ refresh: 'refresh' });
  refresh.flush({ access: 'novo' });
  api.recover('a@b.org').subscribe();
  const recover = http.expectOne('/api/auth/recuperar-senha/');
  expect(recover.request.body).toEqual({ email: 'a@b.org' });
  recover.flush({ detail: 'ok' });
  api.me('access').subscribe();
  const me = http.expectOne('/api/auth/me/');
  expect(me.request.method).toBe('GET');
  expect(me.request.headers.get('Authorization')).toBe('Bearer access');
  me.flush({});
  const definition = { uid: 'MQ', token: 'token-do-link', password: 'Nova-Senha-Forte' };
  api.definePassword(definition).subscribe();
  const define = http.expectOne('/api/auth/definir-senha/');
  expect(define.request.method).toBe('POST');
  expect(define.request.body).toEqual(definition);
  expect(define.request.context.get(BYPASS_AUTH)).toBe(true);
  expect(define.request.headers.has('Authorization')).toBe(false);
  define.flush({ detail: 'Senha definida com sucesso.' });
});
it('propaga falha da API sem simular sucesso', () => {
  let failed = false;
  api.login({ email: '', password: '' }).subscribe({ error: () => (failed = true) });
  http
    .expectOne('/api/auth/login/')
    .flush({ detail: 'indisponível' }, { status: 503, statusText: 'Unavailable' });
  expect(failed).toBe(true);
});
