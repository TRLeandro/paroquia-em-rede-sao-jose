import { Directive, HostListener } from '@angular/core';
import { NgControl } from '@angular/forms';

@Directive({
  selector: '[appDateMask]',
  standalone: true,
})
export class DateMaskDirective {
  constructor(private readonly ngControl: NgControl) {}

  @HostListener('input', ['$event'])
  onInput(event: InputEvent): void {
    const input = event.target as HTMLInputElement;
    if (!input) return;

    const valorFormatado = this.formatarData(input.value);
    input.value = valorFormatado;

    if (this.ngControl && this.ngControl.control) {
      this.ngControl.control.setValue(valorFormatado, { emitEvent: true });
    }
  }

  @HostListener('blur', ['$event'])
  onBlur(event: FocusEvent): void {
    const input = event.target as HTMLInputElement;
    if (!input) return;

    const valorFormatado = this.formatarData(input.value);
    input.value = valorFormatado;

    if (this.ngControl && this.ngControl.control) {
      this.ngControl.control.setValue(valorFormatado);
    }
  }

  private formatarData(valor: string): string {
    if (!valor) return '';

    // Remove qualquer caractere que não seja número
    const apenasDigitos = valor.replace(/\D/g, '').substring(0, 8);

    if (apenasDigitos.length === 0) {
      return '';
    }

    if (apenasDigitos.length <= 2) {
      return apenasDigitos;
    }

    if (apenasDigitos.length <= 4) {
      return `${apenasDigitos.substring(0, 2)}/${apenasDigitos.substring(2)}`;
    }

    return `${apenasDigitos.substring(0, 2)}/${apenasDigitos.substring(2, 4)}/${apenasDigitos.substring(4, 8)}`;
  }
}
