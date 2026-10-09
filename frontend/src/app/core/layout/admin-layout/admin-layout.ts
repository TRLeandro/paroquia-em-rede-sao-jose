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
    <!-- Link de acessibilidade: pular para conteúdo principal -->
    <a
      href="#main-content"
      class="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:bg-primary focus:text-on-primary focus:rounded-lg focus:shadow-md focus:outline-none"
    >
      Pular para o conteúdo principal
    </a>

    <div class="flex flex-col min-h-screen bg-surface-container-lowest text-on-surface">
      <!-- Navbar Superior -->
      <app-navbar class="sticky top-0 z-30 shrink-0" />

      <!-- Corpo da Aplicação: Sidebar (Desktop) + Conteúdo Principal -->
      <div class="flex flex-1 min-h-0">
        <!-- Sidebar Desktop -->
        <div class="hidden md:block shrink-0 h-full">
          <app-sidebar />
        </div>

        <!-- Área Central com Conteúdo da Página -->
        <div class="flex-1 flex flex-col min-w-0 overflow-y-auto">
          <main
            id="main-content"
            class="flex-1 w-full max-w-7xl mx-auto px-4 py-4 md:px-8 md:py-6 pb-24 md:pb-8"
            tabindex="-1"
          >
            <!-- Breadcrumb dinâmico -->
            <div class="mb-4">
              <app-breadcrumb />
            </div>

            <!-- View da rota atual -->
            <router-outlet />
          </main>
        </div>
      </div>

      <!-- Menu Inferior Mobile (visível apenas em telas < 768px) -->
      <app-bottom-nav />
    </div>
  `,
  styles: [`
    :host {
      display: block;
      min-height: 100vh;
    }
  `],
})
export class AdminLayoutComponent {}
