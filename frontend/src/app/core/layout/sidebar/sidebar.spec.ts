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
  });
});
