import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { HttpAuthApi } from './auth.api';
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
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));
it('login usa cookies, sem token no corpo', async () => {
  api.login({ email: 'a@example.test', password: 'ficticia' }).subscribe();
  await tick();
  const r = http.expectOne('/api/auth/login/');
  expect(r.request.withCredentials).toBe(true);
  expect(r.request.headers.has('Authorization')).toBe(false);
  r.flush({ user: {} });
  await tick();
});
it('renovação usa cookie e corpo vazio', async () => {
  api.refresh().subscribe();
  await tick();
  const r = http.expectOne('/api/auth/refresh/');
  expect(r.request.body).toEqual({});
  expect(r.request.withCredentials).toBe(true);
  r.flush({ detail: 'ok' });
  await tick();
});
it('me consulta cookie sem Bearer', async () => {
  api.me().subscribe();
  await tick();
  const r = http.expectOne('/api/auth/me/');
  expect(r.request.withCredentials).toBe(true);
  expect(r.request.headers.has('Authorization')).toBe(false);
  r.flush({});
  await tick();
});
it('logout aguarda login pendente antes de limpar cookies', async () => {
  api.login({ email: 'a@example.test', password: 'ficticia' }).subscribe();
  api.logout().subscribe();
  await tick();
  http.expectNone('/api/auth/logout/');
  http.expectOne('/api/auth/login/').flush({ user: {} });
  await tick();
  const r = http.expectOne('/api/auth/logout/');
  expect(r.request.body).toEqual({});
  r.flush({});
  await tick();
});
it('definir senha não anexa Bearer', () => {
  const body = { uid: '1', token: 'ficticio', password: 'senha' };
  api.definePassword(body).subscribe();
  const r = http.expectOne('/api/auth/definir-senha/');
  expect(r.request.body).toEqual(body);
  expect(r.request.headers.has('Authorization')).toBe(false);
  r.flush({ detail: 'ok' });
});
