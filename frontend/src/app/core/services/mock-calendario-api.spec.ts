import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { MockCalendarioApi } from './mock-calendario-api';
import { AuthService } from '../auth/auth.service';
import { authStub } from '../../../testing/auth-stub';
import { lerIcs, MockCalendarioLiturgico } from '../liturgia/mock-calendario-liturgico';
describe('MVP simulado', () => {
  it('conta descartes e aceita símbolo variante em festa de domingo', () => {
    const relatorio = { eventos: 0, ignorados: 0 };
    const eventos = ['⚪️ [F] Batismo do Senhor', '⚫ Evento desconhecido', 'Sem símbolo']
      .map((s) => `BEGIN:VEVENT\nDTSTART;VALUE=DATE:20260111\nSUMMARY:${s}\nEND:VEVENT`)
      .join('\n');
    const itens = lerIcs(`BEGIN:VCALENDAR\n${eventos}\nEND:VCALENDAR`, relatorio);
    expect(relatorio).toEqual({ eventos: 3, ignorados: 2 });
    expect(itens).toHaveLength(1);
    expect(itens[0].tipo_missa).toBe('DOMINICAL');
  });
  let api: MockCalendarioApi;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: AuthService, useValue: authStub('ADMINISTRADOR') }],
    });
    api = TestBed.inject(MockCalendarioApi);
  });
  it('reimporta sem tornar uma celebração histórica ausente o padrão', async () => {
    const calendario = TestBed.inject(MockCalendarioLiturgico);
    calendario.gravar([
      {
        data: '2026-11-08',
        nome: 'Nome Antigo',
        grau: 'S',
        cor_liturgica: 'BRANCO',
        tipo_missa: 'SOLENE',
      },
    ]);
    const antiga = calendario.padraoDoDia('2026-11-08')!;
    const mes = await firstValueFrom(api.criarMes(2026, 11));
    const missa = await firstValueFrom(
      api.salvarMissa({
        escala_mes: mes.id,
        data: '2026-11-08T19:00:00-03:00',
        nome: antiga.nome,
        cor_liturgica: 'BRANCO',
        tipo_missa: 'SOLENE',
        celebracao_id: antiga.id,
        vagas: [],
      }),
    );
    calendario.gravar([
      {
        data: '2026-11-08',
        nome: 'Domingo XXXII do Tempo Comum',
        grau: '',
        cor_liturgica: 'VERDE',
        tipo_missa: 'DOMINICAL',
      },
    ]);
    expect(calendario.padraoDoDia('2026-11-08')!.nome).toBe('Domingo XXXII do Tempo Comum');
    expect(calendario.doPeriodo(2026).find((c) => c.id === antiga.id)!.padrao).toBe(false);
    expect((await firstValueFrom(api.missas(mes.id))).find((m) => m.id === missa.id)!.nome).toBe(
      'Nome Antigo',
    );
  });
  it('gera sem duplicar e trava alterações após homologação', async () => {
    const m = await firstValueFrom(api.criarMes(2026, 10));
    const first = await firstValueFrom(api.acaoMes(m.id, 'gerar-missas'));
    expect('criadas' in first && first.criadas).toBeGreaterThan(0);
    const second = await firstValueFrom(api.acaoMes(m.id, 'gerar-missas'));
    expect('criadas' in second && second.criadas).toBe(0);
    const masses = await firstValueFrom(api.missas(m.id));
    await firstValueFrom(api.acaoMes(m.id, 'homologar-calendario'));
    await expect(firstValueFrom(api.excluirMissa(masses[0].id))).rejects.toMatchObject({
      status: 409,
    });
  });
  it('gera as missas com a celebração padrão do dia', async () => {
    const m = await firstValueFrom(api.criarMes(2026, 11));
    await firstValueFrom(api.acaoMes(m.id, 'gerar-missas'));
    const missas = await firstValueFrom(api.missas(m.id));
    const cristoRei = missas.find((x) => x.data.startsWith('2026-11-22'))!;
    expect(cristoRei.nome).toBe('Nosso Senhor Jesus Cristo, Rei do Universo');
    expect(cristoRei.tipo_missa).toBe('SOLENE');
    expect(cristoRei.celebracao_id).toBeTruthy();
    const dia16 = await firstValueFrom(api.celebracoes(2026, 11));
    expect(dia16.filter((c) => c.data === '2026-11-16')).toHaveLength(3);
  });
  it('não homologa mês vazio', async () => {
    const m = await firstValueFrom(api.criarMes(2026, 11));
    await expect(firstValueFrom(api.acaoMes(m.id, 'homologar-calendario'))).rejects.toMatchObject({
      status: 400,
      error: { code: 'sem_missas' },
    });
  });
  it('usa o domingo na vigília e protege título e cor ao salvar', async () => {
    const m = await firstValueFrom(api.criarMes(2026, 12));
    await firstValueFrom(api.acaoMes(m.id, 'gerar-missas'));
    const vigilia = (await firstValueFrom(api.missas(m.id))).find((x) =>
      x.data.startsWith('2026-12-12'),
    )!;
    expect(vigilia.nome).toBe('Domingo III do Advento');
    expect(vigilia.cor_liturgica).toBe('ROSA');
    const salva = await firstValueFrom(
      api.salvarMissa({ ...vigilia, nome: 'Outro', cor_liturgica: 'VERDE' }, vigilia.id),
    );
    expect(salva.nome).toBe(vigilia.nome);
    expect(salva.cor_liturgica).toBe('ROSA');
    const { celebracao_id: _, ...parcial } = vigilia;
    const patch = await firstValueFrom(api.salvarMissa({ ...parcial, nome: 'Outro' }, vigilia.id));
    expect(patch.nome).toBe(vigilia.nome);
    const livre = await firstValueFrom(
      api.salvarMissa(
        { ...vigilia, celebracao_id: null, nome: 'Livre', cor_liturgica: 'VERDE' },
        vigilia.id,
      ),
    );
    expect(livre.nome).toBe('Livre');
    expect(livre.cor_liturgica).toBe('VERDE');
  });
  it('persiste seleção vazia e ciência idempotente', async () => {
    await firstValueFrom(api.responder('demo', [4]));
    expect((await firstValueFrom(api.disponibilidade('demo'))).selecionadas).toEqual([4]);
    await firstValueFrom(api.responder('demo', []));
    expect((await firstValueFrom(api.disponibilidade('demo'))).selecionadas).toEqual([]);
    const c = await firstValueFrom(api.confirmar('demo'));
    expect(c.confirmado_em).toBeTruthy();
  });
  it.each([
    ['invalido', 404],
    ['encerrado', 410],
    ['indisponivel', 0],
  ] as const)('estado público %s', async (token, status) => {
    await expect(firstValueFrom(api.disponibilidade(token))).rejects.toMatchObject({ status });
    await expect(firstValueFrom(api.confirmar(token))).rejects.toMatchObject({ status });
  });
});
