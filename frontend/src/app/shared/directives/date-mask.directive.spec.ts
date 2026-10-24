import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { DateMaskDirective } from './date-mask.directive';

@Component({
  standalone: true,
  imports: [ReactiveFormsModule, DateMaskDirective],
  template: `<input [formControl]="dataControl" appDateMask />`,
})
class TestHostComponent {
  dataControl = new FormControl('');
}

describe('DateMaskDirective', () => {
  let fixture: ComponentFixture<TestHostComponent>;
  let inputEl: HTMLInputElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TestHostComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(TestHostComponent);
    fixture.detectChanges();
    inputEl = fixture.nativeElement.querySelector('input');
  });

  it('deve formatar data digitada automaticamente no padrão dd/mm/aaaa', () => {
    inputEl.value = '15052014';
    inputEl.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(inputEl.value).toBe('15/05/2014');
    expect(fixture.componentInstance.dataControl.value).toBe('15/05/2014');
  });

  it('deve formatar parcialmente enquanto o usuário digita', () => {
    inputEl.value = '15';
    inputEl.dispatchEvent(new Event('input'));
    expect(inputEl.value).toBe('15');

    inputEl.value = '1505';
    inputEl.dispatchEvent(new Event('input'));
    expect(inputEl.value).toBe('15/05');
  });

  it('deve limitar a 8 dígitos numéricos descartando caracteres extras', () => {
    inputEl.value = '150520149999abc';
    inputEl.dispatchEvent(new Event('input'));
    expect(inputEl.value).toBe('15/05/2014');
  });
});
