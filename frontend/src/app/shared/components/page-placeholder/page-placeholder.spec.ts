import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PagePlaceholderComponent } from './page-placeholder';
import { provideRouter } from '@angular/router';

describe('PagePlaceholderComponent', () => {
  let component: PagePlaceholderComponent;
  let fixture: ComponentFixture<PagePlaceholderComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PagePlaceholderComponent],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(PagePlaceholderComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('title', 'Membros');
    fixture.componentRef.setInput('description', 'Módulo de membros');
    fixture.detectChanges();
  });

  it('should create and display title', () => {
    expect(component).toBeTruthy();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Membros');
    expect(compiled.textContent).toContain('Módulo de membros');
  });
});
