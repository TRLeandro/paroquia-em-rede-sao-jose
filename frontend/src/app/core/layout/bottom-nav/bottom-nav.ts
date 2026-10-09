import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatRippleModule } from '@angular/material/core';
import { NAV_ITEMS } from '../../navigation/nav-items';

@Component({
  selector: 'app-bottom-nav',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, MatIconModule, MatRippleModule],
  template: `
    <nav
      class="fixed bottom-0 left-0 right-0 z-30 md:hidden bg-surface/95 backdrop-blur-md border-t border-outline-variant/60 shadow-lg pb-[env(safe-area-inset-bottom,0px)] select-none"
      aria-label="Navegação Inferior Mobile"
    >
      <div class="grid grid-cols-5 h-16 items-center px-1">
        @for (item of navItems; track item.route) {
          <a
            [routerLink]="item.route"
            routerLinkActive="active-tab"
            [routerLinkActiveOptions]="{ exact: item.route === '/dashboard' }"
            matRipple
            class="nav-tab flex flex-col items-center justify-center h-full min-h-[48px] py-1 text-on-surface-variant no-underline transition-colors group relative"
          >
            <!-- Pílula indicadora M3 -->
            <div
              class="pill-indicator flex items-center justify-center w-12 h-8 rounded-full transition-all duration-200 group-hover:bg-surface-container"
            >
              <mat-icon class="!text-xl transition-transform group-hover:scale-110">
                {{ item.icon }}
              </mat-icon>
            </div>
            <!-- Rótulo curto -->
            <span class="tab-label text-[10px] font-medium tracking-tight mt-0.5 leading-none transition-colors">
              {{ item.shortLabel }}
            </span>
          </a>
        }
      </div>
    </nav>
  `,
  styles: [`
    .nav-tab.active-tab {
      color: var(--mat-sys-primary, #102f5d);
    }
    .nav-tab.active-tab .pill-indicator {
      background-color: var(--mat-sys-secondary-container, #ffe58f);
      color: var(--mat-sys-on-secondary-container, #102f5d);
    }
    .nav-tab.active-tab .tab-label {
      font-weight: 700;
      color: var(--mat-sys-primary, #102f5d);
    }
  `],
})
export class BottomNavComponent {
  readonly navItems = NAV_ITEMS;
}
