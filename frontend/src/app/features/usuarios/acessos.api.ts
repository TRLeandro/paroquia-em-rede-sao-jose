import { inject, Injectable, InjectionToken } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Concessao } from '../../core/auth/auth.models';
export interface PermissaoCatalogo {
  codigo: string;
  nome: string;
  alcance: string;
  dependencias: readonly string[];
}
export const TELAS_PERMISSOES: readonly { nome: string; prefixos: readonly string[] }[] = [
  { nome: 'Painel geral', prefixos: ['painel'] },
  { nome: 'Membros', prefixos: ['membros', 'coordenacoes', 'lgpd'] },
  { nome: 'Missas', prefixos: ['calendario', 'coleta', 'missas', 'horarios'] },
  { nome: 'Escalas', prefixos: ['escalas', 'disponibilidades'] },
  { nome: 'Última hora', prefixos: ['convocacoes'] },
  { nome: 'Usuários e grupos', prefixos: ['acessos'] },
  { nome: 'Configurações, identidade da paróquia e escala', prefixos: ['instituicao'] },
  { nome: 'Configurações, comunidades e capelas', prefixos: ['comunidades'] },
  { nome: 'Configurações, calendário litúrgico', prefixos: ['liturgia'] },
  { nome: 'Configurações, pastorais e funções', prefixos: ['pastorais', 'funcoes'] },
  { nome: 'Configurações, mensagens do WhatsApp', prefixos: ['mensagens'] },
  { nome: 'WhatsApp, aviso e reconexão', prefixos: ['whatsapp'] },
];
export const ORDEM_ASSUNTOS: readonly (readonly string[])[] = TELAS_PERMISSOES.map(
  (t) => t.prefixos,
);
export function telaPermissao(codigo: string): string {
  const i = assuntoPermissao(codigo);
  return TELAS_PERMISSOES[i]?.nome ?? 'Outras';
}
export function assuntoPermissao(codigo: string): number {
  const prefixo = codigo.split('.')[0];
  const i = ORDEM_ASSUNTOS.findIndex((grupo) => grupo.includes(prefixo));
  return i < 0 ? ORDEM_ASSUNTOS.length : i;
}
/** Aproxima permissões do mesmo assunto; dentro do assunto mantém a ordem do catálogo. */
export function ordenarPermissoes(catalogo: readonly PermissaoCatalogo[]): PermissaoCatalogo[] {
  return catalogo
    .map((p, i) => ({ p, i }))
    .sort((a, b) => assuntoPermissao(a.p.codigo) - assuntoPermissao(b.p.codigo) || a.i - b.i)
    .map(({ p }) => p);
}
export interface CatalogoAcessos {
  permissoes: PermissaoCatalogo[];
  pastorais: { id: number; nome: string }[];
  pessoas: { id: number; nome_completo: string }[];
}
export interface Conta {
  id: number;
  pessoa_id: number;
  nome_completo: string;
  email: string;
  data_nascimento?: string;
  telefone?: string;
  pessoa_version?: number;
  conta_ativa: boolean;
  version: number;
  permissoes: Concessao[];
  coordenacoes?: { id: number; pastoral_id: number | null; modelo_nome: string }[];
  /** Acessos vindos de Membros: valem além das permissões gravadas na conta. */
  acessos_por_nomeacao?: {
    nomeacao_id: number;
    modelo_nome: string;
    codigo: string;
    todas_pastorais: boolean;
    pastorais: number[];
  }[];
  ultimo_modelo_id?: number | null;
  ultimo_modelo_nome?: string;
}
export interface Grupo {
  id: number;
  nome: string;
  version: number;
  permissoes: Concessao[];
}
export interface PreviaGrupo {
  antes: Concessao[];
  depois: Concessao[];
  grupo_nome: string;
  previa: string;
}
export interface AcessosApi {
  catalogo(): Observable<CatalogoAcessos>;
  usuarios(): Observable<Conta[]>;
  usuario(id: number): Observable<Conta>;
  grupos(): Observable<Grupo[]>;
  salvarUsuario(body: Record<string, unknown>, id?: number): Observable<Conta>;
  salvarGrupo(body: Record<string, unknown>, id?: number): Observable<Grupo>;
  atividade(conta: Conta, ativo: boolean): Observable<Conta>;
  excluir(tipo: 'usuarios' | 'grupos', id: number, version: number): Observable<unknown>;
  aplicar(
    id: number,
    grupo: number,
    previa?: string,
    confirmar?: boolean,
  ): Observable<PreviaGrupo | Conta>;
}
export const ACESSOS_API = new InjectionToken<AcessosApi>('ACESSOS_API', {
  factory: () => inject(HttpAcessosApi),
});
@Injectable({ providedIn: 'root' })
export class HttpAcessosApi implements AcessosApi {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiUrl;
  catalogo() {
    return this.http.get<CatalogoAcessos>(`${this.base}/acessos/catalogo/`);
  }
  usuarios() {
    return this.http.get<Conta[]>(`${this.base}/usuarios/`);
  }
  usuario(id: number) {
    return this.http.get<Conta>(`${this.base}/usuarios/${id}/`);
  }
  grupos() {
    return this.http.get<Grupo[]>(`${this.base}/grupos/`);
  }
  salvarUsuario(body: Record<string, unknown>, id?: number) {
    return id
      ? this.http.patch<Conta>(`${this.base}/usuarios/${id}/`, body)
      : this.http.post<Conta>(`${this.base}/usuarios/`, body);
  }
  salvarGrupo(body: Record<string, unknown>, id?: number) {
    return id
      ? this.http.patch<Grupo>(`${this.base}/grupos/${id}/`, body)
      : this.http.post<Grupo>(`${this.base}/grupos/`, body);
  }
  atividade(conta: Conta, ativo: boolean) {
    return this.http.post<Conta>(`${this.base}/usuarios/${conta.id}/atividade/`, {
      conta_ativa: ativo,
      version: conta.version,
    });
  }
  excluir(tipo: 'usuarios' | 'grupos', id: number, version: number) {
    return this.http.delete(`${this.base}/${tipo}/${id}/`, { body: { version } });
  }
  aplicar(id: number, grupo: number, previa?: string, confirmar = false) {
    return this.http.post<PreviaGrupo | Conta>(`${this.base}/usuarios/${id}/aplicar-grupo/`, {
      grupo_id: grupo,
      previa,
      confirmar_perda_gestao: confirmar,
    });
  }
}
