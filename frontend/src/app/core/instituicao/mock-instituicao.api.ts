import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, defer, of, throwError } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { pode } from '../auth/permissions';
import { MockCalendarioApi } from '../services/mock-calendario-api';
import {
  INSTITUICAO_PADRAO,
  InstituicaoConfig,
  InstituicaoPatchPayload,
} from './instituicao.model';
import { InstituicaoBackend } from './instituicao.service';
import { normalizarCorHex, passaWcagAA } from './tema-instituicao';

const MAX_LOGO_BYTES = 256 * 1024;
const TIPOS_LOGO = new Set(['image/png', 'image/jpeg', 'image/webp']);

@Injectable({ providedIn: 'root' })
export class MockInstituicaoApi implements InstituicaoBackend {
  private readonly auth = inject(AuthService);
  private readonly calendario = inject(MockCalendarioApi);

  private estado: InstituicaoConfig = structuredClone(INSTITUICAO_PADRAO);

  private snapshot(): InstituicaoConfig {
    return {
      ...structuredClone(this.estado),
      usa_comunidades: this.calendario.temComunidadesAtivas(),
    };
  }

  private fail(status: number, code: string, detail: string) {
    return throwError(() => new HttpErrorResponse({ status, error: { code, detail } }));
  }

  obterPublico(): Observable<InstituicaoConfig> {
    return defer(() => of(this.snapshot()));
  }

  obterAdmin(): Observable<InstituicaoConfig> {
    return defer(() => {
      if (!pode(this.auth.currentUser(), 'instituicao.consultar')) {
        return this.fail(403, 'sem_permissao', 'Sem permissão para consultar.');
      }
      return of(this.snapshot());
    });
  }

  salvarAdmin(payload: InstituicaoPatchPayload): Observable<InstituicaoConfig> {
    return defer(() => {
      if (!pode(this.auth.currentUser(), 'instituicao.editar')) {
        return this.fail(403, 'sem_permissao', 'Sem permissão para editar.');
      }
      if (payload.version !== this.estado.version) {
        return this.fail(
          409,
          'conflito_versao',
          'As configurações foram alteradas por outra pessoa. Recarregue antes de salvar.',
        );
      }
      if (payload.cor_primaria !== undefined) {
        const cor = normalizarCorHex(payload.cor_primaria);
        if (!cor || !passaWcagAA(cor)) {
          return this.fail(
            400,
            'cor_invalida',
            'A cor primária deve estar em #RRGGBB com contraste WCAG AA (>= 4,5:1) contra branco.',
          );
        }
        this.estado.cor_primaria = cor;
      }
      if (payload.sistema_nome !== undefined)
        this.estado.sistema_nome = payload.sistema_nome.trim();
      if (payload.nome_curto !== undefined) this.estado.nome_curto = payload.nome_curto.trim();
      if (payload.nome_completo !== undefined)
        this.estado.nome_completo = payload.nome_completo.trim();
      if (payload.secretaria_label !== undefined)
        this.estado.secretaria_label = payload.secretaria_label.trim();
      if (payload.secretaria_contato !== undefined)
        this.estado.secretaria_contato = payload.secretaria_contato.trim();
      if (payload.lgpd_armazenamento_texto !== undefined)
        this.estado.lgpd_armazenamento_texto = payload.lgpd_armazenamento_texto.trim();
      if (payload.pdf_modelo !== undefined) this.estado.pdf_modelo = payload.pdf_modelo;
      this.estado.version += 1;
      return of(this.snapshot());
    });
  }

  restaurarPadrao(): Observable<InstituicaoConfig> {
    return defer(() => {
      if (!pode(this.auth.currentUser(), 'instituicao.editar')) {
        return this.fail(403, 'sem_permissao', 'Sem permissão para editar.');
      }
      this.estado = {
        ...structuredClone(INSTITUICAO_PADRAO),
        version: this.estado.version + 1,
      };
      return of(this.snapshot());
    });
  }

  enviarLogo(arquivo: File): Observable<InstituicaoConfig> {
    return defer(async () => {
      if (!pode(this.auth.currentUser(), 'instituicao.editar')) {
        throw new HttpErrorResponse({
          status: 403,
          error: { code: 'sem_permissao', detail: 'Sem permissão para editar.' },
        });
      }
      if (!TIPOS_LOGO.has(arquivo.type)) {
        throw new HttpErrorResponse({
          status: 400,
          error: { arquivo: ['Formato não suportado. Envie PNG, JPG ou WebP.'] },
        });
      }
      if (arquivo.size > MAX_LOGO_BYTES) {
        throw new HttpErrorResponse({
          status: 400,
          error: { arquivo: ['A imagem deve ter no máximo 256 KB.'] },
        });
      }
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result ?? ''));
        reader.onerror = () => reject(new Error('Falha ao ler imagem.'));
        reader.readAsDataURL(arquivo);
      });
      this.estado.tem_logo = true;
      this.estado.logo_url = dataUrl;
      this.estado.version += 1;
      return this.snapshot();
    });
  }

  removerLogo(): Observable<InstituicaoConfig> {
    return defer(() => {
      if (!pode(this.auth.currentUser(), 'instituicao.editar')) {
        return this.fail(403, 'sem_permissao', 'Sem permissão para editar.');
      }
      this.estado.tem_logo = false;
      this.estado.logo_url = '';
      this.estado.version += 1;
      return of(this.snapshot());
    });
  }
}
