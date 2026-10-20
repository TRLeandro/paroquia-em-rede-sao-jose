import { computed } from '@angular/core';
import { AuthService } from '../../auth/auth.service';
import { canSeeNavigation } from '../../auth/permissions';
import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { BreakpointObserver } from '@angular/cdk/layout';
import { map } from 'rxjs';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { MatTooltipModule } from '@angular/material/tooltip';
import { LayoutService } from '../../services/layout.service';
import { NAV_ITEMS } from '../../navigation/nav-items';

export const DESKTOP_QUERY = '(min-width: 768px)';

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, MatTooltipModule],
  templateUrl: './sidebar.html',
  styleUrl: './sidebar.css',
})
export class SidebarComponent {
  readonly layoutService = inject(LayoutService);
  private readonly auth = inject(AuthService);
  readonly navItems = computed(() =>
    NAV_ITEMS.filter((item) => canSeeNavigation(item, this.auth.currentUser())),
  );
  readonly isDesktop = toSignal(
    inject(BreakpointObserver)
      .observe(DESKTOP_QUERY)
      .pipe(map((state) => state.matches)),
    { initialValue: false },
  );
}
