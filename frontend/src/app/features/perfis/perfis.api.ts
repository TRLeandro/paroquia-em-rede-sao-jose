import { inject, Injectable, InjectionToken } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Pastoral } from './perfis.models';
/** Restou da tela de Perfis: só a lista de pastorais usada por Membros. */
export interface PerfisApi {
  pastorais(): Observable<Pastoral[]>;
}
export const PERFIS_API = new InjectionToken<PerfisApi>('PERFIS_API', {
  factory: () => inject(HttpPerfisApi),
});
@Injectable({ providedIn: 'root' })
export class HttpPerfisApi implements PerfisApi {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiUrl;
  pastorais() {
    return this.http.get<Pastoral[]>(`${this.base}/pastorais/escolha/`);
  }
}
