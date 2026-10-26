import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { firstValueFrom, Subject } from 'rxjs';
import { vi } from 'vitest';
import { AuthService, SessionChangedError } from '../auth/auth.service';
import { canAccessRoute } from '../auth/permissions';
import { MissaDetalhe, MissaEscrita } from '../models/missa.model';
import { authMembros } from '../../../testing/membros';
import { CALENDARIO_BACKEND } from './calendario.service';
import { MockCalendarioBackend } from './mock-calendario.backend';
import { MockMembroBackend } from './mock-membro.backend';
import { HttpMissaBackend } from './missa-backend';
import { MISSA_BACKEND, MissaService } from './missa.service';
import { MockMissaBackend } from './mock-missa.backend';
import { instanteMissa, validarMissa } from './missa-regras';

const nova: MissaEscrita = {
  calendario_id: 3,
  titulo: 'Celebração fictícia',
  data_hora: '2026-11-15T20:00:00-03:00',
  esporadica: true,
  is_solene: false,
  vagas_coroinhas: 2,
  vagas_acolitos: 1,
};
const periodo = { data_inicio: '2026-11-01', data_fim: '2026-11-30' };

describe('Missas manuais — regras e mock compartilhado', () => {
  let service: MissaService;
  let backend: MockMissaBackend;
  let membros: MockMembroBackend;
  let auth: ReturnType<typeof authMembros>;
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-10-25T12:00:00Z'));
    auth = authMembros(['ADMINISTRADOR']);
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: auth },
        { provide: CALENDARIO_BACKEND, useExisting: MockCalendarioBackend },
        { provide: MISSA_BACKEND, useExisting: MockMissaBackend },
      ],
    });
    service = TestBed.inject(MissaService);
    backend = TestBed.inject(MockMissaBackend);
    membros = TestBed.inject(MockMembroBackend);
  });
  afterEach(() => vi.useRealTimers());
  const criar = () => firstValueFrom(service.criar(nova));
  const convocar = (id: number, ids = [1]) =>
    firstValueFrom(service.convocar(id, { membros_ids: ids, mensagem_personalizada: 'Urgente' }));

  it('valida calendário, título, vagas, datas impossíveis e instante estritamente futuro', () => {
    expect(instanteMissa('2026-02-30', '12:00')).toBeNull();
    expect(instanteMissa('2026-11-15', '24:00')).toBeNull();
    expect(instanteMissa('2026-11-15', '20:00')).toBe(nova.data_hora);
    expect(validarMissa(nova)).toEqual({});
    for (const data_hora of [
      'invalida',
      '2026-02-30T12:00:00-03:00',
      new Date().toISOString(),
      '2020-01-01T00:00:00Z',
    ])
      expect(validarMissa({ ...nova, data_hora })).toHaveProperty('data_hora');
    expect(
      validarMissa({
        ...nova,
        titulo: ' ',
        calendario_id: 0,
        vagas_coroinhas: -1,
        vagas_acolitos: 0.5,
      }),
    ).toMatchObject({
      titulo: expect.any(String),
      calendario_id: expect.any(String),
      vagas_coroinhas: expect.any(String),
      vagas_acolitos: expect.any(String),
    });
    expect(validarMissa({ ...nova, titulo: 'a'.repeat(151) })).toHaveProperty('titulo');
    expect(validarMissa({ ...nova, vagas_coroinhas: 0, vagas_acolitos: 0 })).toHaveProperty(
      'vagas_coroinhas',
    );
    expect(validarMissa({ ...nova, vagas_coroinhas: 0 })).toEqual({});
  });

  it('preserva cadastros, edições e exclusões entre consultas sem regenerar registros excluídos', async () => {
    const criada = await criar();
    expect(
      (await firstValueFrom(service.listar(periodo))).find((m) => m.id === criada.id)?.esporadica,
    ).toBe(true);
    await firstValueFrom(service.atualizar(criada.id, { ...nova, titulo: 'Atualizada' }));
    expect(
      (await firstValueFrom(service.listar(periodo))).find((m) => m.id === criada.id)?.titulo,
    ).toBe('Atualizada');
    await firstValueFrom(service.excluir(criada.id));
    const regulares = await firstValueFrom(service.listar(periodo));
    await firstValueFrom(service.excluir(regulares[0].id));
    const recarregadas = await firstValueFrom(service.listar(periodo));
    expect(recarregadas.some((m) => [criada.id, regulares[0].id].includes(m.id))).toBe(false);
  });

  it('abre uma fixture regular sem consulta prévia e preserva edição e exclusão na sessão', async () => {
    const id = 202611030;
    const missa = await firstValueFrom(service.obter(id));
    expect(missa).toMatchObject({
      id,
      calendario_id: 3,
      titulo: 'Missa Semanal',
      esporadica: false,
    });
    await firstValueFrom(service.atualizar(id, { ...missa, titulo: 'Regular alterada' }));
    await firstValueFrom(service.listar(periodo));
    expect((await firstValueFrom(service.obter(id))).titulo).toBe('Regular alterada');
    await firstValueFrom(service.excluir(id));
    await expect(firstValueFrom(service.obter(id))).rejects.toMatchObject({ status: 404 });
    expect((await firstValueFrom(service.listar(periodo))).some((m) => m.id === id)).toBe(false);
  });

  it('mantém 404 para IDs inexistentes sem inventar fixtures ou cadastros temporários', async () => {
    for (const id of [202611029, 202611310, 202613010, 1_000_000_000]) {
      await expect(firstValueFrom(service.obter(id))).rejects.toMatchObject({ status: 404 });
    }
  });

  it('consulta os membros atuais: aprovação, inatividade e telefone do responsável', async () => {
    let cs = await firstValueFrom(service.candidatos({ data_hora: nova.data_hora }));
    expect(cs.find((c) => c.membro_id === 2)).toMatchObject({
      elegivel: false,
      impedimento: 'Cadastro não aprovado',
    });
    expect(cs.find((c) => c.membro_id === 4)?.elegivel).toBe(false);
    await firstValueFrom(membros.decidir(2, 'APROVAR'));
    cs = await firstValueFrom(service.candidatos({ data_hora: nova.data_hora }));
    expect(cs.find((c) => c.membro_id === 2)).toMatchObject({
      elegivel: true,
      contato_responsavel: true,
    });
    expect(cs.map((c) => c.servicos_mes)).toEqual(
      [...cs.map((c) => c.servicos_mes)].sort((a, b) => a - b),
    );
    await firstValueFrom(membros.desativar(1));
    expect(
      (await firstValueFrom(service.candidatos({ data_hora: nova.data_hora }))).find(
        (c) => c.membro_id === 1,
      )?.elegivel,
    ).toBe(false);
  });

  it('aloca diretamente, impede repetição, conflito de horário e exclusão com escalados', async () => {
    const criada = await criar();
    expect((await convocar(criada.id)).convocados).toEqual([
      { membro_id: 1, nome: 'Voluntário Aprovado', status_envio: 'ENVIADO' },
    ]);
    await expect(convocar(criada.id)).rejects.toMatchObject({ status: 409 });
    await expect(firstValueFrom(service.excluir(criada.id))).rejects.toMatchObject({ status: 409 });
    const outra = await criar();
    await expect(convocar(outra.id)).rejects.toMatchObject({ status: 409 });
    expect((await firstValueFrom(service.obter(outra.id))).escalados).toHaveLength(0);
    expect(
      (await firstValueFrom(service.listar(periodo))).find((m) => m.id === criada.id)
        ?.total_escalados,
    ).toBe(1);
  });

  it('valida seleção inteira antes de gravar e respeita vagas por pastoral', async () => {
    await firstValueFrom(membros.decidir(2, 'APROVAR'));
    const criada = await firstValueFrom(service.criar({ ...nova, vagas_coroinhas: 1 }));
    await expect(convocar(criada.id, [1, 2])).rejects.toMatchObject({ status: 409 });
    await expect(convocar(criada.id, [1, 999])).rejects.toMatchObject({ status: 409 });
    await expect(convocar(criada.id, [1, 1])).rejects.toMatchObject({ status: 400 });
    expect((await firstValueFrom(service.obter(criada.id))).escalados).toHaveLength(0);
    await convocar(criada.id, [1]);
    await expect(
      firstValueFrom(service.atualizar(criada.id, { ...nova, vagas_coroinhas: 0 })),
    ).rejects.toMatchObject({ status: 409 });
  });

  it('protege missas publicadas e realizadas sem confundir publicação do calendário com escala', async () => {
    const criada = await criar();
    expect((await firstValueFrom(service.obter(criada.id))).escala_publicada).toBe(false);
    // Metadado de escala ainda não tem endpoint: fixture específica para exercitar a proteção.
    const registros = (backend as unknown as { registros: Map<number, MissaDetalhe> }).registros;
    registros.get(criada.id)!.escala_publicada = true;
    await expect(
      firstValueFrom(
        service.atualizar(criada.id, { ...nova, data_hora: '2026-11-16T20:00:00-03:00' }),
      ),
    ).rejects.toMatchObject({ status: 409 });
    await convocar(criada.id);
    await expect(
      firstValueFrom(service.atualizar(criada.id, { ...nova, vagas_coroinhas: 3 })),
    ).rejects.toMatchObject({ status: 409 });
    vi.setSystemTime(new Date('2026-11-16T23:00:00Z'));
    await expect(firstValueFrom(service.excluir(criada.id))).rejects.toMatchObject({ status: 409 });
    await expect(convocar(criada.id, [2])).rejects.toMatchObject({ status: 400 });
  });

  it.each([['PAROCO'], ['ADMINISTRADOR'], ['COORDENADOR', 'PAROCO']] as const)(
    'autoriza perfis de gestão %j',
    async (...perfis) => {
      auth.currentUser.update((u) => ({ ...u!, perfis: [...perfis] }));
      expect(canAccessRoute('/missa-ultima-hora/123', auth.currentUser())).toBe(true);
      await expect(criar()).resolves.toHaveProperty('id');
    },
  );
  it('coordenador consulta mas não cria, edita, exclui, lê candidatos ou convoca', async () => {
    const criada = await criar();
    auth.currentUser.update((u) => ({ ...u!, perfis: ['COORDENADOR'] }));
    expect(canAccessRoute('/missa-ultima-hora', auth.currentUser())).toBe(false);
    await expect(firstValueFrom(service.listar(periodo))).resolves.toBeInstanceOf(Array);
    for (const req of [
      service.criar(nova),
      service.obter(criada.id),
      service.atualizar(criada.id, nova),
      service.excluir(criada.id),
      service.candidatos({ data_hora: nova.data_hora }),
      service.convocar(criada.id, { membros_ids: [1], mensagem_personalizada: '' }),
    ])
      await expect(firstValueFrom(req)).rejects.toMatchObject({ status: 403 });
  });
});

describe('Missas manuais — fronteira HTTP e sessão', () => {
  let http: HttpTestingController;
  let service: MissaService;
  let auth: ReturnType<typeof authMembros>;
  beforeEach(() => {
    auth = authMembros();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: auth },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    service = TestBed.inject(MissaService);
  });
  afterEach(() => http.verify());
  it('declara capacidades indisponíveis e não inventa rotas de detalhe/candidatos', async () => {
    expect(Object.values(service.capacidades).every((v) => !v)).toBe(true);
    expect(service.simulado).toBe(false);
    await expect(firstValueFrom(service.obter(1))).rejects.toMatchObject({ status: 501 });
    await expect(
      firstValueFrom(service.candidatos({ data_hora: nova.data_hora })),
    ).rejects.toMatchObject({ status: 501 });
    http.expectNone(() => true);
  });
  it('prepara os formatos de escrita sem fallback', async () => {
    const criar = firstValueFrom(service.criar(nova));
    const req = http.expectOne('/api/missas/');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(nova);
    req.flush({ id: 20, titulo: nova.titulo, esporadica: true });
    await criar;
    const atualizar = firstValueFrom(service.atualizar(20, nova));
    const put = http.expectOne('/api/missas/20/');
    expect(put.request.method).toBe('PUT');
    expect(put.request.body).toEqual(nova);
    put.flush({});
    await atualizar;
    const dados = { membros_ids: [1], mensagem_personalizada: 'Urgente' };
    const convocar = firstValueFrom(service.convocar(20, dados));
    const post = http.expectOne('/api/missas/20/convocar-ultima-hora/');
    expect(post.request.body).toEqual(dados);
    post.flush({ detail: 'Sem permissão' }, { status: 403, statusText: 'Forbidden' });
    await expect(convocar).rejects.toMatchObject({ status: 403 });
    const excluir = firstValueFrom(service.excluir(20));
    const del = http.expectOne('/api/missas/20/');
    expect(del.request.method).toBe('DELETE');
    del.flush(null);
    await excluir;
  });
  it.each(['obter', 'criar', 'atualizar', 'excluir', 'candidatos', 'convocar'] as const)(
    'descarta respostas antigas de %s',
    async (metodo) => {
      const resposta = new Subject<any>();
      const adapter = TestBed.inject(HttpMissaBackend);
      vi.spyOn(adapter, metodo).mockReturnValue(resposta as never);
      const chamadas = {
        obter: () => service.obter(1),
        criar: () => service.criar(nova),
        atualizar: () => service.atualizar(1, nova),
        excluir: () => service.excluir(1),
        candidatos: () => service.candidatos({ data_hora: nova.data_hora }),
        convocar: () => service.convocar(1, { membros_ids: [1], mensagem_personalizada: '' }),
      };
      const pending = firstValueFrom(chamadas[metodo]());
      auth.sessionVersion++;
      resposta.next({});
      resposta.complete();
      await expect(pending).rejects.toBeInstanceOf(SessionChangedError);
    },
  );
});
