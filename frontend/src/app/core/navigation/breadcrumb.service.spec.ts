import { authStub } from '../../../testing/auth-stub';
import { AuthService } from '../auth/auth.service';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { App } from '../../app';
import { routes } from '../../app.routes';
import { BreadcrumbService } from './breadcrumb.service';
import { MVP_API } from '../services/mvp-api';
import { of } from 'rxjs';

describe('BreadcrumbService', () => {
  it('should build breadcrumbs after the initial lazy route is activated', async () => {
    TestBed.configureTestingModule({
      providers: [
        {
          provide: MVP_API,
          useValue: {
            meses: () => of([]),
            dashboard: () =>
              of({
                membros_por_pastoral: [],
                status_escala: null,
                status_calendario: null,
                disponibilidades_respondidas: 0,
                total_convocados: 0,
                missas_com_vagas_abertas: 0,
              }),
          },
        },
        { provide: AuthService, useValue: authStub() },
        provideRouter(routes),
      ],
    });

    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);

    const service = TestBed.inject(BreadcrumbService);
    fixture.detectChanges();
    await router.navigateByUrl('/dashboard');
    fixture.detectChanges();

    expect(service.breadcrumbs().map((b) => b.label)).toContain('Painel geral');
  });
});
