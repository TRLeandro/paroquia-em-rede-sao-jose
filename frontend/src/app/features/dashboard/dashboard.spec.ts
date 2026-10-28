import { MVP_API } from '../../core/services/mvp-api';
import { of } from 'rxjs';
import { authStub } from '../../../testing/auth-stub';
import { AuthService } from '../../core/auth/auth.service';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DashboardComponent } from './dashboard';
import { provideRouter } from '@angular/router';

describe('DashboardComponent', () => {
  let component: DashboardComponent;
  let fixture: ComponentFixture<DashboardComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DashboardComponent],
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
        provideRouter([]),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(DashboardComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should render the page header and module shortcuts', () => {
    expect(component).toBeTruthy();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Santuário Nossa Senhora de Fátima');
    expect(compiled.textContent).toContain('Membros');
    expect(compiled.textContent).toContain('Escalas');
  });
});
