import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { BreadcrumbService } from '../../navigation/breadcrumb.service';

@Component({
  selector: 'app-breadcrumb',
  standalone: true,
  imports: [RouterLink, MatIconModule],
  template: `
    @if (breadcrumbs().length > 0) {
      <nav aria-label="Navegação estrutural" class="flex items-center text-xs md:text-sm text-on-surface-variant">
        <ol class="flex items-center flex-wrap gap-1.5 list-none m-0 p-0">
          <li class="inline-flex items-center gap-1.5">
            <a
              routerLink="/dashboard"
              class="flex items-center gap-1 text-on-surface-variant hover:text-primary transition-colors no-underline"
              aria-label="Início"
            >
              <mat-icon class="!text-base !w-4 !h-4">home</mat-icon>
            </a>
            <mat-icon class="!text-base !w-4 !h-4 text-outline select-none">chevron_right</mat-icon>
          </li>
          @for (item of breadcrumbs(); track item.url) {
            <li class="inline-flex items-center gap-1.5">
              @if (!item.isLast) {
                <a
                  [routerLink]="item.url"
                  class="text-on-surface-variant hover:text-primary transition-colors no-underline hover:underline underline-offset-2"
                >
                  {{ item.label }}
                </a>
                <mat-icon class="!text-base !w-4 !h-4 text-outline select-none">chevron_right</mat-icon>
              } @else {
                <span class="font-semibold text-primary" aria-current="page">
                  {{ item.label }}
                </span>
              }
            </li>
          }
        </ol>
      </nav>
    }
  `,
  styles: [`
    :host {
      display: block;
    }
  `],
})
export class BreadcrumbComponent {
  private readonly breadcrumbService = inject(BreadcrumbService);
  readonly breadcrumbs = this.breadcrumbService.breadcrumbs;
}
