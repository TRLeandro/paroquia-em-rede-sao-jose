import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { map, Observable, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  CelebracaoDTO,
  CelebracaoEscrita,
  CalendarioEscrita,
  CalendarioHomologado,
  CalendarioLiturgicoDTO,
  CalendarioSubmetido,
} from '../models/calendario.model';

export interface CalendarioBackend {
  // A API ainda não define a rota de submissão (docs/contracts/calendario-liturgico.md).
  readonly suportaSubmissao: boolean;
  readonly suportaCelebracoes: boolean;
  listarCelebracoes(id: number): Observable<CelebracaoDTO[]>;
  salvarCelebracao(
    calendarioId: number,
    dados: CelebracaoEscrita,
    id?: number,
  ): Observable<CelebracaoDTO>;
  excluirCelebracao(calendarioId: number, id: number): Observable<void>;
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
  readonly suportaCelebracoes = false;
  // O contrato mensal não define CRUD de celebrações individuais.
  listarCelebracoes(_id: number): Observable<CelebracaoDTO[]> {
    return this.indisponivel();
  }
  salvarCelebracao(
    _calendarioId: number,
    _dados: CelebracaoEscrita,
    _id?: number,
  ): Observable<CelebracaoDTO> {
    return this.indisponivel();
  }
  excluirCelebracao(_calendarioId: number, _id: number): Observable<void> {
    return this.indisponivel();
  }
  private indisponivel(): Observable<never> {
    return throwError(
      () =>
        new HttpErrorResponse({
          status: 501,
          error: { detail: 'Gestão de celebrações ainda não disponível na API.' },
        }),
    );
  }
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
