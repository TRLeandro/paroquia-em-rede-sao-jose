import { AuthService } from '../../core/auth/auth.service';
import { authStub } from '../../../testing/auth-stub';
import { provideRouter } from '@angular/router';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { CALENDARIO_API } from '../../core/services/calendario-api';
import { ConfiguracoesComponent } from './configuracoes';

describe('ConfiguracoesComponent', () => {
  let fixture: ComponentFixture<ConfiguracoesComponent>;
  const api = {
    pastorais: () => of([{ id: 1, nome: 'Coroinhas' }]),
    funcoes: () => of([{ id: 9, pastoral_id: 1, pastoral_nome: 'Coroinhas', nome: 'Turíbulo' }]),
    mensagens: () => of([]),
    anosLiturgicos: () =>
      of([
        {
          ano: 2026,
          dias: 365,
          celebracoes: 485,
          dias_com_opcoes: 94,
          importado_em: '2026-11-04T10:12:00-03:00',
        },
      ]),
    previaCalendario: vi.fn(() =>
      of({
        ano: 2027,
        dias: 365,
        celebracoes: 480,
        dias_com_opcoes: 90,
        cores: { VERDE: 150, BRANCO: 200, VERMELHO: 60, ROXO: 68, ROSA: 2 },
        ja_existe: false,
        mantidas: 0,
        eventos: 482,
        ignorados: 2,
      }),
    ),
    importarCalendario: vi.fn(() =>
      of({ ano: 2027, dias: 365, celebracoes: 480, dias_com_opcoes: 90, importado_em: null }),
    ),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ConfiguracoesComponent],
      providers: [
        { provide: CALENDARIO_API, useValue: api },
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

describe('ConfiguracoesComponent: calendário litúrgico', () => {
  it('mostra os anos importados', async () => {
    const fixture = await criar();
    const texto = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(texto).toContain('Calendário litúrgico');
    expect(texto).toContain('2026');
    expect(texto).toContain('94');
  });

  it('mostra a prévia e só importa depois de confirmar', async () => {
    const fixture = await criar();
    const c = fixture.componentInstance;
    c.abrirImportacao();
    const arquivo = new File(['BEGIN:VCALENDAR'], '2027.ics', { type: 'text/calendar' });
    await c.escolherArquivo({ target: { files: [arquivo] } } as unknown as Event);
    fixture.detectChanges();
    expect(c.previaCal()?.ano).toBe(2027);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('2 de 482 eventos');
    expect(apiCal.importarCalendario).not.toHaveBeenCalled();
    await c.confirmarImportacao();
    expect(apiCal.importarCalendario).toHaveBeenCalledWith(arquivo);
    expect(c.importarAberto()).toBe(false);
  });
});

const apiCal = {
  pastorais: () => of([]),
  funcoes: () => of([]),
  mensagens: () => of([]),
  anosLiturgicos: () =>
    of([{ ano: 2026, dias: 365, celebracoes: 485, dias_com_opcoes: 94, importado_em: null }]),
  previaCalendario: vi.fn(() =>
    of({
      ano: 2027,
      dias: 365,
      celebracoes: 480,
      dias_com_opcoes: 90,
      cores: { VERDE: 150, BRANCO: 200, VERMELHO: 60, ROXO: 68, ROSA: 2 },
      ja_existe: false,
      mantidas: 0,
      eventos: 482,
      ignorados: 2,
    }),
  ),
  importarCalendario: vi.fn(() =>
    of({ ano: 2027, dias: 365, celebracoes: 480, dias_com_opcoes: 90, importado_em: null }),
  ),
};

async function criar() {
  TestBed.resetTestingModule();
  await TestBed.configureTestingModule({
    imports: [ConfiguracoesComponent],
    providers: [
      { provide: CALENDARIO_API, useValue: apiCal },
      provideRouter([]),
      { provide: AuthService, useValue: authStub() },
    ],
  }).compileComponents();
  const fixture = TestBed.createComponent(ConfiguracoesComponent);
  fixture.detectChanges();
  await new Promise((r) => setTimeout(r, 0));
  fixture.detectChanges();
  return fixture;
}
