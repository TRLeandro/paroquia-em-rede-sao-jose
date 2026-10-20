import { inject, Injectable, InjectionToken } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AlterarPerfil, Pastoral, UsuarioPerfil } from './perfis.models';
export interface PerfisApi {
  users(): Observable<UsuarioPerfil[]>;
  pastorais(): Observable<Pastoral[]>;
  change(
    id: number,
    data: AlterarPerfil,
  ): Observable<Pick<UsuarioPerfil, 'id' | 'nome' | 'perfil' | 'pastoral_id'>>;
}
export const PERFIS_API = new InjectionToken<PerfisApi>('PERFIS_API', {
  factory: () => inject(HttpPerfisApi),
});
@Injectable({ providedIn: 'root' })
export class HttpPerfisApi implements PerfisApi {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiUrl;
  users() {
    return this.http.get<UsuarioPerfil[]>(`${this.base}/usuarios/`);
  }
  pastorais() {
    return this.http.get<Pastoral[]>(`${this.base}/pastorais/`);
  }
  change(id: number, data: AlterarPerfil) {
    return this.http.patch<UsuarioPerfil>(`${this.base}/usuarios/${id}/alterar-perfil/`, data);
  }
}
