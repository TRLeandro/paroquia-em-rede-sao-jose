import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { map, Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  EnviarAvisoPayload,
  EnviarAvisoResponse,
  DecisaoMembro,
  DesativacaoMembro,
  MembroDetalhe,
  MembroEscrita,
  MembroResumo,
  PessoaParaMembro,
  PessoaParaMembroDetalhe,
} from '../models/membro.model';

export interface MembroBackend {
  pessoasDisponiveis(): Observable<PessoaParaMembro[]>;
  pessoaDisponivel(id: number): Observable<PessoaParaMembroDetalhe>;
  enviarAviso(id: number, payload: EnviarAvisoPayload): Observable<EnviarAvisoResponse>;
  listar(): Observable<MembroResumo[]>;
  obter(id: number): Observable<MembroDetalhe>;
  cadastrar(dados: MembroEscrita): Observable<MembroDetalhe>;
  atualizar(id: number, dados: MembroEscrita): Observable<MembroDetalhe>;
  salvarHabilidades(id: number, habilidades: number[]): Observable<{ habilidades: number[] }>;
  decidir(id: number, acao: 'APROVAR' | 'RECUSAR'): Observable<DecisaoMembro>;
  desativar(id: number, modo?: 'TEMPORARIO' | 'DESLIGAR'): Observable<DesativacaoMembro>;
  reativar(id: number): Observable<DesativacaoMembro>;
  revogar(id: number, confirmacao: string): Observable<DesativacaoMembro>;
}

@Injectable({ providedIn: 'root' })
export class HttpMembroBackend implements MembroBackend {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/membros/`;
  pessoasDisponiveis() {
    return this.http.get<PessoaParaMembro[]>(`${this.url}pessoas-disponiveis/`);
  }
  pessoaDisponivel(id: number) {
    return this.http.get<PessoaParaMembroDetalhe>(`${this.url}pessoas-disponiveis/${id}/`);
  }
  enviarAviso(id: number, payload: EnviarAvisoPayload) {
    return this.http.post<EnviarAvisoResponse>(`${this.url}${id}/enviar-aviso/`, payload);
  }
  listar() {
    return this.http
      .get<{ count: number; results: MembroResumo[] }>(this.url)
      .pipe(map((r) => r.results));
  }
  private detalhe(m: MembroDetalhe): MembroDetalhe {
    return { ...m, pastoral_id: m.pastoral.id };
  }
  obter(id: number) {
    return this.http.get<MembroDetalhe>(`${this.url}${id}/`).pipe(map((m) => this.detalhe(m)));
  }
  cadastrar(dados: MembroEscrita) {
    return this.http.post<MembroDetalhe>(this.url, dados).pipe(map((m) => this.detalhe(m)));
  }
  atualizar(id: number, dados: MembroEscrita) {
    return this.http
      .put<MembroDetalhe>(`${this.url}${id}/`, dados)
      .pipe(map((m) => this.detalhe(m)));
  }
  salvarHabilidades(id: number, habilidades: number[]) {
    return this.http.patch<{ habilidades: number[] }>(`${this.url}${id}/habilidades/`, {
      habilidades,
    });
  }
  decidir(id: number, acao: 'APROVAR' | 'RECUSAR') {
    return this.http.patch<DecisaoMembro>(`${this.url}${id}/homologar/`, { acao });
  }
  desativar(id: number, modo: 'TEMPORARIO' | 'DESLIGAR' = 'TEMPORARIO') {
    // Sem corpo = desativação temporária (padrão do backend).
    return this.http.patch<DesativacaoMembro>(
      `${this.url}${id}/desativar/`,
      modo === 'TEMPORARIO' ? null : { modo },
    );
  }
  reativar(id: number) {
    return this.http.patch<DesativacaoMembro>(`${this.url}${id}/reativar/`, null);
  }
  revogar(id: number, confirmacao: string) {
    return this.http.post<DesativacaoMembro>(`${this.url}${id}/revogar-consentimento/`, {
      confirmacao,
    });
  }
}
export function createMembroBackend(): MembroBackend {
  return inject(HttpMembroBackend);
}
