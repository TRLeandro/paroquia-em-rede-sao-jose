import { AuthService } from '../../core/auth/auth.service';
import { authStub } from '../../../testing/auth-stub';
import { provideRouter } from '@angular/router';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { MVP_API } from '../../core/services/mvp-api';
import { ConfiguracoesComponent } from './configuracoes';

describe('ConfiguracoesComponent', () => {
  let fixture: ComponentFixture<ConfiguracoesComponent>;
  const api = {
    pastorais: () => of([{ id: 1, nome: 'Coroinhas' }]),
    funcoes: () => of([{ id: 9, pastoral_id: 1, pastoral_nome: 'Coroinhas', nome: 'Turíbulo' }]),
    mensagens: () => of([]),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ConfiguracoesComponent],
      providers: [
        { provide: MVP_API, useValue: api },
        provideRouter([]),
        { provide: AuthService, useValue: authStub() },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(ConfiguracoesComponent);
    fixture.detectChanges();
    await new Promise((r) => setTimeout(r, 0));
    fixture.detectChanges();
  });

  it('lista as funções agrupadas por pastoral', () => {
    const texto = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(texto).toContain('Funções nas missas');
    expect(texto).toContain('Coroinhas');
    expect(texto).toContain('Turíbulo');
  });
});
