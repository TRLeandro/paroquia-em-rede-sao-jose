import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpContext, HttpErrorResponse } from '@angular/common/http';
import { defer, of, throwError } from 'rxjs';
import { AUTH_MODE, BYPASS_AUTH } from './auth.api';
import { DetailResponse, MfaChallenge } from './auth.models';
import { environment } from '../../../environments/environment';

export interface PrazoSessao {
  inativa_em: string;
  expira_em: string;
  agora: string;
}
export interface SessaoAberta {
  id: number;
  atual: boolean;
  navegador: string;
  criada_em: string;
  atividade_em: string;
  expira_em: string;
}
export interface SegurancaConta {
  sessoes: SessaoAberta[];
  navegadores_confiaveis: number;
}

@Injectable({ providedIn: 'root' })
export class SegurancaApi {
  private readonly http = inject(HttpClient);
  private readonly mock = inject(AUTH_MODE) === 'mock';
  private readonly base = `${environment.apiUrl}/auth`;
  private atividadeMock = Date.now();
  private inicioMock = Date.now();
  novaSessaoMock() {
    if (this.mock) this.inicioMock = this.atividadeMock = Date.now();
  }
  private readonly options = {
    withCredentials: true,
    context: new HttpContext().set(BYPASS_AUTH, true),
  };
  atividade(renovar = false) {
    if (this.mock)
      return defer(() => {
        if (Date.now() - this.atividadeMock >= 1800000 || Date.now() - this.inicioMock >= 43200000)
          return throwError(() => new HttpErrorResponse({ status: 401 }));
        if (renovar) this.atividadeMock = Date.now();
        return of({
          agora: new Date().toISOString(),
          inativa_em: new Date(this.atividadeMock + 1800000).toISOString(),
          expira_em: new Date(this.inicioMock + 43200000).toISOString(),
        });
      });
    return renovar
      ? this.http.post<PrazoSessao>(`${this.base}/atividade/`, {}, { withCredentials: true })
      : this.http.get<PrazoSessao>(`${this.base}/atividade/`, { withCredentials: true });
  }
  consultar() {
    if (this.mock)
      return of({
        sessoes: [
          {
            id: 1,
            atual: true,
            navegador: 'Navegador de demonstração',
            criada_em: new Date(this.inicioMock).toISOString(),
            atividade_em: new Date(this.atividadeMock).toISOString(),
            expira_em: new Date(this.inicioMock + 43200000).toISOString(),
          },
        ],
        navegadores_confiaveis: 0,
      });
    return this.http.get<SegurancaConta>(`${this.base}/seguranca/`, { withCredentials: true });
  }
  alterar(
    operacao: 'encerrar_outras' | 'remover_navegadores' | 'encerrar_sessao',
    sessao_id?: number,
  ) {
    if (this.mock) return of({ detail: 'Configuração de segurança atualizada.' });
    return this.http.post<DetailResponse>(
      `${this.base}/seguranca/`,
      { operacao, ...(sessao_id ? { sessao_id } : {}) },
      { withCredentials: true },
    );
  }
  confirmar(dados: { password?: string; desafio?: string; codigo?: string; escopo?: 'acessos' }) {
    if (this.mock) return of<DetailResponse | MfaChallenge>({ detail: 'Identidade confirmada.' });
    return this.http.post<DetailResponse | MfaChallenge>(
      `${this.base}/confirmar/`,
      dados,
      this.options,
    );
  }
}
