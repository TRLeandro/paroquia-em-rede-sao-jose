import { Directive, HostListener } from '@angular/core';
import { NgControl } from '@angular/forms';

@Directive({
  selector: '[appPhoneMask]',
  standalone: true,
})
export class PhoneMaskDirective {
  constructor(private readonly ngControl: NgControl) {}

  @HostListener('input', ['$event'])
  onInput(event: InputEvent): void {
    const input = event.target as HTMLInputElement;
    if (!input) return;

    const valorFormatado = this.formatarTelefone(input.value);
    input.value = valorFormatado;

    if (this.ngControl && this.ngControl.control) {
      this.ngControl.control.setValue(valorFormatado, { emitEvent: false });
    }
  }

  @HostListener('blur', ['$event'])
  onBlur(event: FocusEvent): void {
    const input = event.target as HTMLInputElement;
    if (!input) return;

    const valorFormatado = this.formatarTelefone(input.value);
    input.value = valorFormatado;

    if (this.ngControl && this.ngControl.control) {
      this.ngControl.control.setValue(valorFormatado);
    }
  }

  private formatarTelefone(valor: string): string {
    if (!valor) return '';

    // Remove qualquer caractere que não seja número
    const apenasDigitos = valor.replace(/\D/g, '');

    if (apenasDigitos.length === 0) {
      return '';
    }

    // Limita ao tamanho máximo de 11 dígitos
    const digitos = apenasDigitos.substring(0, 11);

    if (digitos.length <= 2) {
      return `(${digitos}`;
    }

    if (digitos.length <= 6) {
      return `(${digitos.substring(0, 2)}) ${digitos.substring(2)}`;
    }

    if (digitos.length <= 10) {
      // Formato fixo: (XX) XXXX-XXXX
      return `(${digitos.substring(0, 2)}) ${digitos.substring(2, 6)}-${digitos.substring(6)}`;
    }

    // Formato celular: (XX) XXXXX-XXXX
    return `(${digitos.substring(0, 2)}) ${digitos.substring(2, 7)}-${digitos.substring(7, 11)}`;
  }
}
