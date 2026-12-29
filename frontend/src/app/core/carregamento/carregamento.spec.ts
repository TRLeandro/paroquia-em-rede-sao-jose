import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { firstValueFrom } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { authStub } from '../../../testing/auth-stub';
import {
  CarregamentoService,
  carregamentoInterceptor,
  memoriaTelasInterceptor,
} from './carregamento';

describe('Memória das telas', () => {
  let http: HttpClient;
  let ctrl: HttpTestingController;
  let carregamento: CarregamentoService;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: authStub('PAROCO') },
        provideHttpClient(withInterceptors([carregamentoInterceptor, memoriaTelasInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    ctrl = TestBed.inject(HttpTestingController);
    carregamento = TestBed.inject(CarregamentoService);
  });

  it('segunda visita recebe a cópia guardada na hora e atualiza por trás', async () => {
    const primeira = firstValueFrom(http.get('/api/missas/'));
    ctrl.expectOne('/api/missas/').flush([{ id: 1 }]);
    expect(await primeira).toEqual([{ id: 1 }]);

    const segunda = await firstValueFrom(http.get('/api/missas/'));
    expect(segunda).toEqual([{ id: 1 }]);
    expect(carregamento.pendentes()).toBe(0);
    ctrl.expectOne('/api/missas/').flush([{ id: 2 }]);

    expect(await firstValueFrom(http.get('/api/missas/'))).toEqual([{ id: 2 }]);
    ctrl.expectOne('/api/missas/').flush([{ id: 2 }]);
  });

  it('qualquer alteração apaga a memória', async () => {
    const p = firstValueFrom(http.get('/api/missas/'));
    ctrl.expectOne('/api/missas/').flush([{ id: 1 }]);
    await p;
    const post = firstValueFrom(http.post('/api/missas/', {}));
    ctrl.expectOne({ method: 'POST', url: '/api/missas/' }).flush({});
    await post;
    const depois = firstValueFrom(http.get('/api/missas/'));
    ctrl.expectOne('/api/missas/').flush([]);
    expect(await depois).toEqual([]);
  });

  it('não guarda rotas de sessão', async () => {
    for (let i = 0; i < 2; i++) {
      const p = firstValueFrom(http.get('/api/auth/me/'));
      ctrl.expectOne('/api/auth/me/').flush({});
      await p;
    }
  });

  it.each([
    '/api/escalas-mes/1/links-coleta/',
    '/api/membros/links-lgpd/',
    '/api/membros/1/link-lgpd/',
  ])('nunca guarda rota com tokens manuais %s', async (url) => {
    for (let i = 0; i < 2; i++) {
      const p = firstValueFrom(http.get(url));
      ctrl.expectOne(url).flush({ tentativa: i });
      expect(await p).toEqual({ tentativa: i });
    }
  });
});
