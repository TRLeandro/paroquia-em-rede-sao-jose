import { CALENDARIO_API } from '../services/calendario-api';
import { MEMBRO_BACKEND } from '../services/membro.service';
import { of } from 'rxjs';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { AuthService } from './auth.service';
import { authStub } from '../../../testing/auth-stub';
import { SidebarComponent } from '../layout/sidebar/sidebar';
import { DashboardComponent } from '../../features/dashboard/dashboard';
import { ConfiguracoesComponent } from '../../features/configuracoes/configuracoes';
let stub: ReturnType<typeof authStub>;
beforeEach(() => {
  stub = authStub('COORDENADOR');
  TestBed.configureTestingModule({
    providers: [
      { provide: MEMBRO_BACKEND, useValue: { listar: () => of([]) } },
      {
        provide: CALENDARIO_API,
        useValue: {
          meses: () => of([]),
          pastorais: () => of([]),
          funcoes: () => of([]),
          mensagens: () => of([]),
          anosLiturgicos: () => of([]),
          celebracoes: () => of([]),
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
      provideRouter([]),
      { provide: AuthService, useValue: stub },
    ],
  });
});
afterEach(() => TestBed.resetTestingModule());
it.each([SidebarComponent, DashboardComponent, ConfiguracoesComponent])(
  'oculta ações restritas em $name',
  (component) => {
    const fixture = TestBed.createComponent(component as any);
    fixture.detectChanges();
    const paths = [...fixture.nativeElement.querySelectorAll('a')].map((link: any) =>
      link.getAttribute('href'),
    );
    expect(paths).not.toContain('/homologacao');
    expect(paths).not.toContain('/perfis');
    expect(paths).not.toContain('/missa-ultima-hora');
  },
);
// Perfis de acesso saiu do menu: virou pop-up em Membros.
it.each([ConfiguracoesComponent])('mostra gestão de perfis ao Admin em $name', (component) => {
  stub.currentUser.update((user) => ({ ...user!, perfis: ['ADMINISTRADOR'] }));
  const fixture = TestBed.createComponent(component as any);
  fixture.detectChanges();
  expect(fixture.nativeElement.querySelector('a[href="/perfis"]')).not.toBeNull();
});
