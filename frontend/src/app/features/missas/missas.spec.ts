import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { AuthService } from '../../core/auth/auth.service';
import { authStub } from '../../../testing/auth-stub';
import { CALENDARIO_API } from '../../core/services/calendario-api';
import { MockCalendarioApi } from '../../core/services/mock-calendario-api';
import { MEMBRO_BACKEND } from '../../core/services/membro.service';
import { MissasComponent } from './missas';

describe('Celebrações no formulário de missa', () => {
  it('oferece o domingo na vigília, trava os campos e libera a personalizada', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: authStub('PAROCO') },
        { provide: CALENDARIO_API, useClass: MockCalendarioApi },
        { provide: MEMBRO_BACKEND, useValue: {} },
      ],
    });
    const fixture = TestBed.createComponent(MissasComponent);
    const component = fixture.componentInstance;
    component.year = 2026;
    component.month = 12;
    fixture.detectChanges();
    await vi.waitFor(() => expect(component.celebracoesMes().length).toBeGreaterThan(0));
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    el.querySelector<HTMLButtonElement>('[aria-label="Criar missa dia 12"]')!.click();
    await fixture.whenStable();
    fixture.detectChanges();
    const categoria = el.querySelector<HTMLSelectElement>('#cf-cat')!;
    expect(component.form.categoria).toBe('Missa Dominical');
    expect([...categoria.options].map((o) => o.textContent?.trim())).not.toContain(
      'Vigília Dominical',
    );
    const hora = el.querySelector<HTMLSelectElement>('[aria-label="Hora"]')!;
    const mudarHora = async (valor: string) => {
      hora.value = [...hora.options].find((o) => o.textContent?.trim() === valor)!.value;
      hora.dispatchEvent(new Event('change'));
      await fixture.whenStable();
      fixture.detectChanges();
    };
    await mudarHora('16');
    expect(component.form.categoria).toBe('Missa Semanal');
    expect(component.form.nome).toBe('Nossa Senhora de Guadalupe');
    await mudarHora('17');
    expect(component.form.categoria).toBe('Missa Dominical');
    categoria.value = [...categoria.options].find(
      (o) => o.textContent?.trim() === 'Missa Dominical',
    )!.value;
    categoria.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const titulo = el.querySelector<HTMLInputElement>('#cf-tit')!;
    const cor = el.querySelector<HTMLSelectElement>('#cf-cor')!;
    expect(component.form.categoria).toBe('Missa Dominical');
    expect(component.form.day).toBe(12);
    expect(component.celebracoesDoEditor()[0]?.nome).toBe('Domingo III do Advento');
    expect(component.form.nome).toBe('Domingo III do Advento');
    expect(titulo.value).toBe('Domingo III do Advento');
    expect(component.form.cor_liturgica).toBe('ROSA');
    expect(titulo.readOnly).toBe(true);
    expect(cor.disabled).toBe(true);
    expect(el.querySelector('[aria-label="Celebração do dia"]')!.textContent).not.toContain(
      'Guadalupe',
    );
    categoria.value = [...categoria.options].find(
      (o) => o.textContent?.trim() === 'Missa Semanal',
    )!.value;
    categoria.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    fixture.detectChanges();
    await mudarHora('18');
    expect(component.form.categoria).toBe('Missa Semanal');
    expect(component.form.nome).toBe('Nossa Senhora de Guadalupe');
    const personalizada = [...el.querySelectorAll<HTMLButtonElement>('[role="radio"]')].find((b) =>
      b.textContent?.includes('Personalizada'),
    )!;
    personalizada.click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(titulo.readOnly).toBe(false);
    expect(cor.disabled).toBe(false);
    expect(component.form.celebracao_id).toBeNull();
    component.form.nome = 'Missa personalizada';
    await mudarHora('19');
    expect(component.form.nome).toBe('Missa personalizada');
    expect(component.form.categoria).toBe('Missa Semanal');
    const corPersonalizada = component.form.cor_liturgica;
    const dia = el.querySelector<HTMLSelectElement>('#cf-dia')!;
    dia.value = [...dia.options].find((o) => o.textContent?.trim().startsWith('13 ·'))!.value;
    dia.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    fixture.detectChanges();
    expect(component.form.day).toBe(13);
    expect(component.form.nome).toBe('Missa personalizada');
    expect(component.form.cor_liturgica).toBe(corPersonalizada);
    expect(component.form.celebracao_id).toBeNull();
    expect(titulo.readOnly).toBe(false);
    expect(cor.disabled).toBe(false);
  });
});
