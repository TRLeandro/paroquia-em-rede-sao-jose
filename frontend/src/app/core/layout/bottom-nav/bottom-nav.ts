import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { MOBILE_NAV_ITEMS } from '../../navigation/nav-items';

@Component({
  selector: 'app-bottom-nav',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  template: `
    <nav
      class="fixed bottom-0 left-0 right-0 z-30 md:hidden bg-surface/95 backdrop-blur-sm border-t border-line pb-[env(safe-area-inset-bottom,0px)]"
      aria-label="Navegação Inferior Mobile"
    >
      <div class="grid grid-cols-5 h-16 items-center px-1">
        @for (item of navItems; track item.route) {
          <a
            [routerLink]="item.route"
            routerLinkActive="active-tab"
            ariaCurrentWhenActive="page"
            [routerLinkActiveOptions]="{ exact: item.route === '/dashboard' }"
            class="nav-tab flex flex-col items-center justify-center h-full min-h-12 py-1 text-muted no-underline"
            [attr.aria-label]="item.label"
          >
            <span class="pill-indicator flex items-center justify-center w-12 h-8 rounded-full"
              ><span [class]="'icon i-' + item.icon" aria-hidden="true"></span
            ></span>
            <span class="text-[10px] font-medium mt-0.5 leading-none">{{ item.shortLabel }}</span>
          </a>
        }
      </div>
    </nav>
  `,
  styles: [
    `
      .nav-tab.active-tab {
        color: var(--color-navy);
      }
      .nav-tab.active-tab .pill-indicator {
        background: var(--color-navy-50);
      }
    `,
  ],
})
export class BottomNavComponent {
  readonly navItems = MOBILE_NAV_ITEMS;
}
