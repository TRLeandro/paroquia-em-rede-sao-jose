import { Component, inject } from '@angular/core';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatDividerModule } from '@angular/material/divider';
import { RouterLink } from '@angular/router';
import { LayoutService } from '../../services/layout.service';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [
    MatToolbarModule,
    MatButtonModule,
    MatIconModule,
    MatMenuModule,
    MatDividerModule,
    RouterLink,
  ],
  template: `
    <mat-toolbar
      component="header"
      class="!bg-primary !text-on-primary !px-3 md:!px-6 shadow-sm z-30 sticky top-0 flex items-center justify-between"
    >
      <!-- Lado Esquerdo: Botão Menu + Brasão + Título -->
      <div class="flex items-center gap-3">
        <button
          mat-icon-button
          class="hidden md:inline-flex !text-on-primary"
          (click)="layoutService.toggleSidebar()"
          [attr.aria-expanded]="!layoutService.isSidebarCollapsed()"
          aria-label="Alternar recolhimento da barra lateral"
        >
          <mat-icon>{{ layoutService.isSidebarCollapsed() ? 'menu' : 'menu_open' }}</mat-icon>
        </button>

        <a routerLink="/dashboard" class="flex items-center gap-3 no-underline text-inherit group">
          <img
            src="logo.jpg"
            alt="Brasão do Santuário Nossa Senhora de Fátima"
            class="w-9 h-9 md:w-10 md:h-10 rounded-full object-cover border-2 border-secondary shadow-xs group-hover:scale-105 transition-transform"
          />
          <div class="flex flex-col leading-tight">
            <span class="font-bold text-base md:text-lg tracking-tight">
              Paróquia em Rede
            </span>
            <span class="text-[11px] md:text-xs text-on-primary/80 font-normal truncate max-w-[190px] sm:max-w-none">
              Santuário N. Sra. de Fátima — Palmas/TO
            </span>
          </div>
        </a>
      </div>

      <!-- Lado Direito: Perfil / Avatar com Menu Material -->
      <div class="flex items-center gap-2">
        <button
          mat-icon-button
          [matMenuTriggerFor]="userMenu"
          class="!text-on-primary"
          aria-label="Menu do usuário"
        >
          <mat-icon class="!text-2xl">account_circle</mat-icon>
        </button>

        <mat-menu #userMenu="matMenu" xPosition="before" class="!min-w-56">
          <div class="px-4 py-2.5">
            <p class="text-sm font-semibold text-on-surface m-0">Pe. Pároco / Coordenador</p>
            <p class="text-xs text-on-surface-variant m-0 truncate">admin&#64;paroquia.org</p>
          </div>
          <mat-divider></mat-divider>
          <a mat-menu-item routerLink="/configuracoes">
            <mat-icon class="text-primary">person</mat-icon>
            <span>Meu Perfil</span>
          </a>
          <a mat-menu-item routerLink="/configuracoes">
            <mat-icon class="text-primary">settings</mat-icon>
            <span>Configurações</span>
          </a>
          <mat-divider></mat-divider>
          <button mat-menu-item class="!text-error">
            <mat-icon class="!text-error">logout</mat-icon>
            <span>Sair</span>
          </button>
        </mat-menu>
      </div>
    </mat-toolbar>
  `,
})
export class NavbarComponent {
  readonly layoutService = inject(LayoutService);
}
