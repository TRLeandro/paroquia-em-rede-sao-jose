import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { firstValueFrom, of } from 'rxjs';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AUTH_API, AUTH_MODE } from './auth.api';
import { AuthService, SESSION_STORAGE } from './auth.service';
import { isolatedStorage } from '../../../testing/helpers';
import { usuarios } from './mock-data';
let storage: Storage;
let auth: AuthService;
let router: any;
let api: any;
beforeEach(() => {
  storage = isolatedStorage();
  router = { navigate: vi.fn() };
  api = {
    me: vi.fn(() => of(usuarios[0])),
    logout: () => of({}),
    login: () => of({ user: usuarios[0] }),
  };
  TestBed.configureTestingModule({
    providers: [
      { provide: SESSION_STORAGE, useValue: storage },
      { provide: AUTH_MODE, useValue: 'http' },
      { provide: AUTH_API, useValue: api },
      { provide: Router, useValue: router },
    ],
  });
  auth = TestBed.inject(AuthService);
});
afterEach(() => TestBed.resetTestingModule());
function event(value: string, save = true) {
  if (save) storage.setItem(auth.storageKey, value);
  window.dispatchEvent(new StorageEvent('storage', { key: auth.storageKey, newValue: value }));
}
it('sincroniza logout de outra aba', async () => {
  await firstValueFrom(auth.ensureSession());
  event(JSON.stringify({ tipo: 'logout', evento: 'ficticio' }));
  expect(auth.currentUser()).toBeNull();
  expect(router.navigate).toHaveBeenCalledWith(['/login']);
});
it('evento de login consulta servidor em vez de confiar no evento', () => {
  event(JSON.stringify({ tipo: 'login', evento: 'ficticio', user: { raiz: true } }));
  expect(api.me).toHaveBeenCalled();
  expect(auth.currentUser()).toEqual(usuarios[0]);
});
it('evento atrasado não encerra sessão mais recente', async () => {
  await firstValueFrom(auth.ensureSession());
  storage.setItem(auth.storageKey, 'evento-novo');
  event(JSON.stringify({ tipo: 'logout' }), false);
  expect(auth.currentUser()).not.toBeNull();
});
it('evento malformado não concede acesso', () => {
  event('{');
  expect(auth.currentUser()).toBeNull();
  expect(api.me).not.toHaveBeenCalled();
});
