import { authStub } from '../../../../testing/auth-stub';
import { AuthService } from '../../auth/auth.service';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NavbarComponent } from './navbar';
import { provideRouter } from '@angular/router';

describe('NavbarComponent', () => {
  let fixture: ComponentFixture<NavbarComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NavbarComponent],
      providers: [{ provide: AuthService, useValue: authStub() }, provideRouter([])],
    }).compileComponents();
    fixture = TestBed.createComponent(NavbarComponent);
    fixture.detectChanges();
  });

  it('renders the pastoral selector and user initials without a logo', () => {
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('select[aria-label="Pastoral"]')?.textContent).toContain(
      'Todas as pastorais',
    );
    expect(compiled.querySelector('.avatar')?.textContent).toBe('PA');
    expect(compiled.querySelector('img')).toBeNull();
  });

  it('keeps the sidebar toggle out of the topbar', () => {
    expect(
      fixture.nativeElement.querySelector('button[aria-controls="desktop-sidebar"]'),
    ).toBeNull();
  });
});
