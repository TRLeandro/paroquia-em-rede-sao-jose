import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { map, Observable, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  CapacidadesMissa,
  CandidatoMissa,
  ContextoCandidatos,
  ConvocacaoEscrita,
  FiltroMissas,
  MissaCriada,
  MissaDetalhe,
  MissaEscrita,
  MissaResumo,
  ResultadoConvocacao,
} from '../models/missa.model';

export interface MissaBackend {
  readonly capacidades: CapacidadesMissa;
  readonly simulado: boolean;
  listar(filtro: FiltroMissas): Observable<MissaResumo[]>;
  obter(id: number): Observable<MissaDetalhe>;
  criar(dados: MissaEscrita): Observable<MissaCriada>;
  atualizar(id: number, dados: MissaEscrita): Observable<unknown>;
  excluir(id: number): Observable<void>;
  candidatos(contexto: ContextoCandidatos): Observable<CandidatoMissa[]>;
  convocar(id: number, dados: ConvocacaoEscrita): Observable<ResultadoConvocacao>;
}

@Injectable({ providedIn: 'root' })
export class HttpMissaBackend implements MissaBackend {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/missas/`;
  readonly simulado = false;
  readonly capacidades: CapacidadesMissa = {
    gestao: false,
    detalhe: false,
    candidatos: false,
    convocacao: false,
  };
  // Métodos de escrita preparados conforme a Sprint 2. A interface respeita capacidades;
  // habilitá-las exige entregar e validar a API. Estes métodos não ativam mocks.
  criar(dados: MissaEscrita) {
    return this.http.post<MissaCriada>(this.url, dados);
  }
  atualizar(id: number, dados: MissaEscrita) {
    return this.http.put(`${this.url}${id}/`, dados);
  }
  excluir(id: number) {
    return this.http.delete<void>(`${this.url}${id}/`);
  }
  convocar(id: number, dados: ConvocacaoEscrita) {
    return this.http.post<ResultadoConvocacao>(`${this.url}${id}/convocar-ultima-hora/`, dados);
  }
  obter(_id: number): Observable<MissaDetalhe> {
    return this.indisponivel();
  }
  candidatos(_contexto: ContextoCandidatos): Observable<CandidatoMissa[]> {
    return this.indisponivel();
  }
  private indisponivel(): Observable<never> {
    return throwError(
      () =>
        new HttpErrorResponse({
          status: 501,
          error: { detail: 'Detalhe e seleção de candidatos ainda não disponíveis na API.' },
        }),
    );
  }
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
