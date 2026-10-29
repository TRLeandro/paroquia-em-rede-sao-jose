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
    class="mvp-dlg"
    [attr.aria-label]="title()"
    [style.width]="'min(' + width() + ', calc(100vw - 32px))'"
    #dialog
    (cancel)="cancel($event)"
    (click)="backdrop($event)"
  >
    <div class="mvp-dlg-hd">
      <h2 class="h2">{{ title() }}</h2>
      <button type="button" class="icon-btn" aria-label="Fechar diálogo" (click)="closed.emit()">
        <span class="ic lg i-x"></span>
      </button>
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
