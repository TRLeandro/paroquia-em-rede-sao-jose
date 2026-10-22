import { authStub } from '../../../../testing/auth-stub';
import { AuthService } from '../../auth/auth.service';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NavbarComponent } from './navbar';
import { provideRouter } from '@angular/router';
import { usuarios } from '../../auth/mock-data';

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

  it('exibe o nome da pastoral e a coordenação, acompanhando mudanças na sessão', () => {
    const auth = TestBed.inject(AuthService) as unknown as ReturnType<typeof authStub>;
    auth.currentUser.set(usuarios[2]);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('option')?.textContent).toBe('Coroinhas');
    expect(compiled.querySelector('.user-role')?.textContent).toBe('Coordenador · Coroinhas');
    auth.currentUser.set({ ...usuarios[2], pastoral_id: 2, pastoral_nome: 'Acólitos' });
    fixture.detectChanges();
    expect(compiled.querySelector('option')?.textContent).toBe('Acólitos');
    expect(compiled.querySelector('.user-role')?.textContent).toBe('Coordenador · Acólitos');
  });

  it.each([null, undefined, ''])(
    'trata nome de pastoral ausente (%s) sem exibir seu id',
    (name) => {
      const auth = TestBed.inject(AuthService) as unknown as ReturnType<typeof authStub>;
      auth.currentUser.set({ ...usuarios[2], pastoral_nome: name });
      fixture.detectChanges();
      const compiled = fixture.nativeElement as HTMLElement;
      expect(compiled.querySelector('option')?.textContent).toBe('Pastoral não informada');
      expect(compiled.querySelector('.user-role')?.textContent).toBe('Coordenador');
      expect(compiled.textContent).not.toContain('Pastoral #');
    },
  );
});
