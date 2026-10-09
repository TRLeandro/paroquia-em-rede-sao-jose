import { Component, input } from '@angular/core';

@Component({
  selector: 'app-page-header',
  standalone: true,
  template: `
    <header class="flex flex-wrap items-end justify-between gap-5 mb-6">
      <div class="min-w-0">
        <h1 class="text-headline font-semibold text-ink m-0">{{ title() }}</h1>
        <p class="text-body text-muted mt-1 mb-0 max-w-[70ch]">{{ subtitle() }}</p>
      </div>
      <ng-content select="[page-actions]" />
    </header>
  `,
})
export class PageHeaderComponent {
  readonly title = input.required<string>();
  readonly subtitle = input.required<string>();
}
