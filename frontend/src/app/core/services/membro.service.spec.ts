import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { MembroService } from './membro.service';
import { membrosMock, resumoMembro } from './mock-membro.backend';
import { authMembros, providersMembros } from '../../../testing/membros';

describe('MembroService HTTP', () => {
  let service: MembroService;
  let http: HttpTestingController;
  const dados = {
    nome: 'Pessoa Teste',
    data_nascimento: '2000-01-01',
    telefone: '(63) 99999-0000',
    pastoral_id: 1,
  };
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
    service = TestBed.inject(MembroService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());
  async function listar() {
    const result = firstValueFrom(service.listar());
    http.expectOne('/api/membros/').flush({ count: 5, results: membrosMock().map(resumoMembro) });
    await result;
  }
  it('consome o resumo sem consultas de detalhe em massa e não mostra fixtures antes da carga', async () => {
    expect(service.membros()).toEqual([]);
    await listar();
    expect(service.membros()).toHaveLength(5);
    http.expectNone('/api/membros/1/');
  });
  it('envia DTO no POST e normaliza a pastoral aninhada da resposta', async () => {
    const result = firstValueFrom(service.cadastrar(dados));
    const req = http.expectOne('/api/membros/');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(dados);
    const { pastoral_id, ...response } = membrosMock()[0];
    req.flush(response);
    expect((await result).pastoral_id).toBe(pastoral_id);
  });
  it('envia PUT sem alterar consentimento, aprovação ou ativo', async () => {
    const result = firstValueFrom(service.atualizar(1, dados));
    const req = http.expectOne('/api/membros/1/');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual(dados);
    req.flush(membrosMock()[0]);
    await result;
  });
  it('mescla respostas parciais de decisão e desativação sem perder dados nem confundir ativo', async () => {
    await listar();
    const original = service.membros().find((m) => m.id === 2)!;
    const decision = firstValueFrom(service.recusar(2));
    const req = http.expectOne('/api/membros/2/homologar/');
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ acao: 'RECUSAR' });
    req.flush({ id: 2, status_aprovacao: 'RECUSADO' });
    await decision;
    expect(service.membros().find((m) => m.id === 2)).toEqual({
      ...original,
      status_aprovacao: 'RECUSADO',
    });
    expect(service.inativos().some((m) => m.id === 2)).toBe(false);
    const deactivate = firstValueFrom(service.desativar(1));
    const patch = http.expectOne('/api/membros/1/desativar/');
    expect(patch.request.body).toBeNull();
    patch.flush({ id: 1, ativo: false });
    await deactivate;
    expect(service.membros().find((m) => m.id === 1)).toMatchObject({
      nome: 'Voluntário Aprovado',
      status_aprovacao: 'APROVADO',
      ativo: false,
    });
  });
  it.each([400, 403, 500])(
    'propaga erro %s sem decidir localmente nem ativar mock',
    async (status) => {
      await listar();
      const before = service.pendentes();
      const result = firstValueFrom(service.homologar(2));
      const rejected = expect(result).rejects.toMatchObject({ status });
      http.expectOne('/api/membros/2/homologar/').flush({}, { status, statusText: 'Erro' });
      await rejected;
      expect(service.pendentes()).toEqual(before);
    },
  );
  it.each([400, 403, 500])('aviso propaga erro %s sem simular envio', async (status) => {
    const result = firstValueFrom(service.enviarAviso(1, { mensagem: 'Teste' }));
    const rejected = expect(result).rejects.toMatchObject({ status });
    const req = http.expectOne('/api/membros/1/enviar-aviso/');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ mensagem: 'Teste' });
    req.flush({}, { status, statusText: 'Erro' });
    await rejected;
  });
  it('não apresenta dados antigos quando nova listagem falha', async () => {
    await listar();
    const result = firstValueFrom(service.listar());
    const rejected = expect(result).rejects.toMatchObject({ status: 500 });
    http.expectOne('/api/membros/').flush({}, { status: 500, statusText: 'Erro' });
    await rejected;
    expect(service.membros()).toEqual([]);
  });
  it('ignora resposta de uma sessão encerrada', async () => {
    const result = firstValueFrom(service.listar());
    const rejected = expect(result).rejects.toThrow();
    auth.sessionVersion++;
    http.expectOne('/api/membros/').flush({ results: membrosMock().map(resumoMembro) });
    await rejected;
    expect(service.membros()).toEqual([]);
  });
  it.each(['31/02/2014', '10/05', '10/05/2099'])('não calcula idade de %s', (value) =>
    expect(service.calcularIdade(value)).toBeNull(),
  );
});

describe('MembroService mock explícito', () => {
  const auth = authMembros();
  beforeEach(() => {
    auth.currentUser.set({ ...auth.currentUser()!, perfis: ['ADMINISTRADOR'] });
    TestBed.configureTestingModule({ providers: providersMembros(auth) });
  });
  it('cria pendente ativo, recusa sem desativar e separa abas', async () => {
    // Cadastro do Coordenador vai para homologação; o de Admin e Pároco já entra aprovado.
    auth.currentUser.set({ ...auth.currentUser()!, perfis: ['COORDENADOR'], pastoral_id: 1 });
    const s = TestBed.inject(MembroService);
    const m = await firstValueFrom(
      s.cadastrar({
        nome: 'Teste Adulto',
        data_nascimento: '2000-01-01',
        telefone: '63999990000',
        pastoral_id: 1,
      }),
    );
    expect(m).toMatchObject({
      status_aprovacao: 'PENDENTE',
      ativo: true,
      data_consentimento_lgpd: null,
    });
    await firstValueFrom(s.listar());
    auth.currentUser.set({ ...auth.currentUser()!, perfis: ['ADMINISTRADOR'], pastoral_id: null });
    await firstValueFrom(s.recusar(m.id));
    expect(s.inativos().some((x) => x.id === m.id)).toBe(false);
  });
  it('restringe Coordenador à pastoral e nega homologação', async () => {
    auth.currentUser.set({ ...auth.currentUser()!, perfis: ['COORDENADOR'] });
    const s = TestBed.inject(MembroService);
    expect((await firstValueFrom(s.listar())).every((m) => m.pastoral === 'Coroinhas')).toBe(true);
    await expect(firstValueFrom(s.homologar(2))).rejects.toMatchObject({ status: 403 });
    await expect(firstValueFrom(s.obterPorId(5))).rejects.toMatchObject({ status: 403 });
  });
});
