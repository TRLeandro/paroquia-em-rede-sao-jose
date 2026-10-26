import { provideRouter } from '@angular/router';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { Subject } from 'rxjs';
import { vi } from 'vitest';
import { ConsultaMissasComponent } from './consulta-missas';
import { MISSA_BACKEND } from '../../core/services/missa.service';
import { missasMock } from '../../core/services/mock-missa.backend';
import { AuthService } from '../../core/auth/auth.service';
import { FiltroMissas, MissaResumo } from '../../core/models/missa.model';
import { authMembros } from '../../../testing/membros';
import { isolatedStorage } from '../../../testing/helpers';

describe('ConsultaMissasComponent', () => {
  let fixture: ComponentFixture<ConsultaMissasComponent>;
  let pedidos: { filtro: FiltroMissas; resposta: Subject<MissaResumo[]> }[];
  const el = () => fixture.nativeElement as HTMLElement;
  const botao = (texto: string) =>
    [...el().querySelectorAll('button')].find((b) =>
      (b.getAttribute('aria-label') ?? b.textContent ?? '').trim().startsWith(texto),
    ) as HTMLButtonElement;
  function responder(
    i: number,
    missas = missasMock(pedidos[i].filtro.data_inicio, pedidos[i].filtro.data_fim),
  ) {
    pedidos[i].resposta.next(missas);
    pedidos[i].resposta.complete();
    fixture.detectChanges();
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-10-20T12:00:00-03:00'));
    vi.stubGlobal('localStorage', isolatedStorage());
    pedidos = [];
    TestBed.configureTestingModule({
      imports: [ConsultaMissasComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: authMembros(['COORDENADOR']) },
        {
          provide: MISSA_BACKEND,
          useValue: {
            listar: (filtro: FiltroMissas) => {
              const resposta = new Subject<MissaResumo[]>();
              pedidos.push({ filtro, resposta });
              return resposta;
            },
          },
        },
      ],
    });
    fixture = TestBed.createComponent(ConsultaMissasComponent);
    fixture.detectChanges();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('carrega o mês atual e mostra a grade com postos, solenidades e o dia de hoje', () => {
    expect(pedidos[0].filtro).toEqual({ data_inicio: '2026-10-01', data_fim: '2026-10-31' });
    expect(el().textContent).toContain('Carregando missas');
    responder(0);
    expect(el().querySelector('h1')?.textContent).toContain('Calendário de outubro');
    expect(el().textContent).toContain('Outubro 2026');
    expect(el().querySelector('.mcell.today .mcell-d')?.textContent?.trim()).toBe('20');
    const solenes = el().querySelectorAll('.mslot.solene');
    expect(solenes.length).toBe(3);
    expect(solenes[0].getAttribute('aria-label')).toContain('12 de outubro, 10:00');
    expect(solenes[0].querySelector('.mslot-f')?.textContent?.trim()).toBe('6');
    expect(el().querySelectorAll('.mslot.pico').length).toBeGreaterThan(0);
  });

  it('alterna para a lista cronológica e lembra a escolha', () => {
    responder(0);
    botao('Lista').click();
    fixture.detectChanges();
    expect(el().querySelector('.mgrid')).toBeNull();
    const linhas = el().querySelectorAll('.linha');
    expect(linhas.length).toBe(el().querySelectorAll('.semana li').length);
    expect(el().querySelector('.semana-hd')?.textContent).toContain('1–3 out');
    expect(el().textContent).toContain('Solenidade');
    expect(localStorage.getItem('calendario.modo')).toBe('lista');
    expect(pedidos).toHaveLength(1);
  });

  it('mostra as vagas por pastoral da celebração selecionada', () => {
    responder(0);
    (el().querySelector('.mslot.solene') as HTMLButtonElement).click();
    fixture.detectChanges();
    const detalhe = el().querySelector('.detalhe') as HTMLElement;
    expect(detalhe.textContent).toContain('N. Sra. Aparecida');
    expect(detalhe.textContent).toContain('Seg, 12 de outubro · 10:00');
    expect(detalhe.textContent).toMatch(/Coroinhas\s*4/);
    expect(detalhe.textContent).toMatch(/Acólitos\s*2/);
    expect(detalhe.textContent).toMatch(/Total de postos\s*6/);
  });

  it('ignora a resposta de um mês abandonado durante a navegação', () => {
    botao('Próximo mês').click();
    fixture.detectChanges();
    expect(pedidos[1].filtro.data_inicio).toBe('2026-11-01');
    responder(0);
    expect(el().textContent).toContain('Carregando missas');
    responder(1);
    expect(el().textContent).toContain('Novembro 2026');
    expect(el().querySelector('.mslot[aria-label*="de outubro"]')).toBeNull();
    expect(el().textContent).not.toContain('Aparecida');
    expect(botao('Mês atual')).toBeTruthy();
    botao('Mês atual').click();
    fixture.detectChanges();
    expect(pedidos[2].filtro.data_inicio).toBe('2026-10-01');
  });

  it('mostra erro sem dados antigos e permite tentar novamente', () => {
    responder(0);
    botao('Mês anterior').click();
    fixture.detectChanges();
    pedidos[1].resposta.error(new HttpErrorResponse({ status: 500 }));
    fixture.detectChanges();
    expect(el().querySelector('[role="alert"]')?.textContent).toContain(
      'Não foi possível carregar as missas',
    );
    expect(el().querySelector('.mslot')).toBeNull();
    botao('Tentar novamente').click();
    fixture.detectChanges();
    expect(pedidos[2].filtro.data_inicio).toBe('2026-09-01');
    responder(2);
    expect(el().querySelector('[role="alert"]')).toBeNull();
    expect(el().querySelectorAll('.mslot').length).toBeGreaterThan(0);
  });
});
