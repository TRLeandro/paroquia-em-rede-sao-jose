import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { MatListModule } from '@angular/material/list';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDividerModule } from '@angular/material/divider';
import { LayoutService } from '../../services/layout.service';
import { NAV_ITEMS } from '../../navigation/nav-items';

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [
    RouterLink,
    RouterLinkActive,
    MatListModule,
    MatIconModule,
    MatTooltipModule,
    MatDividerModule,
  ],
  template: `
    <aside
      class="h-full bg-surface border-r border-outline-variant/60 flex flex-col transition-all duration-200 ease-in-out motion-reduce:transition-none select-none"
      [class.w-64]="!layoutService.isSidebarCollapsed()"
      [class.w-16]="layoutService.isSidebarCollapsed()"
      aria-label="Navegação Principal"
    >
      <!-- Seção do Cabeçalho da Sidebar (Visível quando expandida) -->
      @if (!layoutService.isSidebarCollapsed()) {
        <div class="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-on-surface-variant/70">
          Menu Principal
        </div>
      } @else {
        <div class="py-2"></div>
      }

      <!-- Lista de Itens de Navegação Material -->
      <mat-nav-list class="!p-2 flex-1 space-y-1">
        @for (item of navItems; track item.route) {
          <a
            mat-list-item
            [routerLink]="item.route"
            routerLinkActive="!bg-primary/10 !text-primary !font-semibold border-r-4 border-secondary"
            [routerLinkActiveOptions]="{ exact: item.route === '/dashboard' }"
            [matTooltip]="layoutService.isSidebarCollapsed() ? item.label : ''"
            matTooltipPosition="right"
            [attr.aria-label]="item.label"
            [class.sidebar-collapsed-item]="layoutService.isSidebarCollapsed()"
            class="!rounded-lg transition-colors overflow-hidden group"
          >
            <mat-icon
              matListItemIcon
              class="text-on-surface-variant group-hover:text-primary transition-colors"
            >
              {{ item.icon }}
            </mat-icon>
            @if (!layoutService.isSidebarCollapsed()) {
              <span matListItemTitle class="text-sm">
                {{ item.label }}
              </span>
            }
            @if (!layoutService.isSidebarCollapsed()) {
              <span matListItemLine class="text-xs text-on-surface-variant/80">
                {{ item.description }}
              </span>
            }
          </a>
        }
      </mat-nav-list>

      <mat-divider></mat-divider>

      <!-- Rodapé da Sidebar -->
      <div class="p-3 text-center">
        @if (!layoutService.isSidebarCollapsed()) {
          <div class="text-[11px] text-on-surface-variant/70">
            Paróquia em Rede &bull; v1.0
          </div>
        } @else {
          <mat-icon class="text-on-surface-variant/50 text-base" title="Paróquia em Rede">church</mat-icon>
        }
      </div>
    </aside>
  `,
  styles: [`
    .sidebar-collapsed-item {
      justify-content: center !important;
      padding-inline: 0 !important;
    }

    .sidebar-collapsed-item .mat-icon {
      margin-inline: 0 !important;
    }
  `],
})
export class SidebarComponent {
  readonly layoutService = inject(LayoutService);
  readonly navItems = NAV_ITEMS;
}
