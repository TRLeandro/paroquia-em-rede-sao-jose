import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { Disponibilidade } from '../../core/models/calendario.model';
import { CALENDARIO_API, CalendarioApi } from '../../core/services/calendario-api';
import { DisponibilidadeComponent } from './disponibilidade';

function criarDisponibilidade(overrides: Partial<Disponibilidade> = {}): Disponibilidade {
  return {
    membro_nome: 'Lucas Oliveira',
    pastoral_nome: 'Coroinhas',
    ano: 2026,
    mes: 10,
    fim_coleta: '2026-10-31T23:59:00-03:00',
    missas: [
      {
        id: 1,
        nome: 'Missa Dominical',
        data: '2026-10-04T08:00:00-03:00',
        tipo_missa: 'DOMINICAL',
      },
      {
        id: 2,
        nome: 'Missa Dominical Noite',
        data: '2026-10-04T19:00:00-03:00',
        tipo_missa: 'DOMINICAL',
      },
      {
        id: 3,
        nome: 'Missa Dominical',
        data: '2026-10-11T08:00:00-03:00',
        tipo_missa: 'DOMINICAL',
      },
    ],
    selecionadas: [],
    ...overrides,
  };
}

describe('DisponibilidadeComponent', () => {
  let component: DisponibilidadeComponent;
  let fixture: ComponentFixture<DisponibilidadeComponent>;
  let apiMock: Pick<CalendarioApi, 'disponibilidade' | 'responder'>;
  let baseData: Disponibilidade;

  beforeEach(async () => {
    baseData = criarDisponibilidade();
    apiMock = {
      disponibilidade: vi.fn(() => of(structuredClone(baseData))),
      responder: vi.fn((_token: string, missas: number[]) =>
        of({ ...structuredClone(baseData), selecionadas: [...missas] }),
      ),
    };

    await TestBed.configureTestingModule({
      imports: [DisponibilidadeComponent],
      providers: [
        { provide: CALENDARIO_API, useValue: apiMock },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { paramMap: convertToParamMap({ token: 'tok-teste' }) },
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(DisponibilidadeComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  });

  function dayButton(day: number): HTMLButtonElement | null {
    return (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
      `button.cal-d[aria-label^="Dia ${day} de "]`,
    );
  }

  function checkboxRow(idLabel: string): HTMLButtonElement | null {
    const rows = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>(
        'button[role="checkbox"]',
      ),
    );
    return rows.find((el) => el.getAttribute('aria-label')?.includes(idLabel)) ?? null;
  }

  it('renderiza dias com missa como botões acessíveis e dias sem missa como divs não interativas', () => {
    const el = fixture.nativeElement as HTMLElement;
    expect(dayButton(4)).toBeTruthy();
    expect(dayButton(11)).toBeTruthy();
    expect(dayButton(5)).toBeNull();
    expect(el.querySelectorAll('button.cal-d').length).toBe(2);
    expect(el.querySelector('.cal-d.none')).toBeTruthy();
  });

  it('alterna seleção direto em dia com uma missa e sincroniza com a lista e a contagem', () => {
    const btn11 = dayButton(11)!;
    expect(btn11.getAttribute('aria-pressed')).toBe('false');
    expect(btn11.classList.contains('free')).toBe(true);

    btn11.click();
    fixture.detectChanges();

    expect(component.selected()).toEqual([3]);
    expect(btn11.getAttribute('aria-pressed')).toBe('true');
    expect(btn11.classList.contains('picked')).toBe(true);
    expect(checkboxRow('11/10 08:00')?.getAttribute('aria-checked')).toBe('true');
    expect(
      (fixture.nativeElement as HTMLElement)
        .querySelector('.dp-cal-hd .badge')
        ?.textContent?.trim(),
    ).toBe('1 marcada');

    btn11.click();
    fixture.detectChanges();

    expect(component.selected()).toEqual([]);
    expect(btn11.getAttribute('aria-pressed')).toBe('false');
    expect(btn11.classList.contains('free')).toBe(true);
    expect(checkboxRow('11/10 08:00')?.getAttribute('aria-checked')).toBe('false');
  });

  it('limpa o estado saved ao clicar em um dia e ignora cliques durante busy()', () => {
    component.saved.set(true);
    dayButton(11)!.click();
    fixture.detectChanges();
    expect(component.saved()).toBe(false);
    expect(component.selected()).toEqual([3]);

    component.busy.set(true);
    fixture.detectChanges();
    expect(dayButton(11)!.disabled).toBe(true);
    expect(dayButton(4)!.disabled).toBe(true);

    component.onCalendarDayClick(11);
    component.onCalendarDayClick(4);
    expect(component.selected()).toEqual([3]);
    expect(component.activeCalendarDay()).toBeNull();
  });

  it('abre seletor inline em dia com múltiplas missas, permite seleção parcial e Marcar/Desmarcar todas', () => {
    const el = fixture.nativeElement as HTMLElement;
    const btn4 = dayButton(4)!;
    expect(btn4.getAttribute('aria-expanded')).toBe('false');
    expect(el.querySelector('#dp-day-picker')).toBeNull();

    btn4.click();
    fixture.detectChanges();

    expect(btn4.getAttribute('aria-expanded')).toBe('true');
    expect(btn4.classList.contains('open')).toBe(true);
    expect(component.selected()).toEqual([]);
    const picker = el.querySelector('#dp-day-picker')!;
    expect(picker).toBeTruthy();

    const opts = Array.from(picker.querySelectorAll<HTMLButtonElement>('button.dp-day-opt'));
    expect(opts.length).toBe(2);

    opts[1].click();
    fixture.detectChanges();

    expect(component.selected()).toEqual([2]);
    expect(btn4.classList.contains('partial')).toBe(true);
    expect(opts[1].getAttribute('aria-pressed')).toBe('true');
    expect(checkboxRow('04/10 19:00')?.getAttribute('aria-checked')).toBe('true');
    expect(checkboxRow('04/10 08:00')?.getAttribute('aria-checked')).toBe('false');

    const toggleAllBtn = picker.querySelector<HTMLButtonElement>('button.dp-day-picker-all')!;
    expect(toggleAllBtn.textContent?.trim()).toBe('Marcar todas');
    toggleAllBtn.click();
    fixture.detectChanges();

    expect(component.selected().sort((a, b) => a - b)).toEqual([1, 2]);
    expect(btn4.classList.contains('picked')).toBe(true);
    expect(toggleAllBtn.textContent?.trim()).toBe('Desmarcar todas');

    toggleAllBtn.click();
    fixture.detectChanges();

    expect(component.selected()).toEqual([]);
    expect(btn4.classList.contains('free')).toBe(true);
  });

  it('fecha o seletor inline por botão fechar, clique repetido, Escape e ao clicar em dia único', () => {
    const el = fixture.nativeElement as HTMLElement;
    const btn4 = dayButton(4)!;

    btn4.click();
    fixture.detectChanges();
    expect(el.querySelector('#dp-day-picker')).toBeTruthy();

    el.querySelector<HTMLButtonElement>('button.dp-day-picker-close')!.click();
    fixture.detectChanges();
    expect(el.querySelector('#dp-day-picker')).toBeNull();

    btn4.click();
    fixture.detectChanges();
    expect(el.querySelector('#dp-day-picker')).toBeTruthy();

    btn4.click();
    fixture.detectChanges();
    expect(el.querySelector('#dp-day-picker')).toBeNull();

    btn4.click();
    fixture.detectChanges();
    el.querySelector('section.dp-cal')!.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    );
    fixture.detectChanges();
    expect(el.querySelector('#dp-day-picker')).toBeNull();

    btn4.click();
    fixture.detectChanges();
    dayButton(11)!.click();
    fixture.detectChanges();
    expect(el.querySelector('#dp-day-picker')).toBeNull();
    expect(component.selected()).toEqual([3]);
  });

  it('envia para a API exatamente os IDs selecionados pelo calendário', async () => {
    dayButton(11)!.click();
    dayButton(4)!.click();
    fixture.detectChanges();

    const opts = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>(
        '#dp-day-picker button.dp-day-opt',
      ),
    );
    opts[1].click();
    fixture.detectChanges();

    await component.save();
    fixture.detectChanges();

    expect(apiMock.responder).toHaveBeenCalledWith('tok-teste', [3, 2]);
    expect(component.saved()).toBe(true);
  });
});
