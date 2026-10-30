import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { firstValueFrom, of } from 'rxjs';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AUTH_API, AUTH_MODE } from './auth.api';
import { AuthService, SESSION_STORAGE } from './auth.service';
import { isolatedStorage } from '../../../testing/helpers';
import { token, usuarios } from './mock-data';

// O navegador enfileira eventos de storage apenas para as outras abas.
let activeTab: string;
let storage: Storage;
let queue: { target: string; event: StorageEvent }[];
let listeners: Map<string, EventListener>;

function tab(name: string) {
  activeTab = name;
  return TestBed.runInInjectionContext(() => new AuthService());
}
function flushEvents() {
  while (queue.length) {
    const item = queue.shift()!;
    activeTab = item.target;
    listeners.get(item.target)!(item.event);
  }
}
async function login(name: string, auth: AuthService) {
  activeTab = name;
  await firstValueFrom(auth.login({ email: usuarios[0].email, password: 'senha' }));
}

beforeEach(() => {
  activeTab = 'a';
  queue = [];
  listeners = new Map();
  const data = isolatedStorage();
  const notify = (key: string | null, oldValue: string | null, newValue: string | null) => {
    if (key !== null && oldValue === newValue) return;
    for (const target of listeners.keys()) {
      if (target !== activeTab)
        queue.push({ target, event: new StorageEvent('storage', { key, oldValue, newValue }) });
    }
  };
  storage = {
    ...data,
    getItem: (key) => data.getItem(key),
    setItem: (key, value) => {
      const old = data.getItem(key);
      data.setItem(key, value);
      notify(key, old, value);
    },
    removeItem: (key) => {
      const old = data.getItem(key);
      data.removeItem(key);
      notify(key, old, null);
    },
    clear: () => {
      data.clear();
      notify(null, null, null);
    },
  };
  vi.spyOn(window, 'addEventListener').mockImplementation(((
    type: string,
    listener: EventListener,
  ) => {
    if (type === 'storage') listeners.set(activeTab, listener);
  }) as typeof window.addEventListener);
  TestBed.configureTestingModule({
    providers: [
      { provide: SESSION_STORAGE, useValue: storage },
      { provide: AUTH_MODE, useValue: 'mock' },
      { provide: Router, useValue: { navigate: vi.fn().mockResolvedValue(true) } },
      {
        provide: AUTH_API,
        useValue: {
          login: () =>
            of({ user: usuarios[0], access: token(), refresh: token(Date.now() / 1000 + 86400) }),
          me: () => of(usuarios[0]),
          logout: () => of(null),
        },
      },
    ],
  });
});
afterEach(() => {
  TestBed.resetTestingModule();
  vi.restoreAllMocks();
});

it.each(['remove', 'clear'])(
  'preserva novo login após evento atrasado de %s',
  async (operation) => {
    const a = tab('a');
    await login('a', a);
    const b = tab('b');
    await firstValueFrom(b.ensureSession());
    flushEvents();
    activeTab = 'b';
    if (operation === 'clear') storage.clear();
    await login('b', b);
    flushEvents();
    expect(b.currentUser()).toEqual(usuarios[0]);
    expect(storage.getItem(b.storageKey)).not.toBeNull();
  },
);

it('logout remoto invalida a memória sem remover a chave novamente', async () => {
  const a = tab('a');
  await login('a', a);
  const b = tab('b');
  await firstValueFrom(b.ensureSession());
  flushEvents();
  const remove = vi.spyOn(storage, 'removeItem');
  activeTab = 'a';
  a.logout();
  flushEvents();
  expect(b.currentUser()).toBeNull();
  expect(remove).toHaveBeenCalledOnce();
  expect(TestBed.inject(Router).navigate).toHaveBeenCalledWith(['/login']);
});

it('remoção de preferências não encerra a sessão', async () => {
  const a = tab('a');
  await login('a', a);
  const b = tab('b');
  await firstValueFrom(b.ensureSession());
  activeTab = 'a';
  storage.setItem('layout', 'collapsed');
  storage.removeItem('layout');
  flushEvents();
  expect(b.currentUser()).toEqual(usuarios[0]);
});
