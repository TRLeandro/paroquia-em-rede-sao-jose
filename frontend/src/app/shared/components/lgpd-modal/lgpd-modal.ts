import { Component, EventEmitter, Input, Output } from '@angular/core';

@Component({
  selector: 'app-lgpd-modal',
  standalone: true,
  templateUrl: './lgpd-modal.html',
  styleUrl: './lgpd-modal.css',
})
export class LgpdModalComponent {
  @Input() aberto = false;
  @Output() fechar = new EventEmitter<void>();
  @Output() confirmar = new EventEmitter<void>();

  onFechar(): void {
    this.fechar.emit();
  }

  onConfirmar(): void {
    this.confirmar.emit();
  }

  onBackdropClick(event: MouseEvent): void {
    if ((event.target as HTMLElement).classList.contains('modal-backdrop')) {
      this.onFechar();
    }
  }
}
