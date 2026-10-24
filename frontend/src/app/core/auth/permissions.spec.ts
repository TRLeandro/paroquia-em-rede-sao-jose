import { TestBed } from '@angular/core/testing';
import { Component } from '@angular/core';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { authGuard, guestGuard, roleGuard } from './auth.guards';
import { ROUTE_ROLES, canAccessRoute, safeReturnUrl } from './permissions';
import { AuthService } from './auth.service';
import { authStub } from '../../../testing/auth-stub';
import { AuthUser } from './auth.models';
@Component({ template: '<h1>Página de teste</h1>' })
class Page {}
let stub: ReturnType<typeof authStub>;
beforeEach(() => {
  stub = authStub();
  TestBed.configureTestingModule({
    providers: [
      { provide: AuthService, useValue: stub },
      provideRouter([
        { path: 'login', component: Page },
        { path: 'recuperar-senha', component: Page, canActivate: [guestGuard] },
        ...Object.entries(ROUTE_ROLES).map(([path, roles]) => ({
          path: path.slice(1),
          component: Page,
          canActivate: [authGuard, roleGuard],
          data: { roles },
        })),
      ]),
    ],
  });
});
afterEach(() => TestBed.resetTestingModule());
it.each(['PAROCO', 'ADMINISTRADOR', 'COORDENADOR', 'SEM_PERFIL', null] as const)(
  'aplica matriz completa ao perfil %s',
  async (perfil) => {
    stub.currentUser.set(
      perfil ? { ...stub.currentUser()!, perfis: perfil === 'SEM_PERFIL' ? [] : [perfil] } : null,
    );
    const harness = await RouterTestingHarness.create();
    const router = TestBed.inject(Router);
    for (const path of Object.keys(ROUTE_ROLES)) {
      await harness.navigateByUrl(path);
      const expected =
        !perfil || perfil === 'SEM_PERFIL'
          ? '/login'
          : canAccessRoute(path, stub.currentUser())
            ? path
            : '/dashboard';
      expect(router.url.split('?')[0]).toBe(expected);
    }
  },
);
it.each([
  'https://evil.org',
  '//evil.org',
  '/\\evil.org',
  '/%5cevil.org',
  '/inexistente',
  '/perfis',
  '/login',
  '/%ZZ',
])('rejeita retorno externo/inválido/não autorizado %s', (value) => {
  expect(safeReturnUrl(value, { ...stub.currentUser()!, perfis: ['COORDENADOR'] })).toBe(
    '/dashboard',
  );
});
it('preserva destino e parâmetros autorizados', () => {
  expect(safeReturnUrl('/membros?page=2', stub.currentUser())).toBe('/membros?page=2');
});
it('revoga acesso após remoção de todos os perfis', async () => {
  const harness = await RouterTestingHarness.create('/membros');
  stub.currentUser.update((user) => ({ ...user!, perfis: [] }));
  await harness.navigateByUrl('/escalas');
  expect(TestBed.inject(Router).url).toContain('/login?returnUrl=');
});

it('Admin acessa homologação e gestão de perfis', async () => {
  stub.currentUser.update((user) => ({ ...user!, perfis: ['ADMINISTRADOR'] }));
  const harness = await RouterTestingHarness.create('/perfis');
  expect(TestBed.inject(Router).url).toBe('/perfis');
  await harness.navigateByUrl('/homologacao');
  expect(TestBed.inject(Router).url).toBe('/homologacao');
});
it('Pároco acessa perfis mesmo quando não é o primeiro perfil', async () => {
  stub.currentUser.update((user) => ({ ...user!, perfis: ['COORDENADOR', 'PAROCO'] }));
  await RouterTestingHarness.create('/perfis');
  expect(TestBed.inject(Router).url).toBe('/perfis');
});

it('visitante abre telas públicas; usuário logado vai para o painel', async () => {
  const harness = await RouterTestingHarness.create();
  const router = TestBed.inject(Router);
  await harness.navigateByUrl('/recuperar-senha');
  expect(router.url).toBe('/dashboard');
  stub.currentUser.set(null);
  await harness.navigateByUrl('/recuperar-senha');
  expect(router.url).toBe('/recuperar-senha');
});

it('retoma cadastro/edição depois do login somente com perfil permitido', () => {
  const coord: AuthUser = { ...stub.currentUser()!, perfis: ['COORDENADOR'] };
  const padre: AuthUser = { ...coord, perfis: ['PAROCO'] };
  const admin: AuthUser = { ...coord, perfis: ['PAROCO', 'ADMINISTRADOR'] };
  for (const url of ['/membros/novo', '/membros/123/editar?origem=lista']) {
    expect(safeReturnUrl(url, coord)).toBe(url);
    expect(safeReturnUrl(url, admin)).toBe(url);
    expect(safeReturnUrl(url, padre)).toBe('/dashboard');
  }
  expect(safeReturnUrl('/membros/0/editar', coord)).toBe('/dashboard');
});
