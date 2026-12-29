import { inject, Injectable, InjectionToken } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Comunidade, ComunidadeEscolha, ComunidadePayload } from '../instituicao/instituicao.model';
import { PastoralItem } from '../models/membro.model';
import {
  AnoLiturgico,
  CelebracaoLiturgica,
  Ciencia,
  CienciaMembro,
  Dashboard,
  Disponibilidade,
  Escala,
  EscalaMes,
  FuncaoExercida,
  FuncaoPastoral,
  HorarioSemanal,
  LinkLgpdItem,
  LinksColetaResponse,
  MensagemModelo,
  Missa,
  MissaPayload,
  PreviaCalendario,
} from '../models/calendario.model';
export interface CalendarioApi {
  pastorais(): Observable<PastoralItem[]>;
  pastoraisEscolha(): Observable<PastoralItem[]>;
  funcoesEscolha(): Observable<FuncaoPastoral[]>;
  salvarPastoral(body: { nome: string; version?: number }, id?: number): Observable<PastoralItem>;
  excluirPastoral(id: number): Observable<unknown>;
  meses(ano: number, mes: number): Observable<EscalaMes[]>;
  criarMes(ano: number, mes: number): Observable<EscalaMes>;
  acaoMes(
    id: number,
    acao:
      | 'gerar-missas'
      | 'homologar-calendario'
      | 'abrir-coleta'
      | 'gerar-escala-previa'
      | 'enviar-para-aprovacao'
      | 'publicar'
      | 'excluir-escala'
      | 'excluir-missas',
    body?: { fim_coleta?: string; algoritmo?: string; pastoral?: number },
  ): Observable<EscalaMes | { criadas: number; mantidas: string[] }>;
  missas(mes: number, pastoral?: number): Observable<Missa[]>;
  salvarMissa(body: MissaPayload, id?: number): Observable<Missa>;
  excluirMissa(id: number): Observable<unknown>;
  horarios(): Observable<HorarioSemanal[]>;
  salvarHorario(
    body: Omit<HorarioSemanal, 'id' | 'comunidade_nome' | 'comunidade_sigla'>,
    id?: number,
  ): Observable<HorarioSemanal>;
  excluirHorario(id: number): Observable<unknown>;
  comunidades(): Observable<Comunidade[]>;
  comunidadesEscolha(): Observable<ComunidadeEscolha[]>;
  salvarComunidade(body: ComunidadePayload, id?: number): Observable<Comunidade>;
  excluirComunidade(id: number): Observable<unknown>;
  escala(id: number, pastoral?: number): Observable<Escala>;
  escalar(id: number, membro_id: number): Observable<unknown>;
  remover(id: number, membro: number): Observable<unknown>;
  funcoes(pastoral?: number): Observable<FuncaoPastoral[]>;
  salvarFuncao(
    body: Pick<FuncaoPastoral, 'pastoral_id' | 'nome' | 'version' | 'tipos_missa'>,
    id?: number,
  ): Observable<FuncaoPastoral>;
  excluirFuncao(id: number): Observable<unknown>;
  definirFuncao(missa: number, membro: number, funcao_id: number | null): Observable<unknown>;
  mensagens(): Observable<MensagemModelo[]>;
  celebracoes(ano: number, mes?: number): Observable<CelebracaoLiturgica[]>;
  anosLiturgicos(): Observable<AnoLiturgico[]>;
  previaCalendario(arquivo: File): Observable<PreviaCalendario>;
  importarCalendario(arquivo: File): Observable<AnoLiturgico>;
  funcoesMembro(id: number): Observable<FuncaoExercida[]>;
  salvarMensagem(chave: string, texto: string): Observable<MensagemModelo>;
  restaurarMensagem(chave: string): Observable<MensagemModelo>;
  pdf(id: number, pastoral?: number, comunidade?: number): Observable<Blob>;
  ultimaHora(
    body: MissaPayload & { membros: number[]; funcoes?: Record<number, number | null> },
  ): Observable<Missa>;
  ciencias(id: number): Observable<CienciaMembro[]>;
  disponibilidade(token: string): Observable<Disponibilidade>;
  responder(token: string, missas: number[]): Observable<Disponibilidade>;
  ciencia(token: string): Observable<Ciencia>;
  confirmar(token: string): Observable<Ciencia>;
  dashboard(ano: number, mes: number, pastoral?: number): Observable<Dashboard>;
  linksColeta(mesId: number, pastoral?: number): Observable<LinksColetaResponse>;
  linksLgpd(pastoral?: number): Observable<LinkLgpdItem[]>;
  linkLgpdMembro(membroId: number): Observable<LinkLgpdItem>;
  whatsappStatus(atualizar?: boolean): Observable<WhatsAppStatus>;
  whatsappReconectar(): Observable<WhatsAppPareamento>;
}

/** Situação do WhatsApp do sistema (vigiado pelo servidor a cada 5 minutos). */
export interface WhatsAppStatus {
  estado: string;
  conectado: boolean;
  desde: string;
  verificado_em: string;
  modo?: 'manual' | 'automatico';
}
export interface WhatsAppPareamento extends WhatsAppStatus {
  qrcode: string;
  codigo: string;
}
@Injectable({ providedIn: 'root' })
export class HttpCalendarioApi implements CalendarioApi {
  private http = inject(HttpClient);
  private base = `${environment.apiUrl}/`;
  private params(pastoral?: number) {
    return pastoral ? new HttpParams().set('pastoral', pastoral) : new HttpParams();
  }
  pastorais() {
    return this.http.get<PastoralItem[]>(`${this.base}pastorais/`);
  }
  pastoraisEscolha() {
    return this.http.get<PastoralItem[]>(`${this.base}pastorais/escolha/`);
  }
  funcoesEscolha() {
    return this.http.get<FuncaoPastoral[]>(`${this.base}funcoes/escolha/`);
  }
  salvarPastoral(body: { nome: string; version?: number }, id?: number) {
    return id
      ? this.http.patch<PastoralItem>(`${this.base}pastorais/${id}/`, body)
      : this.http.post<PastoralItem>(`${this.base}pastorais/`, body);
  }
  excluirPastoral(id: number) {
    return this.http.delete(`${this.base}pastorais/${id}/`);
  }
  meses(ano: number, mes: number) {
    return this.http.get<EscalaMes[]>(`${this.base}escalas-mes/`, { params: { ano, mes } });
  }
  criarMes(ano: number, mes: number) {
    return this.http.post<EscalaMes>(`${this.base}escalas-mes/`, { ano, mes });
  }
  acaoMes(
    id: number,
    acao: Parameters<CalendarioApi['acaoMes']>[1],
    body?: { fim_coleta?: string; algoritmo?: string; pastoral?: number },
  ) {
    return this.http.post<EscalaMes | { criadas: number; mantidas: string[] }>(
      `${this.base}escalas-mes/${id}/${acao}/`,
      body ?? {},
    );
  }
  missas(mes: number, pastoral?: number) {
    return this.http.get<Missa[]>(`${this.base}missas/`, {
      params: this.params(pastoral).set('escala_mes', mes),
    });
  }
  salvarMissa(body: MissaPayload, id?: number) {
    return id
      ? this.http.patch<Missa>(`${this.base}missas/${id}/`, body)
      : this.http.post<Missa>(`${this.base}missas/`, body);
  }
  excluirMissa(id: number) {
    return this.http.delete(`${this.base}missas/${id}/`);
  }
  horarios() {
    return this.http.get<HorarioSemanal[]>(`${this.base}horarios-semanais/`);
  }
  salvarHorario(
    body: Omit<HorarioSemanal, 'id' | 'comunidade_nome' | 'comunidade_sigla'>,
    id?: number,
  ) {
    return id
      ? this.http.patch<HorarioSemanal>(`${this.base}horarios-semanais/${id}/`, body)
      : this.http.post<HorarioSemanal>(`${this.base}horarios-semanais/`, body);
  }
  excluirHorario(id: number) {
    return this.http.delete(`${this.base}horarios-semanais/${id}/`);
  }
  comunidades() {
    return this.http.get<Comunidade[]>(`${this.base}comunidades/`);
  }
  comunidadesEscolha() {
    return this.http.get<ComunidadeEscolha[]>(`${this.base}comunidades/escolha/`);
  }
  salvarComunidade(body: ComunidadePayload, id?: number) {
    return id
      ? this.http.patch<Comunidade>(`${this.base}comunidades/${id}/`, body)
      : this.http.post<Comunidade>(`${this.base}comunidades/`, body);
  }
  excluirComunidade(id: number) {
    return this.http.delete(`${this.base}comunidades/${id}/`);
  }
  escala(id: number, pastoral?: number) {
    return this.http.get<Escala>(`${this.base}escalas-mes/${id}/escala/`, {
      params: this.params(pastoral),
    });
  }
  escalar(id: number, membro_id: number) {
    return this.http.post(`${this.base}missas/${id}/escalacoes/`, { membro_id });
  }
  remover(id: number, membro: number) {
    return this.http.delete(`${this.base}missas/${id}/escalacoes/${membro}/`);
  }
  funcoes(pastoral?: number) {
    return this.http.get<FuncaoPastoral[]>(`${this.base}funcoes/`, {
      params: pastoral ? new HttpParams().set('pastoral', pastoral) : undefined,
    });
  }
  salvarFuncao(
    body: Pick<FuncaoPastoral, 'pastoral_id' | 'nome' | 'version' | 'tipos_missa'>,
    id?: number,
  ) {
    return id
      ? this.http.patch<FuncaoPastoral>(`${this.base}funcoes/${id}/`, body)
      : this.http.post<FuncaoPastoral>(`${this.base}funcoes/`, body);
  }
  excluirFuncao(id: number) {
    return this.http.delete(`${this.base}funcoes/${id}/`);
  }
  definirFuncao(missa: number, membro: number, funcao_id: number | null) {
    return this.http.patch(`${this.base}missas/${missa}/escalacoes/${membro}/funcao/`, {
      funcao_id,
    });
  }
  mensagens() {
    return this.http.get<MensagemModelo[]>(`${this.base}mensagens/`);
  }
  celebracoes(ano: number, mes?: number) {
    let params = new HttpParams().set('ano', ano);
    if (mes) params = params.set('mes', mes);
    return this.http.get<CelebracaoLiturgica[]>(`${this.base}calendario-liturgico/`, { params });
  }
  anosLiturgicos() {
    return this.http.get<AnoLiturgico[]>(`${this.base}calendario-liturgico/anos/`);
  }
  private enviarCalendario<T>(arquivo: File, confirmar: boolean) {
    const corpo = new FormData();
    corpo.append('arquivo', arquivo);
    corpo.append('confirmar', confirmar ? 'true' : 'false');
    return this.http.post<T>(`${this.base}calendario-liturgico/importar/`, corpo);
  }
  previaCalendario(arquivo: File) {
    return this.enviarCalendario<PreviaCalendario>(arquivo, false);
  }
  importarCalendario(arquivo: File) {
    return this.enviarCalendario<AnoLiturgico>(arquivo, true);
  }
  funcoesMembro(id: number) {
    return this.http.get<FuncaoExercida[]>(`${this.base}membros/${id}/funcoes/`);
  }
  salvarMensagem(chave: string, texto: string) {
    return this.http.put<MensagemModelo>(`${this.base}mensagens/${chave}/`, { texto });
  }
  restaurarMensagem(chave: string) {
    return this.http.delete<MensagemModelo>(`${this.base}mensagens/${chave}/`);
  }

  pdf(id: number, pastoral?: number, comunidade?: number) {
    let params = this.params(pastoral);
    if (comunidade) params = params.set('comunidade', comunidade);
    return this.http.get(`${this.base}escalas-mes/${id}/pdf/`, {
      params,
      responseType: 'blob',
    });
  }
  ultimaHora(body: MissaPayload & { membros: number[]; funcoes?: Record<number, number | null> }) {
    return this.http.post<Missa>(`${this.base}missas/ultima-hora/`, body);
  }
  ciencias(id: number) {
    return this.http.get<CienciaMembro[]>(`${this.base}missas/${id}/ciencias/`);
  }
  disponibilidade(token: string) {
    return this.http.get<Disponibilidade>(
      `${this.base}publico/disponibilidade/${encodeURIComponent(token)}/`,
    );
  }
  responder(token: string, missas: number[]) {
    return this.http.put<Disponibilidade>(
      `${this.base}publico/disponibilidade/${encodeURIComponent(token)}/`,
      { missas },
    );
  }
  ciencia(token: string) {
    return this.http.get<Ciencia>(`${this.base}publico/ciencia/${encodeURIComponent(token)}/`);
  }
  confirmar(token: string) {
    return this.http.post<Ciencia>(`${this.base}publico/ciencia/${encodeURIComponent(token)}/`, {});
  }
  dashboard(ano: number, mes: number, pastoral?: number) {
    return this.http.get<Dashboard>(`${this.base}dashboard/`, {
      params: this.params(pastoral).set('ano', ano).set('mes', mes),
    });
  }
  linksColeta(mesId: number, pastoral?: number) {
    return this.http.get<LinksColetaResponse>(`${this.base}escalas-mes/${mesId}/links-coleta/`, {
      params: this.params(pastoral),
    });
  }
  linksLgpd(pastoral?: number) {
    return this.http.get<LinkLgpdItem[]>(`${this.base}membros/links-lgpd/`, {
      params: this.params(pastoral),
    });
  }
  linkLgpdMembro(membroId: number) {
    return this.http.get<LinkLgpdItem>(`${this.base}membros/${membroId}/link-lgpd/`);
  }
  whatsappStatus(atualizar = false) {
    return this.http.get<WhatsAppStatus>(`${this.base}whatsapp/status/`, {
      params: atualizar ? new HttpParams().set('atualizar', 1) : new HttpParams(),
    });
  }
  whatsappReconectar() {
    return this.http.post<WhatsAppPareamento>(`${this.base}whatsapp/reconectar/`, {});
  }
}
export const CALENDARIO_API = new InjectionToken<CalendarioApi>('CALENDARIO_API', {
  factory: () => inject(HttpCalendarioApi),
});
