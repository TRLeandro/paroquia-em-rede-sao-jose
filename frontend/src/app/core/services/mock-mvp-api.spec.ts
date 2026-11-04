import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { MockMvpApi } from './mock-mvp-api';
import { AuthService } from '../auth/auth.service';
import { authStub } from '../../../testing/auth-stub';
describe('MVP simulado', () => {
  let api: MockMvpApi;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: AuthService, useValue: authStub('ADMINISTRADOR') }],
    });
    api = TestBed.inject(MockMvpApi);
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
