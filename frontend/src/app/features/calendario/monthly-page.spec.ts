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
describe('Permissões na montagem da escala', () => {
  it('Conta com montagem e envio não recebe publicação', async () => {
    const f = await setup('COORDENADOR');
    const el = f.nativeElement as HTMLElement;
    expect(el.textContent).not.toContain('Abrir coleta');
    expect(el.textContent).not.toContain('Aprovar e publicar');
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
    f.componentInstance.monthState.set({ ...month, status_escala: 'AGUARDANDO_APROVACAO' });
    f.detectChanges();
    expect(f.nativeElement.textContent).toContain('Aprovar e publicar');
    expect(f.nativeElement.textContent).not.toContain('Enviar para aprovação');
  });
});
