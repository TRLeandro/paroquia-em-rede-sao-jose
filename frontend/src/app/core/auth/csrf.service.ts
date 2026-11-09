import { Injectable, inject } from '@angular/core';
import { HttpBackend, HttpClient } from '@angular/common/http';
import { Observable, map, shareReplay } from 'rxjs';
import { environment } from '../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class CsrfService {
  private readonly http = new HttpClient(inject(HttpBackend));
  private pending?: Observable<string>;
  token(): Observable<string> {
    return (this.pending ??= this.http
      .get<{ csrfToken: string }>(`${environment.apiUrl}/auth/csrf/`, {
        withCredentials: true,
      })
      .pipe(
        map((r) => r.csrfToken),
        shareReplay({ bufferSize: 1, refCount: false }),
      ));
  }
}
