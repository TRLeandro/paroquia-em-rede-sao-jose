import { of, throwError } from 'rxjs';
import { vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SidebarComponent } from './sidebar';
import { AuthService } from '../../auth/auth.service';
import { authStub } from '../../../../testing/auth-stub';
describe('Sidebar MVP', () => {
  it('oculta telas restritas e abre conta no rodapé', () => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: authStub('COORDENADOR') }],
    });
    const f = TestBed.createComponent(SidebarComponent);
    f.detectChanges();
    const el = f.nativeElement as HTMLElement;
    expect(el.querySelector('a[href="/missas"]')).toBeNull();
    expect(el.textContent).not.toContain('Relatórios');
    (el.querySelector('[aria-label^="Menu do usuário:"]') as HTMLButtonElement).click();
    f.detectChanges();
    expect(el.textContent).not.toContain('Trocar perfil');
    expect(el.textContent).toContain('Sair');
    expect(el.querySelector('.account-exit-icon')).not.toBeNull();
    const manual = el.querySelector('a[download]') as HTMLAnchorElement;
    expect(manual.textContent).toContain('Manual do usuário');
    expect(manual.getAttribute('href')).toBe('/manual/Manual-do-Usuario-Paroquia-em-Rede.pdf');
    TestBed.inject(AuthService).navegadorEsquecido.set(true);
    f.detectChanges();
    expect(el.textContent).not.toContain('Sair e remover acesso');
    expect(el.textContent).toContain('Sair');
  });
});

it('remove a confiança antes de sair e mantém a sessão se a revogação falhar', () => {
  const auth = {
    ...authStub(),
    revogarNavegador: vi.fn(() => throwError(() => new Error('falha'))),
  };
  TestBed.configureTestingModule({
    providers: [provideRouter([]), { provide: AuthService, useValue: auth }],
  });
  const f = TestBed.createComponent(SidebarComponent);
  const component = f.componentInstance;
  component.sairRemovendoConfianca();
  expect(auth.logout).not.toHaveBeenCalled();
  expect(component.esquecendo()).toBe(false);
  auth.revogarNavegador.mockReturnValue(of({ detail: 'ok' }) as any);
  component.sairRemovendoConfianca();
  expect(auth.logout).toHaveBeenCalledOnce();
  expect(auth.logout.mock.calls[0][0]).toContain('confiança');
});
