import { provideRouter } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { authMembros } from '../../../testing/membros';
import { isolatedStorage } from '../../../testing/helpers';
import { AuthService } from '../../core/auth/auth.service';
import { CALENDARIO_BACKEND } from '../../core/services/calendario.service';
import { MISSA_BACKEND } from '../../core/services/missa.service';
import { MockCalendarioBackend } from '../../core/services/mock-calendario.backend';
import { CalendarioComponent } from './calendario';
import { GestaoCalendarioComponent } from './gestao-calendario';
import { ConsultaMissasComponent } from './consulta-missas';

describe('CalendarioComponent — integração das seções', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('carrega a consulta sob demanda e preserva o formulário e o mês ao alternar', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-10-25T12:00:00Z'));
    vi.stubGlobal('localStorage', isolatedStorage());
    const listar = vi.fn(() => of([]));
    TestBed.configureTestingModule({
      imports: [CalendarioComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: authMembros(['COORDENADOR']) },
        { provide: CALENDARIO_BACKEND, useExisting: MockCalendarioBackend },
        { provide: MISSA_BACKEND, useValue: { listar } },
      ],
    });
    const fixture = TestBed.createComponent(CalendarioComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(listar).not.toHaveBeenCalled();
    const gestao = fixture.debugElement.query(By.directive(GestaoCalendarioComponent))
      .componentInstance as GestaoCalendarioComponent;
    gestao.alterar('titulo', 'Rascunho preservado');
    const el = fixture.nativeElement as HTMLElement;
    (el.querySelector('[aria-controls="consulta-missas"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(listar).toHaveBeenCalledWith({ data_inicio: '2026-10-01', data_fim: '2026-10-31' });
    expect((el.querySelector('#gestao-calendario') as HTMLElement).hidden).toBe(true);
    const consulta = fixture.debugElement.query(By.directive(ConsultaMissasComponent))
      .componentInstance as ConsultaMissasComponent;
    consulta.mudarMes(1);
    fixture.detectChanges();
    await fixture.whenStable();
    (el.querySelector('[aria-controls="gestao-calendario"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(gestao.form().titulo).toBe('Rascunho preservado');
    expect((el.querySelector('#consulta-missas') as HTMLElement).hidden).toBe(true);
    (el.querySelector('[aria-controls="consulta-missas"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(consulta.mes()).toEqual({ ano: 2026, mes: 11 });
    expect(listar).toHaveBeenCalledTimes(2);
  });
});
