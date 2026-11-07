import {
  afterNextRender,
  DestroyRef,
  inject,
  Component,
  ElementRef,
  input,
  output,
  viewChild,
} from '@angular/core';
@Component({
  selector: 'app-dialogo',
  styles: `
    .mvp-dlg.fixed-height[open] {
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }
    .fixed-height .mvp-dlg-hd {
      flex-shrink: 0;
    }
    .fixed-height .mvp-dlg-bd {
      display: flex;
      flex-direction: column;
      flex: 1;
      min-height: 0;
      overflow: hidden;
    }
    .mvp-dlg-hd.divisor {
      align-items: center;
      padding: 18px 16px 18px 24px;
      border-bottom: 1px solid var(--color-line);
    }
    .mvp-dlg-hd.divisor + .mvp-dlg-bd {
      padding-top: 14px;
    }
    .dialog-actions {
      display: flex;
      gap: 10px;
      align-items: center;
    }
    @media (max-width: 600px) {
      .mvp-dlg-hd:has([dialog-actions]) {
        flex-wrap: wrap;
        gap: 12px;
      }
      .dialog-actions {
        margin-left: auto;
      }
    }
  `,
  template: `<dialog
    class="mvp-dlg"
    [class.fixed-height]="height() !== null"
    [style.height]="height()"
    [attr.aria-label]="title()"
    [style.width]="'min(' + width() + ', calc(100vw - 32px))'"
    #dialog
    (cancel)="cancel($event)"
    (click)="backdrop($event)"
  >
    <div class="mvp-dlg-hd" [class.divisor]="divisor()">
      <h2 class="h2">{{ title() }}</h2>
      <div class="dialog-actions">
        <ng-content select="[dialog-actions]" />
        <button type="button" class="icon-btn" aria-label="Fechar diálogo" (click)="closed.emit()">
          <span class="ic lg i-x"></span>
        </button>
      </div>
    </div>
    <div class="mvp-dlg-bd">
      @if (error()) {
        <div class="note n-red" role="alert" style="margin-bottom: 12px">
          <span class="ic i-alert"></span>
          <div>{{ error() }}</div>
        </div>
      }
      <ng-content />
    </div>
  </dialog>`,
})
export class DialogoComponent {
  title = input.required<string>();
  error = input('');
  width = input('480px');
  height = input<string | null>(null);
  /** Linha sob o título, como nos painéis (usado nos pop-ups de informação). */
  divisor = input(false);
  closed = output<void>();
  dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  constructor() {
    const previous = document.activeElement as HTMLElement | null;
    inject(DestroyRef).onDestroy(() => previous?.isConnected && previous.focus());
    afterNextRender(() => {
      const d = this.dialog().nativeElement;
      if (document.querySelector('dialog[open]')) d.classList.add('nested');
      // Ambientes sem suporte a showModal (ex.: testes) ainda exibem o conteúdo.
      if (typeof d.showModal === 'function') d.showModal();
      else d.setAttribute('open', '');
    });
  }
  cancel(event: Event) {
    event.preventDefault();
    this.closed.emit();
  }
  backdrop(event: MouseEvent) {
    if (event.target === this.dialog().nativeElement) {
      const r = this.dialog().nativeElement.getBoundingClientRect();
      if (
        event.clientX < r.left ||
        event.clientX > r.right ||
        event.clientY < r.top ||
        event.clientY > r.bottom
      )
        this.closed.emit();
    }
  }
}
