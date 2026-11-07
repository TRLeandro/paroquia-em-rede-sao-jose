import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { usuarios } from '../../core/auth/mock-data';
import { MockAuthApi } from '../../core/auth/mock-auth.api';
import { MockAcessosApi } from '../usuarios/mock-acessos.api';
import { MockCoordenacoesApi } from './mock-coordenacoes.api';

const currentUser = signal(structuredClone(usuarios[1]));
let api: MockCoordenacoesApi, acessos: MockAcessosApi;
beforeEach(() => {
  currentUser.set(structuredClone(usuarios[1]));
  TestBed.configureTestingModule({
    providers: [{ provide: AuthService, useValue: { currentUser } }],
  });
  api = TestBed.inject(MockCoordenacoesApi);
  acessos = TestBed.inject(MockAcessosApi);
});
afterEach(() => TestBed.resetTestingModule());
const concessoes = (codigo: string, pastoral: number) =>
  [...new Set(['pastorais.consultar', 'membros.consultar', codigo])].map((codigo) => ({
    codigo,
    permitido: true,
    todas_pastorais: false,
    pastorais: [pastoral],
  }));
it('retirar nomeação preserva concessões diretas editadas posteriormente e a conta', async () => {
  const grupo = await firstValueFrom(
    acessos.salvarGrupo({ nome: 'Modelo de teste', permissoes: concessoes('membros.editar', 1) }),
  );
  await firstValueFrom(api.configurar(null, [grupo.id], 0));
  const escolha = {
    membro_id: 1,
    grupo_id: grupo.id,
    email: 'coordenador@example.test',
  };
  const previa = await firstValueFrom(api.previa(escolha));
  await firstValueFrom(api.nomear({ ...escolha, previa: previa.previa }));
  const usuario = (await firstValueFrom(acessos.usuarios())).find(
    (c) => c.email === escolha.email,
  )!;
  await firstValueFrom(
    acessos.salvarUsuario(
      {
        email: usuario.email,
        version: usuario.version,
        permissoes: concessoes('membros.enviar_aviso', 2),
      },
      usuario.id,
    ),
  );
  const n = (await firstValueFrom(api.carregar())).nomeacoes[0];
  await firstValueFrom(api.retirar(n.id, n.version));
  const efetivo = TestBed.inject(MockAuthApi).pessoas.find(
    (p) => p.usuario?.id === usuario.id,
  )!.usuario!;
  expect(efetivo.conta_ativa).toBe(true);
  expect(efetivo.permissoes.find((p) => p.codigo === 'membros.enviar_aviso')?.pastorais).toEqual([
    2,
  ]);
  expect(efetivo.permissoes.some((p) => p.codigo === 'membros.editar' && p.permitido)).toBe(false);
});
it('não autoriza modelos que concedem administração de acessos', async () => {
  const g = await firstValueFrom(
    acessos.salvarGrupo({
      nome: 'Gestão',
      permissoes: [
        { codigo: 'acessos.consultar', permitido: true, todas_pastorais: false, pastorais: [] },
        { codigo: 'acessos.gerenciar', permitido: true, todas_pastorais: false, pastorais: [] },
      ],
    }),
  );
  await expect(firstValueFrom(api.configurar(null, [g.id], 0))).rejects.toMatchObject({
    status: 400,
  });
});
