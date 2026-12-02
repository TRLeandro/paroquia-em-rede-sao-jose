import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom, of } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { INSTITUICAO_PADRAO, InstituicaoConfig } from './instituicao.model';
import { INSTITUICAO_MOCK, InstituicaoBackend, InstituicaoService } from './instituicao.service';
import { limparTemaInstituicao } from './tema-instituicao';

describe('InstituicaoService', () => {
  afterEach(() => {
    limparTemaInstituicao(document);
    TestBed.resetTestingModule();
  });

  function setupHttp() {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    return {
      service: TestBed.inject(InstituicaoService),
      httpMock: TestBed.inject(HttpTestingController),
    };
  }

  it('carrega identidade pública no boot, aplica tema, título e meta description', async () => {
    const metaDesc = document.createElement('meta');
    metaDesc.setAttribute('name', 'description');
    document.head.appendChild(metaDesc);

    try {
      const { service, httpMock } = setupHttp();
      const remoto: InstituicaoConfig = {
        ...INSTITUICAO_PADRAO,
        sistema_nome: 'Escala Matriz',
        nome_curto: 'Paróquia São José',
        nome_completo: 'Paróquia São José Operário',
        cor_primaria: '#1B4332',
        pdf_modelo: 'grade_pastorais',
        tem_logo: true,
        logo_url: '/api/publico/instituicao/logo/?v=abc123',
        usa_comunidades: true,
        version: 2,
      };

      const promessa = service.carregar();
      const req = httpMock.expectOne('/api/publico/instituicao/');
      expect(req.request.method).toBe('GET');
      req.flush(remoto);
      await promessa;

      expect(service.sistemaNome()).toBe('Escala Matriz');
      expect(service.nomeCurto()).toBe('Paróquia São José');
      expect(service.pdfModelo()).toBe('grade_pastorais');
      expect(service.usaComunidades()).toBe(true);
      expect(service.logoUrl()).toBe('/api/publico/instituicao/logo/?v=abc123');
      expect(document.title).toBe('Escala Matriz');
      expect(metaDesc.getAttribute('content')).toContain('Paróquia São José Operário');
      expect(document.documentElement.style.getPropertyValue('--navy')).toBe('#1B4332');
      httpMock.verify();
    } finally {
      metaDesc.remove();
    }
  });

  it('aplica fallback seguro em falha de rede no boot sem travar a inicialização', async () => {
    const { service, httpMock } = setupHttp();
    const promessa = service.carregar();
    const req = httpMock.expectOne('/api/publico/instituicao/');
    req.error(new ProgressEvent('network'));
    await promessa;

    expect(service.sistemaNome()).toBe(INSTITUICAO_PADRAO.sistema_nome);
    expect(service.corPrimaria()).toBe(INSTITUICAO_PADRAO.cor_primaria);
    expect(service.usaComunidades()).toBe(false);
    httpMock.verify();
  });

  it('executa operações administrativas (salvar, restaurar, enviar/remover logo) e atualiza usaComunidades', async () => {
    const { service, httpMock } = setupHttp();
    const atualizado: InstituicaoConfig = {
      ...INSTITUICAO_PADRAO,
      sistema_nome: 'Escala Catedral',
      cor_primaria: '#581C3C',
      version: 3,
    };

    const pSalvar = firstValueFrom(
      service.salvarAdmin({ sistema_nome: 'Escala Catedral', cor_primaria: '#581C3C', version: 2 }),
    );
    const reqPatch = httpMock.expectOne('/api/configuracoes/instituicao/');
    expect(reqPatch.request.method).toBe('PATCH');
    reqPatch.flush(atualizado);
    await pSalvar;
    expect(service.sistemaNome()).toBe('Escala Catedral');

    const arquivo = new File([new Uint8Array([137, 80, 78, 71])], 'logo.png', {
      type: 'image/png',
    });
    const pLogo = firstValueFrom(service.enviarLogo(arquivo));
    const reqLogo = httpMock.expectOne('/api/configuracoes/instituicao/logo/');
    expect(reqLogo.request.method).toBe('POST');
    expect(reqLogo.request.body instanceof FormData).toBe(true);
    expect((reqLogo.request.body as FormData).get('arquivo')).toBe(arquivo);
    reqLogo.flush({
      ...atualizado,
      tem_logo: true,
      logo_url: '/api/publico/instituicao/logo/?v=xyz',
      version: 4,
    });
    await pLogo;
    expect(service.temLogo()).toBe(true);

    const pDel = firstValueFrom(service.removerLogo());
    const reqDel = httpMock.expectOne('/api/configuracoes/instituicao/logo/');
    expect(reqDel.request.method).toBe('DELETE');
    reqDel.flush({ ...atualizado, tem_logo: false, logo_url: '', version: 5 });
    await pDel;
    expect(service.temLogo()).toBe(false);

    const pRest = firstValueFrom(service.restaurarPadrao());
    const reqRest = httpMock.expectOne('/api/configuracoes/instituicao/restaurar/');
    expect(reqRest.request.method).toBe('POST');
    reqRest.flush({ ...INSTITUICAO_PADRAO, version: 6 });
    await pRest;
    expect(service.sistemaNome()).toBe(INSTITUICAO_PADRAO.sistema_nome);

    service.atualizarUsaComunidades(true);
    expect(service.usaComunidades()).toBe(true);
    httpMock.verify();
  });

  it('usa INSTITUICAO_MOCK sem chamar HttpClient quando fornecido', async () => {
    const mockBackend: InstituicaoBackend = {
      obterPublico: vi.fn(() => of({ ...INSTITUICAO_PADRAO, sistema_nome: 'Mock Paróquia' })),
      obterAdmin: vi.fn(() => of(INSTITUICAO_PADRAO)),
      salvarAdmin: vi.fn(() => of(INSTITUICAO_PADRAO)),
      restaurarPadrao: vi.fn(() => of(INSTITUICAO_PADRAO)),
      enviarLogo: vi.fn(() => of(INSTITUICAO_PADRAO)),
      removerLogo: vi.fn(() => of(INSTITUICAO_PADRAO)),
    };
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: INSTITUICAO_MOCK, useValue: mockBackend },
      ],
    });
    const service = TestBed.inject(InstituicaoService);
    const httpMock = TestBed.inject(HttpTestingController);

    await service.carregar();
    expect(mockBackend.obterPublico).toHaveBeenCalledTimes(1);
    expect(service.sistemaNome()).toBe('Mock Paróquia');
    httpMock.verify();
  });
});
