import { inject, Injectable, InjectionToken } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AlterarPerfil, Pastoral, PessoaPerfil, PerfilAlterado } from './perfis.models';
export interface PerfisApi {
  pessoas(): Observable<PessoaPerfil[]>;
  pastorais(): Observable<Pastoral[]>;
  change(pessoaId: number, data: AlterarPerfil): Observable<PerfilAlterado>;
}
export const PERFIS_API = new InjectionToken<PerfisApi>('PERFIS_API', {
  factory: () => inject(HttpPerfisApi),
});
@Injectable({ providedIn: 'root' })
export class HttpPerfisApi implements PerfisApi {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiUrl;
  pessoas() {
    return this.http.get<PessoaPerfil[]>(`${this.base}/pessoas/`);
  }
  pastorais() {
    return this.http.get<Pastoral[]>(`${this.base}/pastorais/`);
  }
  change(pessoaId: number, data: AlterarPerfil) {
    return this.http.patch<PerfilAlterado>(
      `${this.base}/pessoas/${pessoaId}/alterar-perfil/`,
      data,
    );
  }
}
