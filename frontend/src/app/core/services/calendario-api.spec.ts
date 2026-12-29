import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { HttpCalendarioApi, CalendarioApi } from './calendario-api';
import { MissaPayload } from '../models/calendario.model';
const payload: MissaPayload = {
  escala_mes: 7,
  nome: 'Missa',
  data: '2026-10-04T08:00:00-03:00',
  cor_liturgica: 'VERDE',
  tipo_missa: 'DOMINICAL',
  vagas: [{ pastoral_id: 3, vagas: 2 }],
};
describe('Contrato HTTP do MVP', () => {
  let api: HttpCalendarioApi;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(HttpCalendarioApi);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());
  const cases: {
    name: string;
    call: (a: CalendarioApi) => unknown;
    method: string;
    path: string;
    body?: unknown;
  }[] = [
    {
      name: 'pastorais',
      call: (a) => a.pastorais().subscribe(),
      method: 'GET',
      path: '/api/pastorais/',
    },
    {
      name: 'pastorais para escolher nas telas',
      call: (a) => a.pastoraisEscolha().subscribe(),
      method: 'GET',
      path: '/api/pastorais/escolha/',
    },
    {
      name: 'funções para escolher na escala',
      call: (a) => a.funcoesEscolha().subscribe(),
      method: 'GET',
      path: '/api/funcoes/escolha/',
    },
    {
      name: 'mês',
      call: (a) => a.meses(2026, 10).subscribe(),
      method: 'GET',
      path: '/api/escalas-mes/?ano=2026&mes=10',
    },
    {
      name: 'criar mês',
      call: (a) => a.criarMes(2026, 10).subscribe(),
      method: 'POST',
      path: '/api/escalas-mes/',
      body: { ano: 2026, mes: 10 },
    },
    {
      name: 'missas por pastoral',
      call: (a) => a.missas(7, 3).subscribe(),
      method: 'GET',
      path: '/api/missas/?pastoral=3&escala_mes=7',
    },
    {
      name: 'criar missa',
      call: (a) => a.salvarMissa(payload).subscribe(),
      method: 'POST',
      path: '/api/missas/',
      body: payload,
    },
    {
      name: 'editar missa',
      call: (a) => a.salvarMissa(payload, 8).subscribe(),
      method: 'PATCH',
      path: '/api/missas/8/',
      body: payload,
    },
    {
      name: 'excluir missa',
      call: (a) => a.excluirMissa(8).subscribe(),
      method: 'DELETE',
      path: '/api/missas/8/',
    },
    {
      name: 'horários',
      call: (a) => a.horarios().subscribe(),
      method: 'GET',
      path: '/api/horarios-semanais/',
    },
    {
      name: 'excluir horário',
      call: (a) => a.excluirHorario(9).subscribe(),
      method: 'DELETE',
      path: '/api/horarios-semanais/9/',
    },
    {
      name: 'escala',
      call: (a) => a.escala(7, 3).subscribe(),
      method: 'GET',
      path: '/api/escalas-mes/7/escala/?pastoral=3',
    },
    {
      name: 'escalar',
      call: (a) => a.escalar(8, 2).subscribe(),
      method: 'POST',
      path: '/api/missas/8/escalacoes/',
      body: { membro_id: 2 },
    },
    {
      name: 'remover',
      call: (a) => a.remover(8, 2).subscribe(),
      method: 'DELETE',
      path: '/api/missas/8/escalacoes/2/',
    },
    {
      name: 'última hora',
      call: (a) => a.ultimaHora({ ...payload, membros: [2] }).subscribe(),
      method: 'POST',
      path: '/api/missas/ultima-hora/',
      body: { ...payload, membros: [2] },
    },
    {
      name: 'ciências',
      call: (a) => a.ciencias(8).subscribe(),
      method: 'GET',
      path: '/api/missas/8/ciencias/',
    },
    {
      name: 'disponibilidade pública',
      call: (a) => a.disponibilidade('seguro').subscribe(),
      method: 'GET',
      path: '/api/publico/disponibilidade/seguro/',
    },
    {
      name: 'responder disponibilidade',
      call: (a) => a.responder('seguro', [8]).subscribe(),
      method: 'PUT',
      path: '/api/publico/disponibilidade/seguro/',
      body: { missas: [8] },
    },
    {
      name: 'ciência pública',
      call: (a) => a.ciencia('seguro').subscribe(),
      method: 'GET',
      path: '/api/publico/ciencia/seguro/',
    },
    {
      name: 'confirmar ciência',
      call: (a) => a.confirmar('seguro').subscribe(),
      method: 'POST',
      path: '/api/publico/ciencia/seguro/',
      body: {},
    },
    {
      name: 'dashboard',
      call: (a) => a.dashboard(2026, 10).subscribe(),
      method: 'GET',
      path: '/api/dashboard/?ano=2026&mes=10',
    },
    {
      name: 'links de coleta sem filtro',
      call: (a) => a.linksColeta(7).subscribe(),
      method: 'GET',
      path: '/api/escalas-mes/7/links-coleta/',
    },
    {
      name: 'links de coleta por pastoral',
      call: (a) => a.linksColeta(7, 3).subscribe(),
      method: 'GET',
      path: '/api/escalas-mes/7/links-coleta/?pastoral=3',
    },
    {
      name: 'links LGPD sem filtro',
      call: (a) => a.linksLgpd().subscribe(),
      method: 'GET',
      path: '/api/membros/links-lgpd/',
    },
    {
      name: 'links LGPD por pastoral',
      call: (a) => a.linksLgpd(3).subscribe(),
      method: 'GET',
      path: '/api/membros/links-lgpd/?pastoral=3',
    },
    {
      name: 'link LGPD individual',
      call: (a) => a.linkLgpdMembro(42).subscribe(),
      method: 'GET',
      path: '/api/membros/42/link-lgpd/',
    },
  ];
  it.each(cases)('$name usa método, rota e corpo do contrato', (c) => {
    c.call(api);
    const req = http.expectOne(c.path);
    expect(req.request.method).toBe(c.method);
    if (c.body) expect(req.request.body).toEqual(c.body);
    req.flush([]);
  });
  it.each([
    'gerar-missas',
    'homologar-calendario',
    'abrir-coleta',
    'gerar-escala-previa',
    'enviar-para-aprovacao',
    'publicar',
  ] as const)('ação %s', (action) => {
    const body =
      action === 'abrir-coleta' ? { fim_coleta: '2026-11-01T18:00:00-03:00' } : undefined;
    api.acaoMes(7, action, body).subscribe();
    const r = http.expectOne(`/api/escalas-mes/7/${action}/`);
    expect(r.request.method).toBe('POST');
    expect(r.request.body).toEqual(body ?? {});
    r.flush({});
  });
  it('PDF usa blob e filtro', () => {
    api.pdf(7, 3).subscribe((b) => expect(b.type).toBe('application/pdf'));
    const r = http.expectOne('/api/escalas-mes/7/pdf/?pastoral=3');
    expect(r.request.responseType).toBe('blob');
    r.flush(new Blob(['pdf'], { type: 'application/pdf' }));
  });
  it('propaga falha HTTP sem simular sucesso', () => {
    let failed = false;
    api.missas(7).subscribe({
      next: () => {
        throw Error('Não deveria retornar dados');
      },
      error: (e) => {
        failed = true;
        expect(e.status).toBe(503);
      },
    });
    http
      .expectOne('/api/missas/?escala_mes=7')
      .flush({ detail: 'Indisponível' }, { status: 503, statusText: 'Unavailable' });
    expect(failed).toBe(true);
  });
  it('cria e atualiza horário com hora HH:MM e enum', () => {
    const { escala_mes, data, ...fields } = payload;
    const h = { ...fields, dia_semana: 0, hora: '08:00' };
    api.salvarHorario(h).subscribe();
    const post = http.expectOne('/api/horarios-semanais/');
    expect(post.request.body).toEqual(h);
    post.flush({ ...h, id: 9 });
    api.salvarHorario(h, 9).subscribe();
    const patch = http.expectOne('/api/horarios-semanais/9/');
    expect(patch.request.method).toBe('PATCH');
    expect(patch.request.body).toEqual(h);
    patch.flush({ ...h, id: 9 });
  });
});
