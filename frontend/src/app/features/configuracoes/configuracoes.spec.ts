import { AuthService } from '../../core/auth/auth.service';
import { authStub, usuarioTeste } from '../../../testing/auth-stub';
import { provideRouter } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { INSTITUICAO_PADRAO } from '../../core/instituicao/instituicao.model';
import { INSTITUICAO_MOCK, InstituicaoService } from '../../core/instituicao/instituicao.service';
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

describe('ConfiguracoesComponent: identidade institucional e comunidades', () => {
  const criarComPermissoes = async (
    codigos: string[],
    opts: { usaComunidadesInicial?: boolean } = {},
  ) => {
    TestBed.resetTestingModule();
    const user = usuarioTeste('COORDENADOR');
    user.permissoes = codigos.map((codigo) => ({
      codigo,
      permitido: true,
      todas_pastorais: false,
      pastorais: codigo === 'pastorais.consultar' ? [1] : [],
    }));
    const stubAuth = authStub('COORDENADOR');
    stubAuth.currentUser.set(user);

    const psj = {
      id: 10,
      nome: 'Paróquia São José',
      sigla: 'PSJ',
      ativa: true,
      version: 1,
    };
    const toastInst = { success: vi.fn(), error: vi.fn() };
    const instMock = {
      obterPublico: vi.fn(() =>
        of({ ...INSTITUICAO_PADRAO, usa_comunidades: !!opts.usaComunidadesInicial }),
      ),
      obterAdmin: vi.fn(() =>
        of({ ...INSTITUICAO_PADRAO, usa_comunidades: !!opts.usaComunidadesInicial, version: 2 }),
      ),
      salvarAdmin: vi.fn((payload) =>
        of({ ...INSTITUICAO_PADRAO, ...payload, version: (payload.version ?? 0) + 1 }),
      ),
      restaurarPadrao: vi.fn(() => of({ ...INSTITUICAO_PADRAO, version: 3 })),
      enviarLogo: vi.fn(() =>
        of({
          ...INSTITUICAO_PADRAO,
          tem_logo: true,
          logo_url: '/api/publico/instituicao/logo/?v=1',
          version: 4,
        }),
      ),
      removerLogo: vi.fn(() =>
        of({ ...INSTITUICAO_PADRAO, tem_logo: false, logo_url: '', version: 5 }),
      ),
    };
    const apiInst = {
      pastorais: vi.fn(() =>
        of([{ id: 1, nome: 'Coroinhas', version: 0, total_membros: 0, total_funcoes: 0 }]),
      ),
      funcoes: vi.fn(() => of([])),
      mensagens: vi.fn(() => of([])),
      anosLiturgicos: vi.fn(() => of([])),
      comunidades: vi.fn(() => of([psj])),
      salvarComunidade: vi.fn((body) => of({ ...psj, ...body, version: (body.version ?? 0) + 1 })),
      excluirComunidade: vi.fn(() => of(null)),
      salvarPastoral: vi.fn(() => of({ id: 1, nome: 'Coroinhas', version: 1 })),
    };

    await TestBed.configureTestingModule({
      imports: [ConfiguracoesComponent],
      providers: [
        { provide: CALENDARIO_API, useValue: apiInst },
        { provide: ToastService, useValue: toastInst },
        { provide: INSTITUICAO_MOCK, useValue: instMock },
        provideRouter([]),
        { provide: AuthService, useValue: stubAuth },
      ],
    }).compileComponents();

    const instSvc = TestBed.inject(InstituicaoService);
    await instSvc.carregar();
    const fixture = TestBed.createComponent(ConfiguracoesComponent);
    fixture.detectChanges();
    await new Promise((r) => setTimeout(r, 0));
    fixture.detectChanges();
    return { fixture, comp: fixture.componentInstance, instMock, apiInst, toastInst, instSvc, psj };
  };

  it('oculta seções sem permissão e exibe apenas leitura quando só possui consulta', async () => {
    const sem = await criarComPermissoes(['pastorais.consultar']);
    const htmlSem = sem.fixture.nativeElement as HTMLElement;
    expect(htmlSem.querySelector('[data-section="identidade-institucional"]')).toBeNull();
    expect(htmlSem.querySelector('[data-section="comunidades-capelas"]')).toBeNull();

    const leitura = await criarComPermissoes(['instituicao.consultar', 'comunidades.consultar']);
    const htmlLeitura = leitura.fixture.nativeElement as HTMLElement;
    expect(htmlLeitura.querySelector('[data-section="identidade-institucional"]')).not.toBeNull();
    expect(htmlLeitura.querySelector('[data-section="comunidades-capelas"]')).not.toBeNull();
    expect(htmlLeitura.textContent).toContain('Paróquia São José');
    expect(
      htmlLeitura.querySelector('[data-section="identidade-institucional"] .panel-ft'),
    ).toBeNull();
    const btnNova = htmlLeitura.querySelector(
      '[data-section="comunidades-capelas"] button',
    ) as HTMLButtonElement | null;
    expect(btnNova?.hidden).toBe(true);
  });

  it('valida contraste WCAG AA, salva identidade com version e trata conflito 409', async () => {
    const { fixture, comp, instMock, toastInst } = await criarComPermissoes([
      'instituicao.consultar',
      'instituicao.editar',
    ]);

    // Cor sem contraste mínimo 4.5:1 invalida salvamento
    comp.atualizarCampoInst('cor_primaria', '#888888');
    fixture.detectChanges();
    expect(comp.contrasteInfo().passa).toBe(false);
    expect(comp.identidadeValida()).toBe(false);
    await comp.salvarIdentidade();
    expect(instMock.salvarAdmin).not.toHaveBeenCalled();

    // Cor e modelo válidos salvam enviando version lida
    comp.selecionarCor('#1B4332');
    comp.atualizarCampoInst('sistema_nome', 'Escala Matriz');
    comp.atualizarCampoInst('pdf_modelo', 'grade_pastorais');
    await comp.salvarIdentidade();
    expect(instMock.salvarAdmin).toHaveBeenCalledWith(
      expect.objectContaining({
        sistema_nome: 'Escala Matriz',
        cor_primaria: '#1B4332',
        pdf_modelo: 'grade_pastorais',
        version: 2,
      }),
    );
    expect(toastInst.success).toHaveBeenCalledWith('Identidade institucional salva.');

    // Conflito 409 recarrega configuração atual do servidor
    instMock.salvarAdmin.mockReturnValueOnce(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 409,
            error: { code: 'conflito_versao', detail: 'Registro desatualizado.' },
          }),
      ),
    );
    comp.atualizarCampoInst('sistema_nome', 'Outra');
    await comp.salvarIdentidade();
    expect(toastInst.error).toHaveBeenCalledWith('Registro desatualizado.');
    expect(instMock.obterAdmin).toHaveBeenCalledTimes(2);
  });

  it('gerencia upload/remoção de logo, restauração padrão e comunidades (inclui 409 comunidade_em_uso)', async () => {
    const { comp, instMock, apiInst, toastInst, psj } = await criarComPermissoes([
      'instituicao.consultar',
      'instituicao.editar',
      'comunidades.consultar',
      'comunidades.cadastrar',
      'comunidades.editar',
      'comunidades.excluir',
    ]);

    // Upload inválido (SVG) é bloqueado antes de chamar API
    const svg = new File(['<svg/>'], 'logo.svg', { type: 'image/svg+xml' });
    await comp.escolherLogo({ target: { files: [svg], value: 'x' } } as unknown as Event);
    expect(comp.erroLogo()).toContain('PNG, JPG ou WebP');
    expect(instMock.enviarLogo).not.toHaveBeenCalled();

    // Upload PNG válido
    const png = new File([new Uint8Array([137, 80, 78, 71])], 'logo.png', { type: 'image/png' });
    await comp.escolherLogo({ target: { files: [png], value: 'x' } } as unknown as Event);
    expect(instMock.enviarLogo).toHaveBeenCalledWith(png);

    // Remoção de logo e restauração padrão
    await comp.confirmarRemocaoLogo();
    expect(instMock.removerLogo).toHaveBeenCalledTimes(1);
    await comp.confirmarRestauracao();
    expect(instMock.restaurarPadrao).toHaveBeenCalledTimes(1);

    // Comunidades: cadastrar normaliza sigla em maiúsculas
    comp.abrirNovaComunidade();
    comp.comunidadeNome = 'Capela Nossa Senhora';
    comp.comunidadeSigla = ' cns ';
    comp.salvarComunidade();
    await new Promise((r) => setTimeout(r, 0));
    expect(apiInst.salvarComunidade).toHaveBeenCalledWith(
      { nome: 'Capela Nossa Senhora', sigla: 'CNS', ativa: true },
      undefined,
    );

    // Exclusão com 409 comunidade_em_uso orienta desativação
    apiInst.excluirComunidade.mockReturnValueOnce(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 409,
            error: {
              code: 'comunidade_em_uso',
              detail: 'Comunidade vinculada a missas. Desative-a.',
            },
          }),
      ),
    );
    comp.excluindoComunidade.set(psj);
    comp.confirmarExclusaoComunidade();
    await new Promise((r) => setTimeout(r, 0));
    expect(toastInst.error).toHaveBeenCalledWith('Comunidade vinculada a missas. Desative-a.');
    expect(comp.excluindoComunidade()).toBeNull();
  });

  it('não sobrescreve usaComunidades para false quando usuário sem comunidades.consultar edita pastoral', async () => {
    const { comp, instSvc } = await criarComPermissoes(
      ['pastorais.consultar', 'pastorais.editar'],
      {
        usaComunidadesInicial: true,
      },
    );
    expect(instSvc.usaComunidades()).toBe(true);
    comp.editarPastoral({ id: 1, nome: 'Coroinhas', version: 0 });
    comp.editandoPastoralNome = 'Coroinhas da Matriz';
    comp.salvarPastoral({ id: 1, nome: 'Coroinhas', version: 0 });
    await new Promise((r) => setTimeout(r, 0));
    expect(instSvc.usaComunidades()).toBe(true);
  });
});
