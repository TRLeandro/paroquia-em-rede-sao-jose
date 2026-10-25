import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { map, Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { FiltroMissas, MissaResumo } from '../models/missa.model';

export interface MissaBackend {
  listar(filtro: FiltroMissas): Observable<MissaResumo[]>;
}

@Injectable({ providedIn: 'root' })
export class HttpMissaBackend implements MissaBackend {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/missas/`;
  listar(filtro: FiltroMissas) {
    let params = new HttpParams()
      .set('data_inicio', filtro.data_inicio)
      .set('data_fim', filtro.data_fim);
    if (filtro.calendario_id) params = params.set('calendario_id', filtro.calendario_id);
    return this.http
      .get<{ count: number; results: MissaResumo[] }>(this.url, { params })
      .pipe(map((r) => r.results));
  }
}
export function createMissaBackend(): MissaBackend {
  return inject(HttpMissaBackend);
}
