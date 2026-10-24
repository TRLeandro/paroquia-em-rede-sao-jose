import { authStub } from '../../../../testing/auth-stub';
import { AuthService } from '../../auth/auth.service';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BottomNavComponent } from './bottom-nav';
import { provideRouter } from '@angular/router';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { MOBILE_NAV_ITEMS } from '../../navigation/nav-items';

describe('BottomNavComponent', () => {
  let component: BottomNavComponent;
  let fixture: ComponentFixture<BottomNavComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BottomNavComponent],
      providers: [
        { provide: AuthService, useValue: authStub() },
        provideRouter([]),
        provideAnimationsAsync(),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(BottomNavComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create the bottom nav component', () => {
    expect(component).toBeTruthy();
  });

  it('should render all navigation items for mobile', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const links = compiled.querySelectorAll('a.nav-tab');
    expect(links.length).toBe(MOBILE_NAV_ITEMS.length);

    MOBILE_NAV_ITEMS.forEach((item) => {
      expect(compiled.textContent).toContain(item.shortLabel);
    });
  });

  it('should have semantic aria-label on nav element', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    const nav = compiled.querySelector('nav');
    expect(nav).toBeTruthy();
    expect(nav?.getAttribute('aria-label')).toBe('Navegação Inferior Mobile');
  });
});
