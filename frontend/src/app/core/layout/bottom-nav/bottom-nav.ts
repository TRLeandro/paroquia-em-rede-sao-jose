import { computed, inject } from '@angular/core';
import { AuthService } from '../../auth/auth.service';
import { canSeeNavigation } from '../../auth/permissions';
import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { MOBILE_NAV_ITEMS } from '../../navigation/nav-items';

@Component({
  selector: 'app-bottom-nav',
  standalone: true,
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './bottom-nav.html',
  styleUrl: './bottom-nav.css',
})
export class BottomNavComponent {
  private readonly auth = inject(AuthService);
  readonly navItems = computed(() =>
    MOBILE_NAV_ITEMS.filter((item) => canSeeNavigation(item, this.auth.currentUser())),
  );
}
