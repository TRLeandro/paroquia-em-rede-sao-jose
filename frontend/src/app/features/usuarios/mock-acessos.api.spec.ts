import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { firstValueFrom } from 'rxjs';
import { MockAcessosApi } from './mock-acessos.api';
import { MockAuthApi } from '../../core/auth/mock-auth.api';
import { AuthService } from '../../core/auth/auth.service';
import { usuarios } from '../../core/auth/mock-data';
import { Conta, PreviaGrupo } from './acessos.api';

const currentUser = signal(structuredClone(usuarios[1]));
let api: MockAcessosApi;
beforeEach(() => {
  currentUser.set(structuredClone(usuarios[1]));
  TestBed.configureTestingModule({
    providers: [{ provide: AuthService, useValue: { currentUser } }],
  });
  api = TestBed.inject(MockAcessosApi);
});
afterEach(() => TestBed.resetTestingModule());
it('renomear grupo não modifica permissões já salvas', async () => {
  const permissoes = (await firstValueFrom(api.usuarios()))[0].permissoes;
  const grupo = await firstValueFrom(api.salvarGrupo({ nome: 'Inicial', permissoes }));
  const atual = await firstValueFrom(
    api.salvarGrupo({ version: grupo.version, nome: 'Renomeado' }, grupo.id),
  );
  expect(atual.nome).toBe('Renomeado');
  expect(atual.permissoes).toEqual(permissoes);
});
it('editar somente e-mail preserva as permissões e avança a versão', async () => {
  const alvo = (await firstValueFrom(api.usuarios()))[0];
  const atual = await firstValueFrom(
    api.salvarUsuario({ version: alvo.version, email: 'alterado@example.test' }, alvo.id),
  );
  expect(atual.email).toBe('alterado@example.test');
  expect(atual.permissoes).toEqual(alvo.permissoes);
  expect(atual.version).toBe(alvo.version + 1);
});
it('não lista raiz, não entrega modelos iniciais e nega acesso por ID da raiz', async () => {
  expect((await firstValueFrom(api.usuarios())).some((c) => c.id === usuarios[1].id)).toBe(false);
  expect(await firstValueFrom(api.grupos())).toEqual([]);
  await expect(firstValueFrom(api.excluir('usuarios', usuarios[1].id, 0))).rejects.toMatchObject({
    status: 404,
  });
});
it('aplica cópia integral após prévia e não altera usuário ao editar/excluir modelo', async () => {
  const grupo = await firstValueFrom(api.salvarGrupo({ nome: 'Acesso fictício', permissoes: [] }));
  const alvo = (await firstValueFrom(api.usuarios()))[0];
  const p = (await firstValueFrom(api.aplicar(alvo.id, grupo.id))) as PreviaGrupo;
  expect((await firstValueFrom(api.usuarios()))[0].permissoes.length).toBeGreaterThan(0);
  const aplicada = (await firstValueFrom(api.aplicar(alvo.id, grupo.id, p.previa))) as Conta;
  expect(aplicada.permissoes).toEqual([]);
  await firstValueFrom(api.excluir('grupos', grupo.id, grupo.version));
  const atual = (await firstValueFrom(api.usuarios()))[0];
  expect(atual.permissoes).toEqual([]);
  expect(atual.ultimo_modelo_nome).toBe('Acesso fictício');
});
it('rejeita prévia após edição concorrente do modelo', async () => {
  const grupo = await firstValueFrom(api.salvarGrupo({ nome: 'Modelo', permissoes: [] }));
  const alvo = (await firstValueFrom(api.usuarios()))[0];
  const p = (await firstValueFrom(api.aplicar(alvo.id, grupo.id))) as PreviaGrupo;
  await firstValueFrom(
    api.salvarGrupo({ nome: 'Alterado', version: grupo.version, permissoes: [] }, grupo.id),
  );
  await expect(firstValueFrom(api.aplicar(alvo.id, grupo.id, p.previa))).rejects.toMatchObject({
    status: 409,
  });
});
it('desativa conta sem desativar Pessoa', async () => {
  const alvo = (await firstValueFrom(api.usuarios()))[0];
  await firstValueFrom(api.atividade(alvo, false));
  const pessoa = TestBed.inject(MockAuthApi).pessoas.find((p) => p.usuario?.id === alvo.id)!;
  expect(pessoa.ativo).toBe(true);
  expect(pessoa.usuario?.conta_ativa).toBe(false);
});
it('gerenciar acessos não é concedido a qualquer usuário autenticado', async () => {
  currentUser.set({ ...usuarios[0], permissoes: [] });
  await expect(firstValueFrom(api.usuarios())).rejects.toMatchObject({ status: 403 });
});
