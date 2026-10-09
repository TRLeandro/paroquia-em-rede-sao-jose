import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SidebarComponent } from './sidebar';
import { provideRouter } from '@angular/router';
import { LayoutService } from '../../services/layout.service';

describe('SidebarComponent', () => {
  let component: SidebarComponent;
  let fixture: ComponentFixture<SidebarComponent>;
  let layoutService: LayoutService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SidebarComponent],
      providers: [
        provideRouter([]),
        LayoutService,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(SidebarComponent);
    component = fixture.componentInstance;
    layoutService = TestBed.inject(LayoutService);
    fixture.detectChanges();
  });

  it('should create and render navigation items', () => {
    expect(component).toBeTruthy();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Início');
    expect(compiled.textContent).toContain('Membros');
    expect(compiled.textContent).toContain('Escalas');
  });

  it('should apply w-16 class when collapsed', () => {
    layoutService.setSidebarCollapsed(true);
    fixture.detectChanges();
    const aside = fixture.nativeElement.querySelector('aside');
    expect(aside?.classList.contains('w-16')).toBe(true);
  });
});
