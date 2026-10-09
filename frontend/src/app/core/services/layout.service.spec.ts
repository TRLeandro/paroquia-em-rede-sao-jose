import { TestBed } from '@angular/core/testing';
import { LayoutService } from './layout.service';

describe('LayoutService', () => {
  let service: LayoutService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    service = TestBed.inject(LayoutService);
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('should be created with sidebar expanded by default', () => {
    expect(service).toBeTruthy();
    expect(service.isSidebarCollapsed()).toBe(false);
  });

  it('restores the persisted state after recreating the service', () => {
    service.setSidebarCollapsed(true);
    TestBed.tick();
    expect(localStorage.getItem('paroquia_sidebar_collapsed')).toBe('true');
    TestBed.resetTestingModule();
    const restoredService = TestBed.inject(LayoutService);
    expect(restoredService.isSidebarCollapsed()).toBe(true);
  });

  it('should toggle sidebar state', () => {
    service.toggleSidebar();
    expect(service.isSidebarCollapsed()).toBe(true);

    service.toggleSidebar();
    expect(service.isSidebarCollapsed()).toBe(false);
  });

  it('should set sidebar state explicitly', () => {
    service.setSidebarCollapsed(true);
    expect(service.isSidebarCollapsed()).toBe(true);

    service.setSidebarCollapsed(false);
    expect(service.isSidebarCollapsed()).toBe(false);
  });
});
