import { DOCUMENT } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Injectable, InjectionToken, computed, inject, signal } from '@angular/core';
import { Observable, firstValueFrom, of, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  INSTITUICAO_PADRAO,
  InstituicaoConfig,
  InstituicaoPatchPayload,
} from './instituicao.model';
import { aplicarTemaInstituicao } from './tema-instituicao';

export interface InstituicaoBackend {
  obterPublico(): Observable<InstituicaoConfig>;
  obterAdmin(): Observable<InstituicaoConfig>;
  salvarAdmin(payload: InstituicaoPatchPayload): Observable<InstituicaoConfig>;
  restaurarPadrao(): Observable<InstituicaoConfig>;
  enviarLogo(arquivo: File): Observable<InstituicaoConfig>;
  removerLogo(): Observable<InstituicaoConfig>;
}

/** Fornecido somente na configuração mock (auth-backend.mock.ts); produção nunca importa mocks. */
export const INSTITUICAO_MOCK = new InjectionToken<InstituicaoBackend>('INSTITUICAO_MOCK');

@Injectable({ providedIn: 'root' })
export class InstituicaoService {
  private readonly http = inject(HttpClient, { optional: true });
  private readonly doc = inject(DOCUMENT);
  private readonly mock = inject(INSTITUICAO_MOCK, { optional: true });

  private readonly _config = signal<InstituicaoConfig>(structuredClone(INSTITUICAO_PADRAO));
  readonly config = this._config.asReadonly();

  readonly sistemaNome = computed(() => this._config().sistema_nome);
  readonly nomeCurto = computed(() => this._config().nome_curto);
  readonly nomeCompleto = computed(() => this._config().nome_completo);
  readonly secretariaLabel = computed(() => this._config().secretaria_label);
  readonly secretariaContato = computed(() => this._config().secretaria_contato);
  readonly lgpdArmazenamentoTexto = computed(() => this._config().lgpd_armazenamento_texto);
  readonly corPrimaria = computed(() => this._config().cor_primaria);
  readonly pdfModelo = computed(() => this._config().pdf_modelo);
  readonly temLogo = computed(() => this._config().tem_logo);
  readonly logoUrl = computed(() => this._config().logo_url);
  readonly usaComunidades = computed(() => this._config().usa_comunidades);

  private readonly basePublico = `${environment.apiUrl}/publico/instituicao/`;
  private readonly baseAdmin = `${environment.apiUrl}/configuracoes/instituicao/`;

  async carregar(): Promise<void> {
    if (this.mock) {
      const cfg = await firstValueFrom(this.mock.obterPublico());
      this.aplicar(cfg);
      return;
    }
    if (!this.http) {
      this.aplicar(this._config());
      return;
    }
    try {
      const cfg = await firstValueFrom(this.http.get<InstituicaoConfig>(this.basePublico));
      this.aplicar(cfg);
    } catch {
      // Falha na rede no boot: aplica padrão seguro para não travar a inicialização da aplicação.
      this.aplicar(INSTITUICAO_PADRAO);
    }
  }

  private resolverLogoUrl(url?: string): string {
    const limpa = (url ?? '').trim();
    if (!limpa) return '';
    if (
      limpa.startsWith('data:') ||
      limpa.startsWith('blob:') ||
      limpa.startsWith('http://') ||
      limpa.startsWith('https://')
    ) {
      return limpa;
    }
    if (limpa.startsWith('/')) {
      try {
        const base = this.doc.baseURI || 'http://localhost/';
        const api = new URL(environment.apiUrl, base);
        const atual = new URL(base);
        if (api.origin !== atual.origin) {
          return `${api.origin}${limpa}`;
        }
      } catch {
        return limpa;
      }
    }
    return limpa;
  }

  aplicar(cfg: InstituicaoConfig): void {
    const merged: InstituicaoConfig = {
      ...INSTITUICAO_PADRAO,
      ...cfg,
      sistema_nome: cfg.sistema_nome?.trim() || INSTITUICAO_PADRAO.sistema_nome,
      nome_curto: cfg.nome_curto?.trim() || INSTITUICAO_PADRAO.nome_curto,
      nome_completo: cfg.nome_completo?.trim() || INSTITUICAO_PADRAO.nome_completo,
      secretaria_label: cfg.secretaria_label?.trim() || INSTITUICAO_PADRAO.secretaria_label,
      secretaria_contato: cfg.secretaria_contato?.trim() || INSTITUICAO_PADRAO.secretaria_contato,
      lgpd_armazenamento_texto:
        cfg.lgpd_armazenamento_texto?.trim() || INSTITUICAO_PADRAO.lgpd_armazenamento_texto,
      cor_primaria: cfg.cor_primaria?.trim() || INSTITUICAO_PADRAO.cor_primaria,
      pdf_modelo: cfg.pdf_modelo === 'grade_pastorais' ? 'grade_pastorais' : 'padrao',
      logo_url: this.resolverLogoUrl(cfg.logo_url),
    };
    this._config.set(merged);
    aplicarTemaInstituicao(merged.cor_primaria, this.doc);
    this.doc.title = merged.sistema_nome;
    const desc = this.doc.querySelector('meta[name="description"]');
    if (desc) {
      desc.setAttribute(
        'content',
        `Sistema de gestão de pastorais e escalas litúrgicas: ${merged.nome_completo}`,
      );
    }
  }

  obterAdmin(): Observable<InstituicaoConfig> {
    if (this.mock) {
      return this.mock.obterAdmin().pipe(tap((cfg) => this.aplicar(cfg)));
    }
    if (!this.http) {
      return of(this._config());
    }
    return this.http.get<InstituicaoConfig>(this.baseAdmin).pipe(tap((cfg) => this.aplicar(cfg)));
  }

  salvarAdmin(payload: InstituicaoPatchPayload): Observable<InstituicaoConfig> {
    if (this.mock) {
      return this.mock.salvarAdmin(payload).pipe(tap((cfg) => this.aplicar(cfg)));
    }
    return this.http!.patch<InstituicaoConfig>(this.baseAdmin, payload).pipe(
      tap((cfg) => this.aplicar(cfg)),
    );
  }

  restaurarPadrao(): Observable<InstituicaoConfig> {
    if (this.mock) {
      return this.mock.restaurarPadrao().pipe(tap((cfg) => this.aplicar(cfg)));
    }
    return this.http!.post<InstituicaoConfig>(`${this.baseAdmin}restaurar/`, {}).pipe(
      tap((cfg) => this.aplicar(cfg)),
    );
  }

  enviarLogo(arquivo: File): Observable<InstituicaoConfig> {
    if (this.mock) {
      return this.mock.enviarLogo(arquivo).pipe(tap((cfg) => this.aplicar(cfg)));
    }
    const corpo = new FormData();
    corpo.append('arquivo', arquivo);
    return this.http!.post<InstituicaoConfig>(`${this.baseAdmin}logo/`, corpo).pipe(
      tap((cfg) => this.aplicar(cfg)),
    );
  }

  removerLogo(): Observable<InstituicaoConfig> {
    if (this.mock) {
      return this.mock.removerLogo().pipe(tap((cfg) => this.aplicar(cfg)));
    }
    return this.http!.delete<InstituicaoConfig>(`${this.baseAdmin}logo/`).pipe(
      tap((cfg) => this.aplicar(cfg)),
    );
  }

  atualizarUsaComunidades(ativa: boolean): void {
    this._config.update((atual) => ({ ...atual, usa_comunidades: ativa }));
  }
}
