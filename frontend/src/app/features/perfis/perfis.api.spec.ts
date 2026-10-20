import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AuthService } from '../../core/auth/auth.service';
import { MockAuthApi } from '../../core/auth/mock-auth.api';
import { authStub } from '../../../testing/auth-stub';
import { controlClock } from '../../../testing/helpers';
import { usuarios } from '../../../testing/fixtures';
import { HttpPerfisApi } from './perfis.api';
import { MockPerfisApi } from './mock-perfis.api';
import { UsuarioPerfil, isEligible } from './perfis.models';
let stub: ReturnType<typeof authStub>;
beforeEach(() => {
  controlClock();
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
  vi.useRealTimers();
});
it.each([
  ['2008-10-21', 'ATIVO', false],
  ['2008-10-20', 'ATIVO', true],
  ['2008-10-19', 'ATIVO', true],
  ['2000-01-01', 'INATIVO', false],
  ['2026-02-31', 'ATIVO', false],
  ['invalid', 'ATIVO', false],
])('valida elegibilidade em %s / %s', (data_nascimento, status, expected) => {
  expect(isEligible({ ...usuarios[3], data_nascimento, status } as UsuarioPerfil)).toBe(expected);
});
it('filtra perfis administrativos e contas sem vínculo com membro', () => {
  expect(isEligible({ ...usuarios[0] } as UsuarioPerfil)).toBe(false);
  expect(isEligible({ ...usuarios[3], membro_id: null } as UsuarioPerfil)).toBe(false);
});
it('substitui coordenador atomicamente e preserva histórico', async () => {
  const api = TestBed.inject(MockPerfisApi);
  const store = TestBed.inject(MockAuthApi);
  await expect(
    firstValueFrom(api.change(4, { perfil: 'COORDENADOR', pastoral_id: 1 })),
  ).rejects.toBeDefined();
  expect(store.users.find((user) => user.id === 3)?.perfil).toBe('COORDENADOR');
  expect(store.users.find((user) => user.id === 4)?.perfil).toBe('MEMBRO');
  await firstValueFrom(
    api.change(4, { perfil: 'COORDENADOR', pastoral_id: 1, substituir_coordenador: true }),
  );
  expect(
    store.users.filter((user) => user.perfil === 'COORDENADOR' && user.pastoral_id === 1),
  ).toHaveLength(1);
  expect(store.users.find((user) => user.id === 3)?.perfil).toBe('MEMBRO');
  expect(api.history).toHaveLength(2);
});
it('rebaixa com motivo e exige confirmação das pendências', async () => {
  const api = TestBed.inject(MockPerfisApi);
  await expect(
    firstValueFrom(api.change(3, { perfil: 'MEMBRO', pastoral_id: 1 })),
  ).rejects.toBeDefined();
  await firstValueFrom(
    api.change(3, {
      perfil: 'MEMBRO',
      pastoral_id: 1,
      motivo: 'Solicitação pessoal',
      confirmar_sem_coordenador: true,
    }),
  );
  expect(api.history[0].motivo).toBe('Solicitação pessoal');
  expect((await firstValueFrom(api.users())).find((user) => user.id === 3)?.perfil).toBe('MEMBRO');
});
it.each(['PADRE', 'ADMIN', 'COORDENADOR'] as const)(
  'aplica permissão %s no mock',
  async (perfil) => {
    stub.currentUser.update((user) => ({ ...user!, perfil }));
    const api = TestBed.inject(MockPerfisApi);
    if (perfil === 'COORDENADOR') {
      await expect(firstValueFrom(api.users())).rejects.toBeDefined();
      await expect(firstValueFrom(api.pastorais())).rejects.toBeDefined();
      await expect(
        firstValueFrom(api.change(4, { perfil: 'COORDENADOR', pastoral_id: 2 })),
      ).rejects.toBeDefined();
    } else expect(await firstValueFrom(api.users())).toHaveLength(6);
  },
);
it.each([1, 2, 5, 6, 999])('não promove alvo inválido %s', async (id) => {
  await expect(
    firstValueFrom(
      TestBed.inject(MockPerfisApi).change(id, { perfil: 'COORDENADOR', pastoral_id: 2 }),
    ),
  ).rejects.toBeDefined();
});
it('HTTP usa identidade de usuário, URLs e payloads exatos', () => {
  const api = TestBed.inject(HttpPerfisApi);
  const http = TestBed.inject(HttpTestingController);
  api.users().subscribe();
  http.expectOne('/api/usuarios/').flush([]);
  api.pastorais().subscribe();
  http.expectOne('/api/pastorais/').flush([]);
  const body = {
    perfil: 'MEMBRO' as const,
    pastoral_id: 1,
    motivo: 'Motivo',
    confirmar_sem_coordenador: true,
  };
  api.change(3, body).subscribe();
  const req = http.expectOne('/api/usuarios/3/alterar-perfil/');
  expect(req.request.method).toBe('PATCH');
  expect(req.request.body).toEqual(body);
  req.flush({});
});
it.each([400, 403, 404, 500])('HTTP propaga erro %s', (status) => {
  let failed = false;
  TestBed.inject(HttpPerfisApi)
    .change(3, { perfil: 'MEMBRO', pastoral_id: 1 })
    .subscribe({ error: () => (failed = true) });
  TestBed.inject(HttpTestingController)
    .expectOne('/api/usuarios/3/alterar-perfil/')
    .flush({ detail: 'Falha' }, { status, statusText: 'Error' });
  expect(failed).toBe(true);
});
