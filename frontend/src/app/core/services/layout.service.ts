import { Injectable, signal, effect } from '@angular/core';

const STORAGE_KEY = 'paroquia_sidebar_collapsed';

@Injectable({
  providedIn: 'root',
})
export class LayoutService {
  readonly isSidebarCollapsed = signal<boolean>(this.loadInitialState());

  constructor() {
    effect(() => {
      const collapsed = this.isSidebarCollapsed();
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(collapsed));
      } catch {
        // Fallback gracioso caso localStorage não esteja acessível
      }
    });
  }

  toggleSidebar(): void {
    this.isSidebarCollapsed.update((current) => !current);
  }

  setSidebarCollapsed(collapsed: boolean): void {
    this.isSidebarCollapsed.set(collapsed);
  }

  private loadInitialState(): boolean {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      return stored ? JSON.parse(stored) === true : false;
    } catch {
      return false;
    }
  }
}
