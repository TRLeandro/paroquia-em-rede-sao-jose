import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AUTH_API, AUTH_MODE, AuthApi } from './auth.api';
import { AuthService, SESSION_STORAGE } from './auth.service';
import { MockAuthApi } from './mock-auth.api';
import { AuthResponse, AuthUser } from './auth.models';
import { token, usuarios, SENHA } from './mock-data';
import { controlClock, deferred, isolatedStorage } from '../../../testing/helpers';
const user: AuthUser = structuredClone(usuarios[0]);
const response = (): AuthResponse => ({
  user,
  access: token(),
  refresh: token(Date.now() / 1000 + 86400, 1, 'refresh'),
});
let storage: Storage;
let api: AuthApi;
let router: { navigate: ReturnType<typeof vi.fn> };
function setup(mode = 'mock') {
  TestBed.configureTestingModule({
    providers: [
      { provide: AUTH_MODE, useValue: mode },
      { provide: SESSION_STORAGE, useValue: storage },
      { provide: AUTH_API, useValue: api },
      { provide: Router, useValue: router },
    ],
  });
  return TestBed.inject(AuthService);
}
beforeEach(() => {
  controlClock();
  storage = isolatedStorage();
  router = { navigate: vi.fn().mockResolvedValue(true) };
  api = {
    login: vi.fn(() => of(response())),
    refresh: vi.fn(() => of({ access: token() })),
    me: vi.fn(() => of(user)),
    recover: vi.fn(() => of({ detail: 'Instruções enviadas por e-mail se cadastrado.' })),
    definePassword: vi.fn(() => of({ detail: 'Senha definida com sucesso.' })),

    loginCodigo: vi.fn(),
    reenviarCodigo: vi.fn(),
    logout: vi.fn(() => of({})),
  };
});
afterEach(() => {
  TestBed.resetTestingModule();
  vi.useRealTimers();
  vi.restoreAllMocks();
});
describe('AuthService', () => {
  it.each(['PAROCO', 'ADMINISTRADOR', 'COORDENADOR'] as const)(
    'autentica %s e emite usuário sem persistir senha',
    async (perfil) => {
      const nextUser = structuredClone(
        usuarios[perfil === 'ADMINISTRADOR' ? 1 : perfil === 'COORDENADOR' ? 2 : 0],
      );
      vi.mocked(api.login).mockReturnValue(of({ ...response(), user: nextUser }));
      const auth = setup();
      const received = vi.fn();
      auth.currentUser$.subscribe(received);
      await firstValueFrom(auth.login({ email: user.email, password: SENHA }));
      expect(received).toHaveBeenLastCalledWith(nextUser);
      expect(auth.currentUser()).toEqual(nextUser);
      expect(storage.getItem(auth.storageKey)).not.toContain(SENHA);
    },
  );
  it.each([401, 0])('propaga erro de login %s sem sessão', async (status) => {
    vi.mocked(api.login).mockReturnValue(throwError(() => new HttpErrorResponse({ status })));
    const auth = setup();
    await expect(firstValueFrom(auth.login({ email: '', password: '' }))).rejects.toBeDefined();
    expect(auth.currentUser()).toBeNull();
    expect(storage.length).toBe(0);
  });
  it('restaura pelo servidor antes de autorizar', async () => {
    storage.setItem('paroquia.auth.v1.mock', JSON.stringify(response()));
    const auth = setup();
    expect(auth.currentUser()).toBeNull();
    await firstValueFrom(auth.ensureSession());
    expect(auth.currentUser()).toEqual(user);
    expect(api.me).toHaveBeenCalledWith(response().access);
  });
  it.each([
    '{',
    '{}',
    JSON.stringify({ ...response(), user: { ...user, conta_ativa: 'INVALIDO' } }),
  ])('descarta armazenamento inválido: %s', async (value) => {
    storage.setItem('paroquia.auth.v1.mock', value);
    const auth = setup();
    expect(await firstValueFrom(auth.ensureSession())).toBeNull();
    expect(storage.length).toBe(0);
  });
  it('não reaproveita sessão mock no modo HTTP', async () => {
    storage.setItem('paroquia.auth.v1.mock', JSON.stringify(response()));
    const auth = setup('http');
    expect(await firstValueFrom(auth.ensureSession())).toBeNull();
    expect(api.me).not.toHaveBeenCalled();
  });
  it('funciona em memória quando armazenamento falha', async () => {
    storage = {
      getItem() {
        throw Error();
      },
      setItem() {
        throw Error();
      },
      removeItem() {
        throw Error();
      },
    } as unknown as Storage;
    const auth = setup();
    await firstValueFrom(auth.login({ email: '', password: '' }));
    expect(auth.currentUser()).toEqual(user);
    auth.logout();
    expect(auth.currentUser()).toBeNull();
  });
  it('renova access expirado e atualiza o perfil', async () => {
    storage.setItem(
      'paroquia.auth.v1.mock',
      JSON.stringify({ ...response(), access: token(Date.now() / 1000 - 1) }),
    );
    const changed = { ...user, permissoes: [] };
    vi.mocked(api.me).mockReturnValue(of(changed));
    const auth = setup();
    expect(await firstValueFrom(auth.ensureSession())).toEqual(changed);
    expect(api.refresh).toHaveBeenCalledOnce();
  });
  it('encerra sessão com refresh rejeitado', async () => {
    storage.setItem(
      'paroquia.auth.v1.mock',
      JSON.stringify({ ...response(), access: token(Date.now() / 1000 - 1) }),
    );
    vi.mocked(api.refresh).mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 401 })),
    );
    const auth = setup();
    expect(await firstValueFrom(auth.ensureSession())).toBeNull();
    expect(storage.length).toBe(0);
  });
  it('não autoriza na falha temporária, permitindo tentar novamente', async () => {
    storage.setItem('paroquia.auth.v1.mock', JSON.stringify(response()));
    vi.mocked(api.me).mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 0 })));
    const auth = setup();
    expect(await firstValueFrom(auth.ensureSession())).toBeNull();
    expect(storage.length).toBe(1);
    expect(await firstValueFrom(auth.ensureSession())).toEqual(user);
  });
  it('rejeita conta desativada na restauração', async () => {
    storage.setItem('paroquia.auth.v1.mock', JSON.stringify(response()));
    vi.mocked(api.me).mockReturnValue(of({ ...user, conta_ativa: false }));
    const auth = setup();
    expect(await firstValueFrom(auth.ensureSession())).toBeNull();
    expect(auth.currentUser()).toBeNull();
  });
  it('logout preserva preferências e remove apenas sessão', async () => {
    const auth = setup();
    storage.setItem('paroquia_sidebar_collapsed', 'true');
    await firstValueFrom(auth.login({ email: '', password: '' }));
    auth.logout();
    expect(storage.getItem(auth.storageKey)).toBeNull();
    expect(storage.getItem('paroquia_sidebar_collapsed')).toBe('true');
    expect(auth.currentUser()).toBeNull();
    expect(router.navigate).toHaveBeenCalledWith(['/login']);
  });
  it('sincroniza logout de outra aba', async () => {
    const auth = setup();
    await firstValueFrom(auth.login({ email: '', password: '' }));
    storage.removeItem(auth.storageKey);
    window.dispatchEvent(new StorageEvent('storage', { key: auth.storageKey, newValue: null }));
    expect(auth.currentUser()).toBeNull();
  });
  it('logout durante refresh impede restauração tardia', async () => {
    const auth = setup();
    await firstValueFrom(auth.login({ email: '', password: '' }));
    const pending = deferred<{ access: string }>();
    vi.mocked(api.refresh).mockReturnValue(pending);
    const result = firstValueFrom(auth.refreshToken());
    auth.logout();
    pending.next({ access: token() });
    await expect(result).rejects.toThrow('A sessão mudou');
    expect(auth.currentUser()).toBeNull();
    expect(storage.length).toBe(0);
  });
  it('login mais recente vence resposta atrasada do anterior', async () => {
    const auth = setup();
    const pending = deferred<AuthResponse>();
    vi.mocked(api.login).mockReturnValueOnce(pending);
    const stale = firstValueFrom(auth.login({ email: '', password: '' }));
    await firstValueFrom(auth.login({ email: '', password: '' }));
    pending.next({ ...response(), user: { ...user, nome_completo: 'Antigo' } });
    await expect(stale).rejects.toThrow();
    expect(auth.currentUser()?.nome_completo).toBe(user.nome_completo);
  });
  it('recuperação usa adaptador e propaga erro', async () => {
    const auth = setup();
    expect((await firstValueFrom(auth.recuperarSenha(user.email))).detail).toContain(
      'se cadastrado',
    );
    vi.mocked(api.recover).mockReturnValue(throwError(() => Error('offline')));
    await expect(firstValueFrom(auth.recuperarSenha(''))).rejects.toThrow('offline');
  });
  it('envia a nova senha ao adaptador sem persistir senha ou token do link', async () => {
    const auth = setup();
    const definition = { uid: 'MQ', token: 'token-do-link', password: 'Nova-Senha-Forte' };
    await firstValueFrom(auth.definirSenha(definition));
    expect(api.definePassword).toHaveBeenCalledWith(definition);
    expect(storage.length).toBe(0);
  });
});
describe('MockAuthApi', () => {
  it('valida credenciais e restringe membro', async () => {
    const mock = new MockAuthApi();
    for (const email of ['padre@paroquia.org', 'admin@paroquia.org', 'coord@paroquia.org'])
      expect((await firstValueFrom(mock.login({ email, password: SENHA }))).user.email).toBe(email);
    for (const email of ['maria@paroquia.org', 'ausente@paroquia.org'])
      await expect(firstValueFrom(mock.login({ email, password: SENHA }))).rejects.toBeDefined();
    await expect(
      firstValueFrom(mock.login({ email: user.email, password: 'errada' })),
    ).rejects.toBeDefined();
  });
  it('refresh expira, atualiza usuário e recuperação não revela conta', async () => {
    const mock = new MockAuthApi();
    const data = await firstValueFrom(mock.login({ email: user.email, password: SENHA }));
    expect((await firstValueFrom(mock.refresh(data.refresh))).access).toBeTruthy();
    await expect(
      firstValueFrom(mock.refresh(token(Date.now() / 1000 - 1, 1, 'refresh'))),
    ).rejects.toBeDefined();
    expect(await firstValueFrom(mock.recover(user.email))).toEqual(
      await firstValueFrom(mock.recover('desconhecido')),
    );
    mock.pessoas[0].usuario = null;
    await expect(firstValueFrom(mock.me(data.access))).rejects.toBeDefined();
  });
});
it('persiste somente tokens e usuário mínimo mesmo com campos extras na resposta', async () => {
  vi.mocked(api.login).mockReturnValue(
    of({
      ...response(),
      user: { ...user, telefone: 'privado', password: 'não salvar' } as AuthUser,
    }),
  );
  const auth = setup();
  await firstValueFrom(auth.login({ email: user.email, password: SENHA }));
  const stored = JSON.parse(storage.getItem(auth.storageKey)!);
  expect(Object.keys(stored).sort()).toEqual(['access', 'refresh', 'user']);
  expect(Object.keys(stored.user).sort()).toEqual([
    'conta_ativa',
    'email',
    'id',
    'nome_completo',
    'permissoes',
    'raiz',
  ]);
});

it('restaura e renova os acessos atuais sem reaproveitar concessões retiradas', async () => {
  const auth = setup('http');
  await firstValueFrom(auth.login({ email: user.email, password: SENHA }));
  const semAcesso = { ...user, raiz: false, permissoes: [] };
  vi.mocked(api.me).mockReturnValue(of(semAcesso));
  await firstValueFrom(auth.atualizarIdentidade());
  expect(auth.currentUser()?.permissoes).toEqual([]);
  await firstValueFrom(auth.refreshToken());
  expect(auth.currentUser()?.permissoes).toEqual([]);
});
it('aceita conta ativa sem permissões, preservando identidade sem conceder acesso', async () => {
  const auth = setup();
  vi.mocked(api.login).mockReturnValue(
    of({ ...response(), user: { ...user, raiz: false, permissoes: [] } }),
  );
  await firstValueFrom(auth.login({ email: user.email, password: SENHA }));
  expect(auth.currentUser()?.id).toBe(user.id);
  expect(auth.currentUser()?.permissoes).toEqual([]);
});
it('nega identidade antiga sem campos de autorização novos', async () => {
  const auth = setup();
  vi.mocked(api.login).mockReturnValue(
    of({
      ...response(),
      user: {
        id: 1,
        email: user.email,
        nome_completo: 'Teste',
        perfis: ['PAROCO'],
      } as unknown as AuthUser,
    }),
  );
  await expect(
    firstValueFrom(auth.login({ email: user.email, password: SENHA })),
  ).rejects.toBeDefined();
});
