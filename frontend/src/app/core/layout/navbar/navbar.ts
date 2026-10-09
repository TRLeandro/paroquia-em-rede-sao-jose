import { Component } from '@angular/core';
import { MatMenuModule } from '@angular/material/menu';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [MatMenuModule, RouterLink],
  template: `
    <header class="topbar">
      <select class="pastoral-select" aria-label="Pastoral">
        <option>Pastoral dos Coroinhas</option>
      </select>
      <div class="user-actions">
        <button class="notification-button" type="button" aria-label="Notificações" disabled>
          <span class="icon i-bell" aria-hidden="true"></span>
        </button>
        <span class="divider" aria-hidden="true"></span>
        <button class="user-button" [matMenuTriggerFor]="userMenu" aria-label="Menu do usuário">
          <span class="avatar" aria-hidden="true">PC</span>
          <span class="user-details"
            ><span class="user-name">Pe. Pároco</span
            ><span class="user-role">Pároco / Coordenador</span></span
          >
          <span class="icon i-chevron-down" aria-hidden="true"></span>
        </button>
        <mat-menu #userMenu="matMenu" xPosition="before">
          <a mat-menu-item routerLink="/configuracoes">Meu perfil</a>
          <a mat-menu-item routerLink="/configuracoes">Configurações</a>
        </mat-menu>
      </div>
    </header>
  `,
  styles: [
    `
      .topbar {
        height: 56px;
        display: flex;
        align-items: center;
        gap: 16px;
        padding: 0 28px;
        border-bottom: 1px solid var(--color-line);
        background: var(--color-surface);
      }
      .pastoral-select {
        min-width: 220px;
        height: 34px;
        padding: 0 12px;
        border: 1px solid var(--color-line-2);
        border-radius: var(--radius-md);
        background: var(--color-surface);
        color: var(--color-ink);
        font-size: 14px;
        font-weight: 500;
      }
      .user-actions {
        margin-left: auto;
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .notification-button {
        width: 32px;
        height: 32px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        color: var(--color-muted);
        background: transparent;
        border: 0;
        border-radius: var(--radius-md);
      }
      .notification-button .icon {
        width: 20px;
        height: 20px;
      }
      .divider {
        width: 1px;
        height: 24px;
        margin: 0 6px;
        background: var(--color-line);
      }
      .user-button {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 4px 8px 4px 4px;
        border: 0;
        border-radius: var(--radius-seg);
        background: transparent;
        cursor: pointer;
      }
      .user-button:hover {
        background: var(--color-surface-2);
      }
      .avatar {
        width: 32px;
        height: 32px;
        display: flex;
        align-items: center;
        justify-content: center;
        border-radius: var(--radius-full);
        background: var(--color-navy-50);
        color: var(--color-navy);
        font-size: 12px;
        font-weight: 600;
      }
      .user-details {
        display: flex;
        flex-direction: column;
        text-align: left;
        line-height: 18px;
        white-space: nowrap;
      }
      .user-name {
        font-size: 14px;
        font-weight: 500;
      }
      .user-role {
        font-size: 12.5px;
        color: var(--color-muted);
      }
      .user-button .icon {
        color: var(--color-muted);
        width: 14px;
        height: 14px;
      }
      @media (max-width: 1099px) {
        .user-details {
          display: none;
        }
      }
      @media (max-width: 767px) {
        .topbar {
          padding: 0 16px;
          gap: 8px;
        }
        .pastoral-select {
          min-width: 0;
          width: 100%;
          max-width: 220px;
          font-size: 13px;
        }
        .user-actions {
          gap: 4px;
        }
        .user-details,
        .divider,
        .user-button .icon {
          display: none;
        }
        .user-button {
          padding: 4px;
        }
      }
    `,
  ],
})
export class NavbarComponent {}
