import { vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { authStub } from '../../../testing/auth-stub';
import { CALENDARIO_API } from '../../core/services/calendario-api';
import { MEMBRO_BACKEND } from '../../core/services/membro.service';
import { EscalaMes } from '../../core/models/calendario.model';
import { EscalasComponent } from '../escalas/escalas';
const month: EscalaMes = {
  id: 7,
  ano: 2026,
  mes: 10,
  status_calendario: 'HOMOLOGADO',
  status_escala: 'RASCUNHO',
  inicio_coleta: null,
  fim_coleta: null,
};
async function setup(role: 'COORDENADOR' | 'PAROCO') {
  const auth = authStub(role);
  auth.currentUser.update((u) => ({
    ...u!,
    permissoes: [
      ...u!.permissoes,
      {
        codigo: 'escalas.enviar_aprovacao',
        permitido: true,
        todas_pastorais: false,
        pastorais: [],
      },
    ],
  }));
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: AuthService, useValue: auth },
      { provide: MEMBRO_BACKEND, useValue: {} },
      {
        provide: CALENDARIO_API,
        useValue: {
          pastorais: () => of([{ id: 1, nome: 'Coroinhas' }]),
          meses: () => of([month]),
          escala: () => of({ status_escala: 'RASCUNHO', missas: [] }),
        },
      },
    ],
  });
  const f = TestBed.createComponent(EscalasComponent);
  f.detectChanges();
  await vi.waitFor(() => expect(f.componentInstance.busy()).toBe(false));
  await f.whenStable();
  f.detectChanges();
  return f;
}
/** Missa com um servidor escalado: enviar e publicar só aparecem quando há alguém escalado. */
const comEscalado = [
  {
    id: 1,
    nome: 'Missa',
    data: '2026-10-05T19:30:00-03:00',
    tipo_missa: 'COMUM' as const,
    vagas: [{ pastoral_id: 1, pastoral_nome: 'Coroinhas', vagas: 1 }],
    escalados: [{ membro_id: 1, nome: 'Davi', pastoral_id: 1 }],
    disponiveis: [],
    outros: [],
  },
];
describe('Permissões na montagem da escala', () => {
  it('Conta com montagem e envio não recebe publicação', async () => {
    const f = await setup('COORDENADOR');
    const el = f.nativeElement as HTMLElement;
    expect(el.textContent).not.toContain('Abrir coleta');
    expect(el.textContent).not.toContain('Aprovar e publicar');
    f.componentInstance.schedule.set(comEscalado);
    f.componentInstance.monthState.set({ ...month, status_escala: 'EM_MONTAGEM' });
    f.detectChanges();
    expect(el.textContent).toContain('Enviar para aprovação');
    f.componentInstance.monthState.set({ ...month, status_escala: 'AGUARDANDO_APROVACAO' });
    f.detectChanges();
    expect(el.textContent).not.toContain('Enviar para aprovação');
    expect(f.componentInstance.editableScale()).toBe(false);
  });
  it('Pároco aprova escala enviada sem exibir envio ao próprio pároco', async () => {
    const f = await setup('PAROCO');
    f.componentInstance.schedule.set(comEscalado);
    f.componentInstance.monthState.set({ ...month, status_escala: 'AGUARDANDO_APROVACAO' });
    f.detectChanges();
    expect(f.nativeElement.textContent).toContain('Aprovar e publicar');
    expect(f.nativeElement.textContent).not.toContain('Enviar para aprovação');
  });
  it('Quem pode publicar não vê o envio para aprovação durante a montagem', async () => {
    const f = await setup('PAROCO');
    f.componentInstance.schedule.set(comEscalado);
    f.componentInstance.monthState.set({ ...month, status_escala: 'EM_MONTAGEM' });
    f.detectChanges();
    expect(f.nativeElement.textContent).toContain('Aprovar e publicar');
    expect(f.nativeElement.textContent).not.toContain('Enviar para aprovação');
  });
});
describe('Pop-up da missa com caixinhas', () => {
  const pessoa = (id: number, nome: string) => ({ membro_id: id, nome, pastoral_id: 1 });
  const missa = {
    id: 3,
    nome: 'Missa',
    data: '2026-10-05T19:30:00-03:00',
    tipo_missa: 'COMUM' as const,
    vagas: [{ pastoral_id: 1, pastoral_nome: 'Coroinhas', vagas: 4 }],
    escalados: [{ ...pessoa(1, 'Davi'), funcao_id: null }],
    disponiveis: [pessoa(2, 'Bia Lima')],
    outros: [
      pessoa(3, 'Carlos'),
      pessoa(4, 'Eduardo'),
      pessoa(5, 'Fábio'),
      pessoa(6, 'Gil'),
      pessoa(7, 'Hugo'),
      pessoa(8, 'Íris'),
    ],
  };
  it('mostra escalados e disponíveis primeiro e depois quem não marcou', async () => {
    const c = (await setup('PAROCO')).componentInstance;
    c.selected.set(missa);
    expect(c.candidatosVisiveis().map((p) => p.membro_id)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(c.ocultos()).toBe(0);
  });
  it('a busca ignora acento e procura também nos recolhidos', async () => {
    const c = (await setup('PAROCO')).componentInstance;
    c.selected.set(missa);
    c.busca.set('iris');
    expect(c.candidatosVisiveis().map((p) => p.nome)).toEqual(['Íris']);
  });
  it('marcar e desmarcar só muda o rascunho até salvar', async () => {
    const c = (await setup('PAROCO')).componentInstance;
    c.selected.set(missa);
    TestBed.tick();
    expect(c.alterado()).toBe(false);
    c.marcados.set(
      new Map([
        [1, null],
        [2, null],
      ]),
    );
    expect(c.alterado()).toBe(true);
    expect(c.totalMarcados()).toBe(2);
    c.selected.set({ ...missa });
    TestBed.tick();
    expect(c.alterado()).toBe(false);
  });
});
