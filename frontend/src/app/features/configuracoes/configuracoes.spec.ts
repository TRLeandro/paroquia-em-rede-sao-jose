import { AuthService } from '../../core/auth/auth.service';
import { authStub } from '../../../testing/auth-stub';
import { provideRouter } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { CALENDARIO_API } from '../../core/services/calendario-api';
import { ToastService } from '../../shared/services/toast.service';
import { ConfiguracoesComponent } from './configuracoes';

describe('ConfiguracoesComponent', () => {
  let fixture: ComponentFixture<ConfiguracoesComponent>;
  let comp: ConfiguracoesComponent;
  let api: Record<string, ReturnType<typeof vi.fn>>;
  const toast = { success: vi.fn(), error: vi.fn() };
  const coroinhas = { id: 1, nome: 'Coroinhas', version: 3, total_membros: 4, total_funcoes: 1 };
  const leitores = { id: 2, nome: 'Leitores', version: 0, total_membros: 0, total_funcoes: 0 };
  const turibulo = {
    id: 9,
    pastoral_id: 1,
    pastoral_nome: 'Coroinhas',
    nome: 'Turíbulo',
    version: 2,
    total_escalacoes: 5,
  };

  const texto = () => (fixture.nativeElement as HTMLElement).textContent ?? '';
  const estabilizar = async () => {
    await new Promise((r) => setTimeout(r, 0));
    fixture.detectChanges();
  };

  beforeEach(async () => {
    toast.success.mockReset();
    toast.error.mockReset();
    api = {
      pastorais: vi.fn(() => of([coroinhas, leitores])),
      funcoes: vi.fn(() => of([turibulo])),
      mensagens: vi.fn(() => of([])),
      anosLiturgicos: vi.fn(() => of([])),
      salvarPastoral: vi.fn(() => of(leitores)),
      excluirPastoral: vi.fn(() => of(null)),
      salvarFuncao: vi.fn(() => of(turibulo)),
      excluirFuncao: vi.fn(() => of(null)),
    };
    await TestBed.configureTestingModule({
      imports: [ConfiguracoesComponent],
      providers: [
        { provide: CALENDARIO_API, useValue: api },
        { provide: ToastService, useValue: toast },
        provideRouter([]),
        { provide: AuthService, useValue: authStub() },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(ConfiguracoesComponent);
    comp = fixture.componentInstance;
    fixture.detectChanges();
    await estabilizar();
  });

  it('lista as pastorais com contagens e as funções agrupadas', () => {
    expect(texto()).toContain('Pastorais e funções');
    expect(texto()).toContain('Coroinhas');
    expect(texto()).toContain('4 membros');
    expect(texto()).toContain('1 função');
    expect(texto()).toContain('Turíbulo');
    expect(texto()).toContain('Leitores');
  });

  it('cadastra uma pastoral e recarrega a lista', async () => {
    comp.abrirNovaPastoral();
    comp.novaPastoral = '  Leitores  ';
    comp.criarPastoral();
    await estabilizar();
    expect(api['salvarPastoral']).toHaveBeenCalledWith({ nome: 'Leitores' });
    expect(api['pastorais']).toHaveBeenCalledTimes(2);
    expect(comp.criandoPastoral()).toBe(false);
    expect(toast.success).toHaveBeenCalledWith('Pastoral cadastrada.');
  });

  it('renomeia enviando a versão lida', async () => {
    comp.editarPastoral(coroinhas);
    comp.editandoPastoralNome = 'Coroinhas e Acólitos';
    comp.salvarPastoral(coroinhas);
    await estabilizar();
    expect(api['salvarPastoral']).toHaveBeenCalledWith(
      { nome: 'Coroinhas e Acólitos', version: 3 },
      1,
    );
    expect(comp.editandoPastoralId()).toBeNull();
  });

  it('em conflito de versão mostra o erro, fecha a edição e recarrega', async () => {
    api['salvarPastoral'].mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 409,
            error: { code: 'conflito_versao', detail: 'Alterado por outra pessoa.' },
          }),
      ),
    );
    comp.editarPastoral(coroinhas);
    comp.editandoPastoralNome = 'Outro nome';
    comp.salvarPastoral(coroinhas);
    await estabilizar();
    expect(toast.error).toHaveBeenCalledWith('Alterado por outra pessoa.');
    expect(comp.editandoPastoralId()).toBeNull();
    expect(api['pastorais']).toHaveBeenCalledTimes(2);
  });

  it('não exclui pastoral com membros e explica o motivo', async () => {
    comp.excluindoPastoral.set(coroinhas);
    fixture.detectChanges();
    expect(texto()).toContain('Não é possível excluir');
    expect(texto()).toContain('4 membros vinculados');
    comp.confirmarExclusaoPastoral();
    await estabilizar();
    expect(api['excluirPastoral']).not.toHaveBeenCalled();
  });

  it('exclui pastoral sem membros', async () => {
    comp.excluindoPastoral.set(leitores);
    fixture.detectChanges();
    expect(texto()).toContain('Excluir esta pastoral?');
    comp.confirmarExclusaoPastoral();
    await estabilizar();
    expect(api['excluirPastoral']).toHaveBeenCalledWith(2);
    expect(comp.excluindoPastoral()).toBeNull();
    expect(toast.success).toHaveBeenCalledWith('Pastoral excluída.');
  });

  it('mostra a recusa do servidor ao excluir (409) e fecha o diálogo', async () => {
    api['excluirPastoral'].mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 409,
            error: { code: 'pastoral_vinculada', detail: 'Possui dados vinculados.' },
          }),
      ),
    );
    comp.excluindoPastoral.set(leitores);
    comp.confirmarExclusaoPastoral();
    await estabilizar();
    expect(toast.error).toHaveBeenCalledWith('Possui dados vinculados.');
    expect(comp.excluindoPastoral()).toBeNull();
  });

  it('avisa que a função usada em escalas preserva o histórico', () => {
    comp.excluindo.set(turibulo);
    fixture.detectChanges();
    expect(texto()).toContain('5 escalas');
    expect(texto()).toContain('continuam');
  });

  it('renomeia função enviando a versão lida', async () => {
    comp.editar(turibulo);
    comp.editandoNome = 'Naveta';
    comp.salvarEdicao(turibulo);
    await estabilizar();
    expect(api['salvarFuncao']).toHaveBeenCalledWith(
      { pastoral_id: 1, nome: 'Naveta', version: 2 },
      9,
    );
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
