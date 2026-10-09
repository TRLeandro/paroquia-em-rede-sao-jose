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
  template: `
    <aside
      id="desktop-sidebar"
      class="sidebar"
      [class.collapsed]="layoutService.isSidebarCollapsed()"
      aria-label="Navegação Principal"
    >
      <div class="sidebar-header">
        <div class="brand-row">
          @if (!layoutService.isSidebarCollapsed()) {
            <a routerLink="/dashboard" class="brand" aria-label="Paróquia em Rede — Painel geral">
              <span class="brand-name">Paróquia em Rede</span>
            </a>
          }
          @if (isDesktop()) {
            <button
              class="sidebar-toggle"
              type="button"
              (click)="layoutService.toggleSidebar()"
              [attr.aria-expanded]="!layoutService.isSidebarCollapsed()"
              aria-controls="desktop-sidebar"
              aria-label="Alternar recolhimento da barra lateral"
              [matTooltip]="layoutService.isSidebarCollapsed() ? 'Expandir menu' : 'Recolher menu'"
              matTooltipPosition="right"
            >
              <span class="icon i-menu" aria-hidden="true"></span>
            </button>
          }
        </div>
        @if (!layoutService.isSidebarCollapsed()) {
          <span class="brand-sub">Santuário N. Sra. de Fátima</span>
        }
      </div>
      <nav class="nav-items" aria-label="Menu principal">
        @for (item of navItems; track item.route) {
          @if (item.unavailable) {
            <span
              class="nav-item unavailable"
              aria-disabled="true"
              [attr.aria-label]="item.label + ' — indisponível'"
              [matTooltip]="item.label + ' — em breve'"
              matTooltipPosition="right"
            >
              <span [class]="'icon i-' + item.icon" aria-hidden="true"></span>
              @if (!layoutService.isSidebarCollapsed()) {
                <span>{{ item.label }}</span>
              }
            </span>
          } @else {
            <a
              class="nav-item"
              [routerLink]="item.route"
              routerLinkActive="active"
              ariaCurrentWhenActive="page"
              [routerLinkActiveOptions]="{ exact: item.route === '/dashboard' }"
              [attr.aria-label]="item.label"
              [matTooltip]="layoutService.isSidebarCollapsed() ? item.label : ''"
              matTooltipPosition="right"
            >
              <span [class]="'icon i-' + item.icon" aria-hidden="true"></span>
              @if (!layoutService.isSidebarCollapsed()) {
                <span>{{ item.label }}</span>
              }
            </a>
          }
        }
      </nav>
      <div class="sidebar-footer">
        <!-- Dados provisórios até a integração com o calendário litúrgico. -->
        <div class="season" aria-label="Tempo Comum — cor litúrgica: verde">
          <span class="season-dot" aria-hidden="true"></span>
          @if (!layoutService.isSidebarCollapsed()) {
            <div>
              <div class="season-name">Tempo Comum</div>
              <div class="season-color">Cor litúrgica: verde</div>
            </div>
          }
        </div>
      </div>
    </aside>
  `,
  styles: [
    `
      .sidebar {
        width: 240px;
        height: 100dvh;
        position: sticky;
        top: 0;
        display: flex;
        flex-direction: column;
        background: var(--color-navy-side);
        color: #c9d3e4;
        transition: width 0.2s;
      }
      .sidebar.collapsed {
        width: 64px;
      }
      .sidebar-header {
        min-height: 80px;
        padding: 14px 16px;
      }
      .brand-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      .brand {
        text-decoration: none;
      }
      .sidebar-toggle {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 32px;
        height: 32px;
        flex: 0 0 32px;
        padding: 0;
        border: 0;
        border-radius: var(--radius-md);
        background: transparent;
        color: #c9d3e4;
        cursor: pointer;
      }
      .sidebar-toggle:hover {
        background: rgb(255 255 255 / 0.1);
        color: white;
      }
      .sidebar-toggle .icon {
        width: 20px;
        height: 20px;
      }
      .collapsed .brand-row {
        justify-content: center;
      }
      .brand-name {
        color: white;
        font-size: 14px;
        font-weight: 600;
        line-height: 18px;
        letter-spacing: -0.005em;
        white-space: nowrap;
      }
      .brand-sub {
        color: #93a3bf;
        font-size: 12px;
        line-height: 16px;
        white-space: nowrap;
      }
      .nav-items {
        padding: 14px 10px 0;
        overflow-y: auto;
      }
      .nav-item {
        display: flex;
        gap: 10px;
        align-items: center;
        height: 34px;
        padding: 0 10px;
        border-radius: var(--radius-nav);
        font-size: 14px;
        color: #c9d3e4;
        text-decoration: none;
        white-space: nowrap;
        transition:
          background-color 0.15s,
          color 0.15s;
      }
      .nav-item:hover {
        background: rgb(255 255 255 / 0.06);
        color: white;
      }
      .nav-item.active {
        background: rgb(255 255 255 / 0.1);
        color: white;
        font-weight: 500;
      }
      .nav-item.active .icon {
        color: var(--color-gold);
      }
      .nav-item.unavailable {
        color: #7f90ae;
        cursor: default;
      }
      .nav-item.unavailable:hover {
        background: transparent;
        color: #7f90ae;
      }
      .collapsed .nav-item {
        justify-content: center;
        padding: 0;
      }
      .sidebar-footer {
        margin-top: auto;
        padding: 12px 10px 14px;
        border-top: 1px solid rgb(255 255 255 / 0.08);
      }
      .season {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 8px 10px;
        font-size: 13px;
      }
      .season-dot {
        width: 10px;
        height: 10px;
        flex: 0 0 10px;
        border-radius: 50%;
        background: #3e8e5a;
        box-shadow: 0 0 0 3px rgb(62 142 90 / 0.25);
      }
      .season-name {
        color: white;
        font-weight: 500;
        line-height: 18px;
      }
      .season-color {
        color: #8093b3;
        font-size: 12px;
      }
      .collapsed .season {
        justify-content: center;
      }
      .sidebar :focus-visible {
        outline: 2px solid var(--color-gold);
        outline-offset: -2px;
      }
    `,
  ],
})
export class SidebarComponent {
  readonly layoutService = inject(LayoutService);
  readonly navItems = NAV_ITEMS;
  readonly isDesktop = toSignal(
    inject(BreakpointObserver)
      .observe(DESKTOP_QUERY)
      .pipe(map((state) => state.matches)),
    { initialValue: false },
  );
}
