import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BreadcrumbService } from '../../navigation/breadcrumb.service';

@Component({
  selector: 'app-breadcrumb',
  standalone: true,
  imports: [RouterLink],
  template: `
    @if (breadcrumbs().length > 0) {
      <nav aria-label="Navegação estrutural" class="flex items-center text-label text-muted">
        <ol class="flex items-center flex-wrap gap-1.5 list-none m-0 p-0">
          <li class="inline-flex items-center gap-1.5">
            <a
              routerLink="/dashboard"
              class="flex items-center gap-1 text-muted hover:text-navy transition-colors no-underline"
              aria-label="Início"
            >
              <span class="icon i-grid" aria-hidden="true"></span>
            </a>
            <span class="icon i-chevron-right text-muted" aria-hidden="true"></span>
          </li>
          @for (item of breadcrumbs(); track item.url) {
            <li class="inline-flex items-center gap-1.5">
              @if (!item.isLast) {
                <a
                  [routerLink]="item.url"
                  class="text-muted hover:text-navy transition-colors no-underline hover:underline underline-offset-2"
                >
                  {{ item.label }}
                </a>
                <span class="icon i-chevron-right text-muted" aria-hidden="true"></span>
              } @else {
                <span class="font-semibold text-ink" aria-current="page">
                  {{ item.label }}
                </span>
              }
            </li>
          }
        </ol>
      </nav>
    }
  `,
  styles: [
    `
      :host {
        display: block;
      }
    `,
  ],
})
export class BreadcrumbComponent {
  private readonly breadcrumbService = inject(BreadcrumbService);
  readonly breadcrumbs = this.breadcrumbService.breadcrumbs;
}
