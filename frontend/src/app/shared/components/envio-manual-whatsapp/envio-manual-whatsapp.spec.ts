import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Observable, of, Subject, throwError } from 'rxjs';
import { AuthUser } from '../../../core/auth/auth.models';
import { AuthService } from '../../../core/auth/auth.service';
import {
  EscalaMes,
  LinkColetaItem,
  LinkLgpdItem,
  LinksColetaResponse,
} from '../../../core/models/calendario.model';
import { CALENDARIO_API } from '../../../core/services/calendario-api';
import { ToastService } from '../../services/toast.service';
import { EnvioManualWhatsappComponent } from './envio-manual-whatsapp';

const MES_EM_COLETA: EscalaMes = {
  id: 42,
  ano: 2027,
  mes: 1,
  status_calendario: 'HOMOLOGADO',
  status_escala: 'EM_COLETA',
  inicio_coleta: '2026-12-20T09:00:00-03:00',
  fim_coleta: '2026-12-31T18:00:00-03:00',
};

const MES_RASCUNHO: EscalaMes = {
  ...MES_EM_COLETA,
  id: 43,
  status_escala: 'RASCUNHO',
};

function criarUsuario(codigos: string[], raiz = false): AuthUser {
  return {
    id: 1,
    nome_completo: 'Coordenação Teste',
    email: 'coord@example.test',
    raiz,
    conta_ativa: true,
    whatsapp_modo: 'manual',
    permissoes: codigos.map((codigo) => ({
      codigo,
      permitido: true,
      todas_pastorais: true,
      pastorais: [],
    })),
  };
}

const ITENS_COLETA: LinkColetaItem[] = [
  {
    membro_id: 101,
    nome: 'Lucas Henrique Dias',
    pastoral_id: 1,
    pastoral_nome: 'Coroinhas',
    menor: true,
    destinatario_nome: 'Marcos Dias',
    destinatario_telefone: '63900000101',
    para_responsavel: true,
    sem_telefone: false,
    respondeu: false,
    link: 'https://exemplo.test/d/token-coleta-101',
    mensagem:
      'Paróquia em Rede: olá, Lucas Henrique Dias! Link: https://exemplo.test/d/token-coleta-101',
    wa_url:
      'https://wa.me/5563900000101?text=Paroquia%20em%20Rede%3A%20https%3A%2F%2Fexemplo.test%2Fd%2Ftoken-coleta-101',
  },
  {
    membro_id: 102,
    nome: 'Mariana Oliveira',
    pastoral_id: 2,
    pastoral_nome: 'Acólitos',
    menor: false,
    destinatario_nome: 'Mariana Oliveira',
    destinatario_telefone: '',
    para_responsavel: false,
    sem_telefone: true,
    respondeu: false,
    link: 'https://exemplo.test/d/token-coleta-102',
    mensagem:
      'Paróquia em Rede: olá, Mariana Oliveira! Link: https://exemplo.test/d/token-coleta-102',
    wa_url: '',
  },
  {
    membro_id: 103,
    nome: 'Ana Clara Souza',
    pastoral_id: 2,
    pastoral_nome: 'Acólitos',
    menor: false,
    destinatario_nome: 'Ana Clara Souza',
    destinatario_telefone: '63900000103',
    para_responsavel: false,
    sem_telefone: false,
    respondeu: true,
    link: 'https://exemplo.test/d/token-coleta-103',
    mensagem:
      'Paróquia em Rede: olá, Ana Clara Souza! Link: https://exemplo.test/d/token-coleta-103',
    wa_url:
      'https://wa.me/5563900000103?text=Paroquia%20em%20Rede%3A%20https%3A%2F%2Fexemplo.test%2Fd%2Ftoken-coleta-103',
  },
];

const RESPOSTA_COLETA: LinksColetaResponse = {
  escala_mes_id: 42,
  ano: 2027,
  mes: 1,
  fim_coleta: '2026-12-31T18:00:00-03:00',
  membros: ITENS_COLETA,
};

const ITENS_LGPD: LinkLgpdItem[] = [
  {
    membro_id: 201,
    nome: 'Davi Mendes',
    pastoral_id: 1,
    pastoral_nome: 'Coroinhas',
    menor: true,
    destinatario_nome: 'Juliana Mendes',
    destinatario_telefone: '63900000201',
    para_responsavel: true,
    sem_telefone: false,
    link: 'https://exemplo.test/l/token-lgpd-201',
    mensagem:
      'Paróquia em Rede: termo LGPD para Davi Mendes: https://exemplo.test/l/token-lgpd-201',
    wa_url:
      'https://wa.me/5563900000201?text=Paroquia%20em%20Rede%3A%20https%3A%2F%2Fexemplo.test%2Fl%2Ftoken-lgpd-201',
  },
];

describe('EnvioManualWhatsappComponent', () => {
  let fixture: ComponentFixture<EnvioManualWhatsappComponent>;
  let component: EnvioManualWhatsappComponent;
  let currentUser: ReturnType<typeof signal<AuthUser | null>>;
  let apiMock: {
    linksColeta: ReturnType<typeof vi.fn>;
    linksLgpd: ReturnType<typeof vi.fn>;
  };

  function setup(options?: {
    user?: AuthUser;
    mes?: EscalaMes | null;
    mesLabel?: string;
    abaInicial?: 'coleta' | 'lgpd' | 'pdf' | null;
    pastoralInicial?: number | undefined;
    usaComunidades?: boolean;
    comunidades?: { id: number; nome: string; sigla: string }[];
    linksColetaFn?: () => Observable<LinksColetaResponse>;
    linksLgpdFn?: () => Observable<LinkLgpdItem[]>;
  }) {
    currentUser = signal<AuthUser | null>(
      options?.user ??
        criarUsuario(['disponibilidades.consultar', 'lgpd.reenviar', 'escalas.exportar_pdf']),
    );
    apiMock = {
      linksColeta: vi.fn(options?.linksColetaFn ?? (() => of(RESPOSTA_COLETA))),
      linksLgpd: vi.fn(options?.linksLgpdFn ?? (() => of(ITENS_LGPD))),
    };

    TestBed.configureTestingModule({
      imports: [EnvioManualWhatsappComponent],
      providers: [
        { provide: AuthService, useValue: { currentUser } },
        { provide: CALENDARIO_API, useValue: apiMock },
      ],
    });

    fixture = TestBed.createComponent(EnvioManualWhatsappComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('mes', options?.mes !== undefined ? options.mes : MES_EM_COLETA);
    fixture.componentRef.setInput('mesLabel', options?.mesLabel ?? 'janeiro de 2027');
    if (options?.abaInicial !== undefined) {
      fixture.componentRef.setInput('abaInicial', options.abaInicial);
    }
    if (options?.pastoralInicial !== undefined) {
      fixture.componentRef.setInput('pastoralInicial', options.pastoralInicial);
    }
    if (options?.usaComunidades !== undefined) {
      fixture.componentRef.setInput('usaComunidades', options.usaComunidades);
    }
    if (options?.comunidades !== undefined) {
      fixture.componentRef.setInput('comunidades', options.comunidades);
    }
    fixture.detectChanges();
  }

  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('renderiza apenas as abas permitidas pelas permissões e status do mês', () => {
    setup({
      user: criarUsuario(['lgpd.reenviar', 'escalas.exportar_pdf']),
      mes: MES_RASCUNHO,
      abaInicial: 'coleta',
    });

    const tabs = Array.from(
      fixture.nativeElement.querySelectorAll('[role="tab"]') as NodeListOf<HTMLButtonElement>,
    ).map((el) => el.textContent?.trim() ?? '');

    expect(tabs.some((t) => t.includes('Coleta de disponibilidade'))).toBe(false);
    expect(tabs.some((t) => t.includes('Termo LGPD pendente'))).toBe(true);
    expect(tabs.some((t) => t.includes('Escala publicada (PDF)'))).toBe(true);
    expect(component.abaAtiva()).toBe('lgpd');
    expect(apiMock.linksLgpd).toHaveBeenCalledTimes(1);
    expect(apiMock.linksColeta).not.toHaveBeenCalled();
  });

  it('filtra por busca sem acento, pastoral e chips de situação', () => {
    setup();
    const el: HTMLElement = fixture.nativeElement;

    const search = el.querySelector('input[type="search"]') as HTMLInputElement;
    expect(search).toBeTruthy();

    search.value = 'acolitos';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(el.querySelectorAll('.emw-row')).toHaveLength(2);

    search.value = 'marcos';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(el.querySelectorAll('.emw-row')).toHaveLength(1);
    expect(el.textContent).toContain('Lucas Henrique Dias');

    search.value = '';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const pastoralSelect = el.querySelector(
      'select[aria-label="Filtrar por pastoral"]',
    ) as HTMLSelectElement;
    expect(pastoralSelect).toBeTruthy();
    pastoralSelect.value = '2';
    pastoralSelect.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(el.querySelectorAll('.emw-row')).toHaveLength(2);

    const chipRespondeu = Array.from(el.querySelectorAll('.emw-chip')).find((b) =>
      b.textContent?.includes('Respondeu'),
    ) as HTMLButtonElement;
    chipRespondeu.click();
    fixture.detectChanges();
    expect(el.querySelectorAll('.emw-row')).toHaveLength(1);
    expect(el.textContent).toContain('Ana Clara Souza');
  });

  it('oculta select de pastoral quando há apenas uma pastoral nos itens', () => {
    setup({ abaInicial: 'lgpd' });
    const pastoralSelect = fixture.nativeElement.querySelector(
      'select[aria-label="Filtrar por pastoral"]',
    );
    expect(pastoralSelect).toBeNull();
  });

  it('abre wa.me com noopener,noreferrer, marca Link enviado e salva apenas IDs inteiros no localStorage', () => {
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
    setup();
    const toastSpy = vi.spyOn(TestBed.inject(ToastService), 'success');

    const waBtn = fixture.nativeElement.querySelector(
      'button[aria-label="Abrir WhatsApp para Lucas Henrique Dias"]',
    ) as HTMLButtonElement;
    waBtn.click();
    fixture.detectChanges();

    expect(openSpy).toHaveBeenCalledWith(ITENS_COLETA[0].wa_url, '_blank', 'noopener,noreferrer');
    expect(toastSpy).toHaveBeenCalled();

    const raw = localStorage.getItem('paroquia:envio-manual:coleta:42');
    expect(raw).toBe('[101]');
    expect(raw).not.toContain('token');
    expect(raw).not.toContain('63900000101');
    expect(raw).not.toContain('Lucas');
    expect(raw).not.toContain('Marcos');

    const row = fixture.nativeElement.querySelectorAll('.emw-row')[0];
    expect(row.textContent).toContain('Link enviado');
  });

  it('desabilita WhatsApp, mantém Copiar ativo e exibe aviso claro para item sem telefone', () => {
    setup();
    const el: HTMLElement = fixture.nativeElement;

    const rowMariana = el.querySelectorAll('.emw-row')[1] as HTMLElement;
    const waRowBtn = rowMariana.querySelector('[data-action="wa"]') as HTMLButtonElement;
    const copyRowBtn = rowMariana.querySelector('[data-action="copy"]') as HTMLButtonElement;
    expect(waRowBtn.disabled).toBe(true);
    expect(copyRowBtn.disabled).toBe(false);
    expect(rowMariana.textContent).toContain('Sem telefone');

    rowMariana.click();
    fixture.detectChanges();

    const preview = el.querySelector('.emw-preview-pane') as HTMLElement;
    const previewWaBtn = preview.querySelector('[data-action="preview-wa"]') as HTMLButtonElement;
    const previewCopyBtn = preview.querySelector(
      '[data-action="preview-copy"]',
    ) as HTMLButtonElement;
    expect(previewWaBtn.disabled).toBe(true);
    expect(previewCopyBtn.disabled).toBe(false);
    expect(preview.textContent).toContain('Sem telefone');
  });

  it('exibe erro HTTP com botão Tentar novamente sem fallback para mock', () => {
    setup();
    apiMock.linksColeta.mockReturnValueOnce(
      throwError(() => ({ status: 503, error: { detail: 'Serviço indisponível.' } })),
    );
    component.carregarColeta();
    fixture.detectChanges();

    const alert = fixture.nativeElement.querySelector('[role="alert"]') as HTMLElement;
    expect(alert).toBeTruthy();
    expect(alert.textContent).toContain('Serviço indisponível.');
    expect(fixture.nativeElement.querySelectorAll('.emw-row')).toHaveLength(0);

    apiMock.linksColeta.mockReturnValueOnce(of(RESPOSTA_COLETA));
    const retryBtn = alert.querySelector('button') as HTMLButtonElement;
    retryBtn.click();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeNull();
    expect(fixture.nativeElement.querySelectorAll('.emw-row')).toHaveLength(3);
  });

  it('emite baixarPdf com comunidadeId selecionado na aba Escala publicada (PDF)', () => {
    setup({
      abaInicial: 'pdf',
      usaComunidades: true,
      comunidades: [
        { id: 10, nome: 'Matriz', sigla: 'MTZ' },
        { id: 20, nome: 'Capela São José', sigla: 'CSJ' },
      ],
    });
    const emitSpy = vi.spyOn(component.baixarPdf, 'emit');
    const el: HTMLElement = fixture.nativeElement;

    const btnBaixar = el.querySelector('[data-action="download-pdf"]') as HTMLButtonElement;
    btnBaixar.click();
    expect(emitSpy).toHaveBeenLastCalledWith(undefined);

    const select = el.querySelector('#emw-comunidade-select') as HTMLSelectElement;
    select.value = '20';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    btnBaixar.click();
    expect(emitSpy).toHaveBeenLastCalledWith(20);
  });

  it('não contém travessão no texto renderizado em nenhuma aba', () => {
    setup({
      usaComunidades: true,
      comunidades: [{ id: 10, nome: 'Matriz', sigla: 'MTZ' }],
    });
    expect(fixture.nativeElement.textContent).not.toContain('\u2014');

    component.selecionarAba('lgpd');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('\u2014');

    component.selecionarAba('pdf');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('\u2014');
  });

  it('alterna nota explicativa no botão de informações e emite fechado ao clicar em fechar', () => {
    setup();
    const fechadoSpy = vi.spyOn(component.fechado, 'emit');
    const el: HTMLElement = fixture.nativeElement;

    const infoBtn = el.querySelector('[data-action="toggle-help"]') as HTMLButtonElement;
    expect(el.querySelector('#emw-help-note')).toBeNull();
    infoBtn.click();
    fixture.detectChanges();
    expect(el.querySelector('#emw-help-note')).toBeTruthy();

    const closeBtn = el.querySelector('button[aria-label="Fechar diálogo"]') as HTMLButtonElement;
    closeBtn.click();
    expect(fechadoSpy).toHaveBeenCalledTimes(1);
  });

  it('sanitiza lixo do localStorage e persiste apenas IDs inteiros na aba LGPD', () => {
    localStorage.setItem(
      'paroquia:envio-manual:lgpd',
      JSON.stringify(['token-invalido', -5, 12.3, '201', { nome: 'Davi' }, 999]),
    );
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
    setup({ abaInicial: 'lgpd' });

    const waBtn = fixture.nativeElement.querySelector(
      'button[aria-label="Abrir WhatsApp para Davi Mendes"]',
    ) as HTMLButtonElement;
    waBtn.click();
    fixture.detectChanges();

    expect(openSpy).toHaveBeenCalledWith(ITENS_LGPD[0].wa_url, '_blank', 'noopener,noreferrer');
    const saved = localStorage.getItem('paroquia:envio-manual:lgpd');
    expect(saved).toBe('[999,201]');
    expect(saved).not.toContain('token');
    expect(saved).not.toContain('Davi');
  });

  it('considera pastoralInicial ao filtrar abas disponíveis', () => {
    const userRestrito: AuthUser = {
      id: 2,
      nome_completo: 'Coord Pastoral 1',
      email: 'coord1@example.test',
      raiz: false,
      conta_ativa: true,
      whatsapp_modo: 'manual',
      permissoes: [
        {
          codigo: 'disponibilidades.consultar',
          permitido: true,
          todas_pastorais: false,
          pastorais: [1],
        },
        {
          codigo: 'lgpd.reenviar',
          permitido: true,
          todas_pastorais: false,
          pastorais: [2],
        },
      ],
    };
    setup({ user: userRestrito, pastoralInicial: 1 });
    expect(component.abasDisponiveis().map((a) => a.id)).toEqual(['coleta']);
  });

  it('oculta contadores de aba enquanto carrega ou quando há erro e permite retry ao trocar de aba', () => {
    const pending = new Subject<LinksColetaResponse>();
    setup({ linksColetaFn: () => pending.asObservable() });

    expect(component.contadorColeta()).toBeNull();
    expect(fixture.nativeElement.querySelector('.emw-tab-cnt')).toBeNull();

    pending.error({ status: 503, error: { detail: 'Erro temporário.' } });
    fixture.detectChanges();
    expect(component.contadorColeta()).toBeNull();
    expect(fixture.nativeElement.querySelector('#emw-tab-coleta .emw-tab-cnt')).toBeNull();

    apiMock.linksColeta.mockReturnValueOnce(of(RESPOSTA_COLETA));
    component.selecionarAba('lgpd');
    fixture.detectChanges();
    component.selecionarAba('coleta');
    fixture.detectChanges();

    expect(apiMock.linksColeta).toHaveBeenCalledTimes(2);
    expect(component.contadorColeta()).toBe(3);
  });

  it('atualiza chips e barra de progresso conforme filtro de pastoral', () => {
    setup();
    const el: HTMLElement = fixture.nativeElement;

    const pastoralSelect = el.querySelector(
      'select[aria-label="Filtrar por pastoral"]',
    ) as HTMLSelectElement;
    pastoralSelect.value = '2';
    pastoralSelect.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    const chips = Array.from(el.querySelectorAll('.emw-chip')).map((c) =>
      c.textContent?.replace(/\s+/g, ' ').trim(),
    );
    expect(chips).toContain('Todos 2');
    expect(chips).toContain('Respondeu 1');
    expect(chips).toContain('Falta enviar 1');
    expect(el.querySelector('.emw-strip-sub')?.textContent).toContain('1 responderam');
    expect(el.querySelector('.emw-meter-labels')?.textContent).toContain('50% contatados');
  });

  it('desabilita botão e bloqueia window.open quando wa_url não é https://wa.me', () => {
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);
    const inseguro: LinksColetaResponse = {
      ...RESPOSTA_COLETA,
      membros: [
        {
          ...ITENS_COLETA[0],
          wa_url: 'javascript:alert(1)',
        },
      ],
    };
    setup({ linksColetaFn: () => of(inseguro) });

    const waBtn = fixture.nativeElement.querySelector(
      'button[data-action="wa"]',
    ) as HTMLButtonElement;
    expect(waBtn.disabled).toBe(true);

    component.abrirWhatsApp(inseguro.membros[0]);
    expect(openSpy).not.toHaveBeenCalled();
  });

  it('ignora resposta atrasada de coleta quando o mês muda antes da conclusão', () => {
    const reqMes42 = new Subject<LinksColetaResponse>();
    const reqMes99 = new Subject<LinksColetaResponse>();
    let chamada = 0;
    setup({
      linksColetaFn: () => {
        chamada++;
        return chamada === 1 ? reqMes42.asObservable() : reqMes99.asObservable();
      },
    });

    fixture.componentRef.setInput('mes', { ...MES_EM_COLETA, id: 99 });
    fixture.detectChanges();

    const itemMes99: LinkColetaItem = { ...ITENS_COLETA[0], membro_id: 999, nome: 'Membro Novo' };
    reqMes99.next({ ...RESPOSTA_COLETA, escala_mes_id: 99, membros: [itemMes99] });
    reqMes99.complete();
    reqMes42.next(RESPOSTA_COLETA);
    reqMes42.complete();
    fixture.detectChanges();

    expect(component.coletaItems().map((m) => m.membro_id)).toEqual([999]);
  });

  it('associa abas aos painéis via aria-controls, role="tabpanel" e aria-labelledby', () => {
    setup();
    const tabColeta = fixture.nativeElement.querySelector('#emw-tab-coleta') as HTMLButtonElement;
    const panelColeta = fixture.nativeElement.querySelector('#emw-panel-coleta') as HTMLElement;
    expect(tabColeta.getAttribute('aria-controls')).toBe('emw-panel-coleta');
    expect(panelColeta.getAttribute('role')).toBe('tabpanel');
    expect(panelColeta.getAttribute('aria-labelledby')).toBe('emw-tab-coleta');
  });
});
