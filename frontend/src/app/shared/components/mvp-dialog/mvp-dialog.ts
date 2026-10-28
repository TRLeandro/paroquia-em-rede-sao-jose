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
  selector: 'app-mvp-dialog',
  template: `<dialog
    [attr.aria-label]="title()"
    [style.width]="'min(' + width() + ', calc(100vw - 32px))'"
    #dialog
    (cancel)="cancel($event)"
    (click)="backdrop($event)"
  >
    <header>
      <h2>{{ title() }}</h2>
      <button type="button" aria-label="Fechar diálogo" (click)="closed.emit()">×</button>
    </header>
    @if (error()) {
      <p role="alert" style="color:#B42318">{{ error() }}</p>
    }
    <ng-content />
  </dialog>`,
  styles: [
    `
      dialog {
        width: min(620px, calc(100vw - 32px));
        max-height: 90dvh;
        border: 1px solid #e3e6eb;
        border-radius: 14px;
        padding: 24px;
        color: #0e1a2e;
        box-shadow: 0 16px 48px #12284c30;
      }
      dialog::backdrop {
        background: rgb(18 40 76 / 48%);
      }
      dialog.nested::backdrop {
        background: rgb(18 40 76 / 32%);
      }
      header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 16px;
        margin-bottom: 20px;
      }
      h2 {
        font-size: 18px;
        margin: 0;
      }
      header button {
        border: 0;
        background: transparent;
        font-size: 24px;
        min-width: 40px;
        min-height: 40px;
      }
    `,
  ],
})
export class MvpDialogComponent {
  title = input.required<string>();
  error = input('');
  width = input('480px');
  closed = output<void>();
  dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  constructor() {
    const previous = document.activeElement as HTMLElement | null;
    inject(DestroyRef).onDestroy(() => previous?.isConnected && previous.focus());
    afterNextRender(() => {
      const d = this.dialog().nativeElement;
      if (document.querySelector('dialog[open]')) d.classList.add('nested');
      d.showModal();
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
