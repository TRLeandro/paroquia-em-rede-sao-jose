import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HomologacaoComponent } from './homologacao';
import { provideRouter } from '@angular/router';

describe('HomologacaoComponent', () => {
  let component: HomologacaoComponent;
  let fixture: ComponentFixture<HomologacaoComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HomologacaoComponent],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(HomologacaoComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create and render placeholder with title', () => {
    expect(component).toBeTruthy();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('Homologação Pastoral e Escalas');
  });
});
