import { authStub } from '../../../../testing/auth-stub';
import { AuthService } from '../../auth/auth.service';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SidebarComponent, DESKTOP_QUERY } from './sidebar';
import { BreakpointObserver, BreakpointState } from '@angular/cdk/layout';
import { BehaviorSubject } from 'rxjs';
import { provideRouter } from '@angular/router';
import { LayoutService } from '../../services/layout.service';

const TOGGLE = 'button[aria-controls="desktop-sidebar"]';

describe('SidebarComponent', () => {
  let component: SidebarComponent;
  let fixture: ComponentFixture<SidebarComponent>;
  let layoutService: LayoutService;

  let viewport: BehaviorSubject<BreakpointState>;

  beforeEach(async () => {
    localStorage.clear();
    viewport = new BehaviorSubject<BreakpointState>({
      matches: true,
      breakpoints: { [DESKTOP_QUERY]: true },
    });
    await TestBed.configureTestingModule({
      imports: [SidebarComponent],
      providers: [
        { provide: AuthService, useValue: authStub() },
        provideRouter([]),
        LayoutService,
        { provide: BreakpointObserver, useValue: { observe: () => viewport.asObservable() } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(SidebarComponent);
    component = fixture.componentInstance;
    layoutService = TestBed.inject(LayoutService);
    fixture.detectChanges();
  });

  afterEach(() => localStorage.clear());

  it('should create and render navigation items', () => {
    expect(component).toBeTruthy();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Painel geral');
    expect(compiled.textContent).toContain('Membros');
    expect(compiled.textContent).toContain('Escalas');
  });

  it('renders future screens as unavailable without navigation links', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const unavailable = compiled.querySelectorAll('[aria-disabled="true"]');
    expect(unavailable.length).toBe(1);
    unavailable.forEach((item) => {
      expect(item.hasAttribute('href')).toBe(false);
      expect(item.querySelector('a')).toBeNull();
    });
    expect(compiled.textContent).toContain('Paróquia em Rede');
    expect(compiled.textContent).toContain('Tempo Comum');
  });

  it('should collapse the sidebar without changing available destinations', () => {
    layoutService.setSidebarCollapsed(true);
    fixture.detectChanges();
    const aside = fixture.nativeElement.querySelector('aside');
    expect(aside?.classList.contains('collapsed')).toBe(true);
  });
  it('toggles and persists the desktop sidebar through the actual button', () => {
    const toggle = fixture.nativeElement.querySelector(TOGGLE) as HTMLButtonElement;
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    toggle.click();
    fixture.detectChanges();
    expect(layoutService.isSidebarCollapsed()).toBe(true);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(localStorage.getItem('paroquia_sidebar_collapsed')).toBe('true');
  });

  it('removes the toggle below md without changing the saved desktop state', () => {
    layoutService.setSidebarCollapsed(true);
    fixture.detectChanges();
    viewport.next({ matches: false, breakpoints: { [DESKTOP_QUERY]: false } });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector(TOGGLE)).toBeNull();
    expect(localStorage.getItem('paroquia_sidebar_collapsed')).toBe('true');
    viewport.next({ matches: true, breakpoints: { [DESKTOP_QUERY]: true } });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector(TOGGLE)?.getAttribute('aria-expanded')).toBe(
      'false',
    );
    expect(layoutService.isSidebarCollapsed()).toBe(true);
  });
});
