import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { map, Observable, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  CalendarioEscrita,
  CalendarioHomologado,
  CalendarioLiturgicoDTO,
  CalendarioSubmetido,
} from '../models/calendario.model';

export interface CalendarioBackend {
  // A API ainda não define a rota de submissão (docs/contracts/calendario-liturgico.md).
  readonly suportaSubmissao: boolean;
  listar(ano: number): Observable<CalendarioLiturgicoDTO[]>;
  criar(dados: CalendarioEscrita): Observable<CalendarioLiturgicoDTO>;
  submeter(id: number): Observable<CalendarioSubmetido>;
  homologar(id: number): Observable<CalendarioHomologado>;
}

@Injectable({ providedIn: 'root' })
export class HttpCalendarioBackend implements CalendarioBackend {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/calendarios/`;
  readonly suportaSubmissao = false;
  listar(ano: number) {
    return this.http
      .get<{
        count: number;
        results: CalendarioLiturgicoDTO[];
      }>(this.url, { params: new HttpParams().set('ano', ano) })
      .pipe(map((r) => r.results));
  }
  criar(dados: CalendarioEscrita) {
    return this.http.post<CalendarioLiturgicoDTO>(this.url, dados);
  }
  submeter(_id: number): Observable<CalendarioSubmetido> {
    return throwError(
      () =>
        new HttpErrorResponse({
          status: 501,
          error: { detail: 'Envio ao Pároco ainda não disponível na API.' },
        }),
    );
  }
  homologar(id: number) {
    return this.http.patch<CalendarioHomologado>(`${this.url}${id}/homologar/`, {
      acao: 'APROVAR',
    });
  }
}
export function createCalendarioBackend(): CalendarioBackend {
  return inject(HttpCalendarioBackend);
}
