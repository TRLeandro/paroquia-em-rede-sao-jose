import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MembrosComponent } from './membros';
import { provideRouter } from '@angular/router';

describe('MembrosComponent', () => {
  let component: MembrosComponent;
  let fixture: ComponentFixture<MembrosComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MembrosComponent],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(MembrosComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create and render placeholder with title', () => {
    expect(component).toBeTruthy();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Gestão de Membros por Pastoral');
  });
});
