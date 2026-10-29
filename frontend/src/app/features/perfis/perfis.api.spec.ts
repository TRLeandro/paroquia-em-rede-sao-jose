import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { AuthService } from '../../core/auth/auth.service';
import { MockAuthApi } from '../../core/auth/mock-auth.api';
import { authStub } from '../../../testing/auth-stub';
import { pastorais, pessoas, usuarios, SENHA } from '../../core/auth/mock-data';
import { HttpPerfisApi } from './perfis.api';
import { MockPerfisApi } from './mock-perfis.api';
import { isEligible, isLastCoordinator } from './perfis.models';
let stub: ReturnType<typeof authStub>;
beforeEach(() => {
  stub = authStub();
  TestBed.configureTestingModule({
    providers: [
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: AuthService, useValue: stub },
    ],
  });
});
afterEach(() => {
  TestBed.inject(HttpTestingController).verify();
  TestBed.resetTestingModule();
});
it('promove pessoas ativas sem exigir idade ou conta prévia', () => {
  expect(isEligible(pessoas[3])).toBe(true);
  expect(isEligible(pessoas[4])).toBe(true);
  expect(isEligible(pessoas[5])).toBe(false);
  expect(isEligible(pessoas[2])).toBe(false);
  // Pároco não pode ser promovido; Admin não participa das pastorais.
  expect(isEligible(pessoas[0])).toBe(false);
  expect(isEligible(pessoas[1])).toBe(false);
});
it('permite vários coordenadores na mesma pastoral e cria conta com id independente', async () => {
  const api = TestBed.inject(MockPerfisApi);
  const changed = await firstValueFrom(
    api.change(104, { acao: 'PROMOVER', pastoral_id: 1, email: 'maria@paroquia.org' }),
  );
  const list = await firstValueFrom(api.pessoas());
  expect(changed.id).toBe(104);
  expect(list.find((p) => p.id === 104)?.usuario?.id).toBe(4);
  expect(list.filter((p) => p.usuario?.pastoral_id === 1)).toHaveLength(2);
});
it('rebaixa retirando apenas coordenação e apaga conta sem outros perfis', async () => {
  const api = TestBed.inject(MockPerfisApi);
  stub.currentUser.set(usuarios[1]);
  await firstValueFrom(api.change(101, { acao: 'PROMOVER', pastoral_id: 2 }));
  expect((await firstValueFrom(api.pessoas()))[0].usuario?.pastoral_nome).toBe('Acólitos');
  const result = await firstValueFrom(api.change(101, { acao: 'REBAIXAR' }));
  expect(result.perfis).toEqual(['PAROCO']);
  expect((await firstValueFrom(api.pessoas()))[0].usuario?.pastoral_nome).toBeNull();
  expect(result.pastoral_id).toBeNull();
  await firstValueFrom(api.change(103, { acao: 'REBAIXAR' }));
  expect((await firstValueFrom(api.pessoas())).find((p) => p.id === 103)?.usuario).toBeNull();
});
it('nega autoalteração, falta de email, pastoral inválida e email duplicado', async () => {
  const api = TestBed.inject(MockPerfisApi);
  for (const [id, data] of [
    [101, { acao: 'PROMOVER', pastoral_id: 1 }],
    [104, { acao: 'PROMOVER', pastoral_id: 1 }],
    [104, { acao: 'PROMOVER', pastoral_id: 999, email: 'maria@paroquia.org' }],
    [104, { acao: 'PROMOVER', pastoral_id: 1, email: 'admin@paroquia.org' }],
    [106, { acao: 'PROMOVER', pastoral_id: 1, email: 'ana@paroquia.org' }],
  ] as const)
    await expect(firstValueFrom(api.change(id, data))).rejects.toBeDefined();
  expect(TestBed.inject(MockAuthApi).pessoas[3].usuario).toBeNull();
});
it('ADMINISTRADOR consulta perfis como o Pároco', async () => {
  stub.currentUser.update((user) => ({ ...user!, perfis: ['ADMINISTRADOR'] }));
  const api = TestBed.inject(MockPerfisApi);
  await expect(firstValueFrom(api.pessoas())).resolves.toHaveLength(pessoas.length);
  await expect(firstValueFrom(api.pastorais())).resolves.toBeDefined();
});
it.each(['COORDENADOR'] as const)('%s não consulta nem altera perfis', async (perfil) => {
  stub.currentUser.update((user) => ({ ...user!, perfis: [perfil] }));
  const api = TestBed.inject(MockPerfisApi);
  await expect(firstValueFrom(api.pessoas())).rejects.toBeDefined();
  await expect(firstValueFrom(api.pastorais())).resolves.toEqual(pastorais);
  await expect(firstValueFrom(api.change(103, { acao: 'REBAIXAR' }))).rejects.toBeDefined();
});
it('detecta a retirada do último coordenador ativo da mesma pastoral', () => {
  const list = structuredClone(pessoas);
  expect(isLastCoordinator(list[2], list)).toBe(true);
  list[1].usuario!.perfis.push('COORDENADOR');
  list[1].usuario!.pastoral_id = 1;
  expect(isLastCoordinator(list[2], list)).toBe(false);
  list[1].ativo = false;
  expect(isLastCoordinator(list[2], list)).toBe(true);
  list[1].ativo = true;
  list[1].usuario!.pastoral_id = 2;
  expect(isLastCoordinator(list[2], list)).toBe(true);
  list[2].ativo = false;
  expect(isLastCoordinator(list[2], list)).toBe(false);
  expect(isLastCoordinator(list[3], list)).toBe(false);
});
it('HTTP usa id da Pessoa e o corpo aceito pelo backend', () => {
  const api = TestBed.inject(HttpPerfisApi);
  const http = TestBed.inject(HttpTestingController);
  api.pessoas().subscribe();
  http.expectOne('/api/pessoas/').flush(pessoas);
  api.pastorais().subscribe();
  http.expectOne('/api/pastorais/').flush([]);
  for (const body of [
    { acao: 'REBAIXAR' },
    { acao: 'PROMOVER', pastoral_id: 1, email: 'maria@paroquia.org' },
  ] as const) {
    api.change(104, body).subscribe();
    const req = http.expectOne('/api/pessoas/104/alterar-perfil/');
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual(body);
    req.flush({});
  }
});
it.each([400, 403, 404, 500])('HTTP propaga erro %s', (status) => {
  let failed = false;
  TestBed.inject(HttpPerfisApi)
    .change(103, { acao: 'REBAIXAR' })
    .subscribe({ error: () => (failed = true) });
  TestBed.inject(HttpTestingController)
    .expectOne('/api/pessoas/103/alterar-perfil/')
    .flush({ detail: 'Falha' }, { status, statusText: 'Error' });
  expect(failed).toBe(true);
});

it('conta promovida no mock não recebe senha pronta', async () => {
  await firstValueFrom(
    TestBed.inject(MockPerfisApi).change(104, {
      acao: 'PROMOVER',
      pastoral_id: 1,
      email: 'maria@paroquia.org',
    }),
  );
  await expect(
    firstValueFrom(
      TestBed.inject(MockAuthApi).login({ email: 'maria@paroquia.org', password: SENHA }),
    ),
  ).rejects.toBeDefined();
});

it('recusa promoção de Administrador sem alterar sua conta', async () => {
  const api = TestBed.inject(MockPerfisApi);
  await expect(
    firstValueFrom(api.change(102, { acao: 'PROMOVER', pastoral_id: 1 })),
  ).rejects.toMatchObject({ status: 400 });
  expect((await firstValueFrom(api.pessoas()))[1].usuario).toEqual(usuarios[1]);
});
it('promoção informa a pastoral no usuário retornado pelo mock de autenticação', async () => {
  stub.currentUser.set(usuarios[1]);
  await firstValueFrom(
    TestBed.inject(MockPerfisApi).change(101, { acao: 'PROMOVER', pastoral_id: 2 }),
  );
  const auth = TestBed.inject(MockAuthApi);
  const session = await firstValueFrom(auth.login({ email: usuarios[0].email, password: SENHA }));
  expect(session.user.pastoral_nome).toBe('Acólitos');
  expect((await firstValueFrom(auth.me(session.access))).pastoral_nome).toBe('Acólitos');
});
