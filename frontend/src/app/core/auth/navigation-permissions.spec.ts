import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { AuthService } from './auth.service';
import { authStub } from '../../../testing/auth-stub';
import { SidebarComponent } from '../layout/sidebar/sidebar';
import { BottomNavComponent } from '../layout/bottom-nav/bottom-nav';
import { DashboardComponent } from '../../features/dashboard/dashboard';
import { NavbarComponent } from '../layout/navbar/navbar';
import { ConfiguracoesComponent } from '../../features/configuracoes/configuracoes';
let stub: ReturnType<typeof authStub>;
beforeEach(() => {
  stub = authStub('COORDENADOR');
  TestBed.configureTestingModule({
    providers: [provideRouter([]), { provide: AuthService, useValue: stub }],
  });
});
afterEach(() => TestBed.resetTestingModule());
it.each([SidebarComponent, BottomNavComponent, DashboardComponent, ConfiguracoesComponent])(
  'oculta ações restritas em $name',
  (component) => {
    const fixture = TestBed.createComponent(component as any);
    fixture.detectChanges();
    const paths = [...fixture.nativeElement.querySelectorAll('a')].map((link: any) =>
      link.getAttribute('href'),
    );
    expect(paths).not.toContain('/homologacao');
    expect(paths).not.toContain('/perfis');
    expect(paths).not.toContain('/missa-ultima-hora');
  },
);
it('navbar mostra identidade e aciona logout', () => {
  const fixture = TestBed.createComponent(NavbarComponent);
  fixture.detectChanges();
  expect(fixture.nativeElement.textContent).toContain('Coordenador');
  fixture.componentInstance.auth.logout();
  expect(stub.logout).toHaveBeenCalledOnce();
});
it.each([SidebarComponent, ConfiguracoesComponent])(
  'mostra gestão de perfis ao Admin em $name',
  (component) => {
    stub.currentUser.update((user) => ({ ...user!, perfis: ['ADMINISTRADOR'] }));
    const fixture = TestBed.createComponent(component as any);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('a[href="/perfis"]')).not.toBeNull();
  },
);
