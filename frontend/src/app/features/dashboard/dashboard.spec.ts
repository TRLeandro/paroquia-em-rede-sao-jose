import { CALENDARIO_API } from '../../core/services/calendario-api';
import { of } from 'rxjs';
import { authStub } from '../../../testing/auth-stub';
import { AuthService } from '../../core/auth/auth.service';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DashboardComponent } from './dashboard';
import { provideRouter } from '@angular/router';
import { MEMBRO_BACKEND } from '../../core/services/membro.service';

describe('DashboardComponent', () => {
  let component: DashboardComponent;
  let fixture: ComponentFixture<DashboardComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DashboardComponent],
      providers: [
        {
          provide: CALENDARIO_API,
          useValue: {
            meses: () => of([]),
            pastorais: () => of([]),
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
        { provide: MEMBRO_BACKEND, useValue: { listar: () => of([]) } },
        provideRouter([]),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(DashboardComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('mostra o cabeçalho e os painéis operacionais', () => {
    expect(component).toBeTruthy();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).not.toContain('Cadastrar membro');
    expect(compiled.textContent).toContain('Notificações');
    expect(compiled.textContent).toContain('Pastorais');
    expect(compiled.textContent).toContain('Próximas celebrações');
  });
});
