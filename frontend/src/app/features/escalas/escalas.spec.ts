import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EscalasComponent } from './escalas';
import { provideRouter } from '@angular/router';

describe('EscalasComponent', () => {
  let component: EscalasComponent;
  let fixture: ComponentFixture<EscalasComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EscalasComponent],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(EscalasComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create and render placeholder with title', () => {
    expect(component).toBeTruthy();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Montagem de Escalas Litúrgicas');
  });
});
