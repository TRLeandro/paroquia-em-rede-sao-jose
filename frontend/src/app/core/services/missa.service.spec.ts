import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { firstValueFrom } from 'rxjs';
import { AuthService, SessionChangedError } from '../auth/auth.service';
import { MissaService } from './missa.service';
import { missasMock } from './mock-missa.backend';
import { authMembros } from '../../../testing/membros';

describe('MissaService HTTP', () => {
  let service: MissaService;
  let http: HttpTestingController;
  let auth: ReturnType<typeof authMembros>;
  beforeEach(() => {
    auth = authMembros(['COORDENADOR']);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: auth },
      ],
    });
    service = TestBed.inject(MissaService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('consulta o período do contrato e devolve os resultados paginados', async () => {
    const result = firstValueFrom(
      service.listar({ data_inicio: '2026-11-01', data_fim: '2026-11-30', calendario_id: 3 }),
    );
    const req = http.expectOne(
      (r) =>
        r.url === '/api/missas/' &&
        r.params.get('data_inicio') === '2026-11-01' &&
        r.params.get('data_fim') === '2026-11-30' &&
        r.params.get('calendario_id') === '3',
    );
    expect(req.request.method).toBe('GET');
    const missas = missasMock('2026-11-01', '2026-11-07');
    req.flush({ count: missas.length, results: missas });
    expect(await result).toEqual(missas);
  });

  it('omite calendario_id quando não informado', () => {
    service.listar({ data_inicio: '2026-11-01', data_fim: '2026-11-30' }).subscribe();
    const req = http.expectOne((r) => r.url === '/api/missas/');
    expect(req.request.params.has('calendario_id')).toBe(false);
    req.flush({ count: 0, results: [] });
  });

  it('descarta a resposta quando a sessão muda durante a requisição', async () => {
    const result = firstValueFrom(
      service.listar({ data_inicio: '2026-11-01', data_fim: '2026-11-30' }),
    );
    auth.sessionVersion = 1;
    http.expectOne((r) => r.url === '/api/missas/').flush({ count: 0, results: [] });
    await expect(result).rejects.toBeInstanceOf(SessionChangedError);
  });
});

describe('missasMock', () => {
  it('gera a grade semanal e substitui o dia pelas solenidades', () => {
    const outubro = missasMock('2026-10-01', '2026-10-31');
    const dia12 = outubro.filter((m) => m.data_hora.startsWith('2026-10-12'));
    expect(dia12.map((m) => m.titulo)).toEqual(['N. Sra. Aparecida', 'N. Sra. Aparecida']);
    expect(dia12.every((m) => m.is_solene)).toBe(true);
    // Domingo 4/10: duas missas dominicais com 4 coroinhas e 2 acólitos.
    const dia4 = outubro.filter((m) => m.data_hora.startsWith('2026-10-04'));
    expect(dia4.map((m) => m.vagas)).toEqual([
      { coroinhas: 4, acolitos: 2 },
      { coroinhas: 4, acolitos: 2 },
    ]);
    expect(new Set(outubro.map((m) => m.id)).size).toBe(outubro.length);
  });
});
