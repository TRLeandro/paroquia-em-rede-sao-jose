import { authStub } from '../../../../testing/auth-stub';
import { AuthService } from '../../auth/auth.service';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AdminLayoutComponent } from './admin-layout';
import { provideRouter } from '@angular/router';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';

describe('AdminLayoutComponent', () => {
  let component: AdminLayoutComponent;
  let fixture: ComponentFixture<AdminLayoutComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminLayoutComponent],
      providers: [
        { provide: AuthService, useValue: authStub() },
        provideRouter([]),
        provideAnimationsAsync(),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AdminLayoutComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create the admin layout component', () => {
    expect(component).toBeTruthy();
  });

  it('renderiza sidebar, conteúdo e ajuda sem navegação duplicada', () => {
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('app-sidebar')).toBeTruthy();
    expect(el.querySelector('app-navbar')).toBeNull();
    expect(el.querySelector('app-bottom-nav')).toBeNull();
    expect(el.querySelector('router-outlet')).toBeTruthy();
  });

  it('mostra a ajuda só em telas com informativo próprio', () => {
    const el = fixture.nativeElement as HTMLElement;
    component.helpChave.set(null);
    fixture.detectChanges();
    expect(el.querySelector('[aria-label="Como funciona esta tela"]')).toBeNull();
    component.helpChave.set('escalas');
    fixture.detectChanges();
    // Enquanto a tela carrega, a ajuda fica escondida.
    expect(el.querySelector('[aria-label="Como funciona esta tela"]')).toBeNull();
    component.carregandoTela.set(false);
    fixture.detectChanges();
    const botao = el.querySelector<HTMLButtonElement>('[aria-label="Como funciona esta tela"]');
    expect(botao).toBeTruthy();
    botao!.click();
    fixture.detectChanges();
    expect(document.querySelector('app-info-dialogo')?.textContent).toContain('Abrir a coleta');
  });

  it('should contain an accessible skip-to-content link', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const skipLink = compiled.querySelector('a[href="#main-content"]');
    expect(skipLink).toBeTruthy();
    expect(skipLink?.textContent?.trim()).toBe('Pular para o conteúdo principal');
  });
});
