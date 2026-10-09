import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { NavbarComponent } from '../navbar/navbar';
import { SidebarComponent } from '../sidebar/sidebar';
import { BottomNavComponent } from '../bottom-nav/bottom-nav';
import { BreadcrumbComponent } from '../breadcrumb/breadcrumb';

@Component({
  selector: 'app-admin-layout',
  standalone: true,
  imports: [
    RouterOutlet,
    NavbarComponent,
    SidebarComponent,
    BottomNavComponent,
    BreadcrumbComponent,
  ],
  template: `
    <a
      href="#main-content"
      class="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:bg-navy focus:text-surface focus:rounded-md"
    >
      Pular para o conteúdo principal
    </a>
    <div class="flex min-h-screen bg-bg text-ink">
      <div class="hidden md:block shrink-0">
        <app-sidebar />
      </div>
      <div class="flex flex-1 min-w-0 flex-col">
        <app-navbar class="sticky top-0 z-30" />
        <main
          id="main-content"
          class="w-full max-w-310 px-4 pt-6 pb-24 md:px-8 md:pt-7 md:pb-12"
          tabindex="-1"
        >
          <div class="mb-4"><app-breadcrumb /></div>
          <router-outlet />
        </main>
      </div>
      <app-bottom-nav />
    </div>
  `,
  styles: [
    `
      :host {
        display: block;
        min-height: 100vh;
      }
    `,
  ],
})
export class AdminLayoutComponent {}
