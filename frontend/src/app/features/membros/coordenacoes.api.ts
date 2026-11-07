import { inject, Injectable, InjectionToken } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Concessao } from '../../core/auth/auth.models';

export interface DadosCoordenacoes {
  pode_configurar: boolean;
  pastorais: { id: number; nome: string }[];
  configuracoes: {
    pastoral_id: number | null;
    version: number;
    modelos: { id: number; nome: string }[];
  }[];
  pessoas: {
    id: number;
    nome: string;
    pastoral_id: number | null;
    tem_conta: boolean;
    conta_ativa: boolean | null;
  }[];
  nomeacoes: {
    id: number;
    version: number;
    usuario_id: number;
    pessoa_id: number;
    membro_id?: number;
    nome: string;
    pastoral_id: number | null;
    modelo_nome: string;
  }[];
}
export interface EscolhaCoordenacao {
  membro_id?: number;
  pessoa_id?: number;
  pessoa?: { nome_completo: string; data_nascimento: string; telefone?: string };
  pastoral_id?: number;
  nomeacao_id?: number;
  grupo_id: number;
  email?: string;
  previa?: string;
}
export interface PreviaCoordenacao {
  previa: string;
  nome: string;
  modelo_nome: string;
  cria_conta: boolean;
  permissoes: Concessao[];
}
export interface CoordenacoesApi {
  carregar(): Observable<DadosCoordenacoes>;
  configurar(pastoral: number | null, grupos: number[], version: number): Observable<unknown>;
  previa(escolha: EscolhaCoordenacao): Observable<PreviaCoordenacao>;
  nomear(escolha: EscolhaCoordenacao): Observable<unknown>;
  retirar(id: number, version: number): Observable<unknown>;
}
export const COORDENACOES_API = new InjectionToken<CoordenacoesApi>('COORDENACOES_API', {
  factory: () => inject(HttpCoordenacoesApi),
});
@Injectable({ providedIn: 'root' })
export class HttpCoordenacoesApi implements CoordenacoesApi {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/coordenacoes`;
  carregar() {
    return this.http.get<DadosCoordenacoes>(`${this.base}/`);
  }
  configurar(pastoral: number | null, grupos: number[], version: number) {
    return this.http.put(`${this.base}/configuracao/`, { grupos, version });
  }
  previa(escolha: EscolhaCoordenacao) {
    return this.http.post<PreviaCoordenacao>(`${this.base}/previa/`, escolha);
  }
  nomear(escolha: EscolhaCoordenacao) {
    return this.http.post(`${this.base}/nomear/`, escolha);
  }
  retirar(id: number, version: number) {
    return this.http.post(`${this.base}/${id}/retirar/`, { version });
  }
}
