import { authStub } from '../../../testing/auth-stub';
import { AuthService } from '../auth/auth.service';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { App } from '../../app';
import { routes } from '../../app.routes';

describe('BreadcrumbService', () => {
  it('should build breadcrumbs after the initial lazy route is activated', async () => {
    TestBed.configureTestingModule({
      providers: [{ provide: AuthService, useValue: authStub() }, provideRouter(routes)],
    });

    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);

    fixture.detectChanges();
    await router.navigateByUrl('/dashboard');
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-breadcrumb')?.textContent).toContain(
      'Painel geral',
    );
  });
});
