import { Injectable, inject, signal } from '@angular/core';
import { Router, NavigationEnd, ActivatedRoute } from '@angular/router';
import { filter } from 'rxjs';

export interface BreadcrumbItem {
  label: string;
  url: string;
  isLast: boolean;
}

@Injectable({
  providedIn: 'root',
})
export class BreadcrumbService {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  readonly breadcrumbs = signal<BreadcrumbItem[]>([]);

  constructor() {
    this.router.events
      .pipe(filter((event): event is NavigationEnd => event instanceof NavigationEnd))
      .subscribe(() => {
        this.updateBreadcrumbs();
      });

  }

  private updateBreadcrumbs(): void {
    const items: BreadcrumbItem[] = [];
    let currentRoute: ActivatedRoute | null = this.route.root;
    let url = '';

    while (currentRoute) {
      const children: ActivatedRoute[] = currentRoute.children;
      if (children.length === 0) break;

      const child: ActivatedRoute = children[0];
      const routeURL = child.snapshot.url.map((segment) => segment.path).join('/');

      if (routeURL) {
        url += `/${routeURL}`;
      }

      const label = child.snapshot.data['breadcrumb'];
      if (label) {
        items.push({
          label,
          url: url || '/',
          isLast: false,
        });
      }

      currentRoute = child;
    }

    if (items.length > 0) {
      items[items.length - 1].isLast = true;
    }

    this.breadcrumbs.set(items);
  }
}
