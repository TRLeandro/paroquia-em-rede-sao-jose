import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { firstValueFrom } from 'rxjs';
import { authMembros } from '../../../testing/membros';
import { AuthService, SessionChangedError } from '../auth/auth.service';
import { CalendarioService } from './calendario.service';
import { HttpCalendarioBackend } from './calendario-backend';
import { MockCalendarioBackend } from './mock-calendario.backend';

describe('CalendarioService (HTTP)', () => {
  let service: CalendarioService;
  let http: HttpTestingController;
  let auth: ReturnType<typeof authMembros>;

  beforeEach(() => {
    auth = authMembros(['PAROCO']);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: auth },
      ],
    });
    service = TestBed.inject(CalendarioService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('usa a implementação HTTP por padrão, fora do mock', () => {
    expect(TestBed.inject(HttpCalendarioBackend)).toBeTruthy();
    expect(service.suportaSubmissao).toBe(false);
  });

  it('lista por ano e devolve results', async () => {
    const resultado = firstValueFrom(service.listar(2026));
    const req = http.expectOne((r) => r.url === '/api/calendarios/');
    expect(req.request.params.get('ano')).toBe('2026');
    req.flush({ count: 1, results: [{ id: 3, ano: 2026, mes: 11, status: 'RASCUNHO' }] });
    expect(await resultado).toEqual([{ id: 3, ano: 2026, mes: 11, status: 'RASCUNHO' }]);
  });

  it('cria mês com ano, mes e descricao', () => {
    service.criar({ ano: 2026, mes: 12, descricao: 'Advento' }).subscribe();
    const req = http.expectOne('/api/calendarios/');
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ ano: 2026, mes: 12, descricao: 'Advento' });
    req.flush({ id: 4, ano: 2026, mes: 12, status: 'RASCUNHO' });
  });

  it('homologa com PATCH e acao APROVAR', () => {
    service.homologar(3).subscribe();
    const req = http.expectOne('/api/calendarios/3/homologar/');
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ acao: 'APROVAR' });
    req.flush({ id: 3, status: 'PUBLICADO', aprovado_por: 'Pároco', aprovado_em: null });
  });

  it('não envia requisição nem simula sucesso na submissão sem rota definida', async () => {
    await expect(firstValueFrom(service.submeter(3))).rejects.toMatchObject({ status: 501 });
    http.expectNone(() => true);
  });

  it('mantém CRUD de celebrações indisponível no HTTP sem inventar endpoints', async () => {
    expect(service.suportaCelebracoes).toBe(false);
    await expect(firstValueFrom(service.listarCelebracoes(2))).rejects.toMatchObject({
      status: 501,
    });
    await expect(
      firstValueFrom(
        service.salvarCelebracao(2, {
          data: '2026-10-12',
          horario: '10:00',
          titulo: 'Teste',
          cor: 'Branco',
          servidores: 4,
          categoria: 'Solenidade',
          coroinhas: true,
          acolitos: true,
        }),
      ),
    ).rejects.toMatchObject({ status: 501 });
    await expect(firstValueFrom(service.excluirCelebracao(2, 1))).rejects.toMatchObject({
      status: 501,
    });
    http.expectNone(() => true);
  });

  it('descarta resposta de sessão anterior', async () => {
    const resultado = firstValueFrom(service.listar(2026));
    auth.sessionVersion = 1;
    http.expectOne((r) => r.url === '/api/calendarios/').flush({ count: 0, results: [] });
    await expect(resultado).rejects.toBeInstanceOf(SessionChangedError);
  });
});

describe('MockCalendarioBackend', () => {
  it('bloqueia homologação por coordenador', async () => {
    TestBed.configureTestingModule({
      providers: [{ provide: AuthService, useValue: authMembros(['COORDENADOR']) }],
    });
    const mock = TestBed.inject(MockCalendarioBackend);
    await expect(firstValueFrom(mock.homologar(3))).rejects.toMatchObject({ status: 403 });
  });
});
