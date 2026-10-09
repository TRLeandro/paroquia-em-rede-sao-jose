import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BreadcrumbComponent } from './breadcrumb';
import { provideRouter } from '@angular/router';
import { BreadcrumbService } from '../../navigation/breadcrumb.service';

describe('BreadcrumbComponent', () => {
  let component: BreadcrumbComponent;
  let fixture: ComponentFixture<BreadcrumbComponent>;
  let breadcrumbService: BreadcrumbService;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BreadcrumbComponent],
      providers: [
        provideRouter([]),
        BreadcrumbService,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(BreadcrumbComponent);
    component = fixture.componentInstance;
    breadcrumbService = TestBed.inject(BreadcrumbService);
    fixture.detectChanges();
  });

  it('should create the breadcrumb component', () => {
    expect(component).toBeTruthy();
  });

  it('should render breadcrumb items when service has crumbs', () => {
    breadcrumbService.breadcrumbs.set([
      { label: 'Administração', url: '/admin', isLast: false },
      { label: 'Membros', url: '/membros', isLast: true },
    ]);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Administração');
    expect(compiled.textContent).toContain('Membros');

    const currentPage = compiled.querySelector('[aria-current="page"]');
    expect(currentPage).toBeTruthy();
    expect(currentPage?.textContent?.trim()).toBe('Membros');
  });

  it('should render home icon link', () => {
    breadcrumbService.breadcrumbs.set([
      { label: 'Início', url: '/dashboard', isLast: true },
    ]);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const homeLink = compiled.querySelector('a[aria-label="Início"]');
    expect(homeLink).toBeTruthy();
  });
});
