import { inject } from '@angular/core';
import { AuthService } from '../../auth/auth.service';
import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { NavbarComponent } from '../navbar/navbar';
import { SidebarComponent } from '../sidebar/sidebar';
import { BottomNavComponent } from '../bottom-nav/bottom-nav';
import { BreadcrumbComponent } from '../breadcrumb/breadcrumb';
import { ToastComponent } from '../../../shared/components/toast/toast';

@Component({
  selector: 'app-admin-layout',
  standalone: true,
  imports: [
    RouterOutlet,
    NavbarComponent,
    SidebarComponent,
    BottomNavComponent,
    BreadcrumbComponent,
    ToastComponent,
  ],
  templateUrl: './admin-layout.html',
  styleUrl: './admin-layout.css',
})
export class AdminLayoutComponent {
  readonly auth = inject(AuthService);
}
