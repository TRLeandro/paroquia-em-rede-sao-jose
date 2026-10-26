import { inject, Injectable, InjectionToken } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { AuthService, SessionChangedError } from '../auth/auth.service';
import {
  ContextoCandidatos,
  ConvocacaoEscrita,
  FiltroMissas,
  MissaEscrita,
} from '../models/missa.model';
import { createMissaBackend, MissaBackend } from './missa-backend';

export const MISSA_BACKEND = new InjectionToken<MissaBackend>('MISSA_BACKEND', {
  factory: createMissaBackend,
});
@Injectable({ providedIn: 'root' })
export class MissaService {
  private readonly backend = inject(MISSA_BACKEND);
  private readonly auth = inject(AuthService);
  readonly capacidades = this.backend.capacidades;
  readonly simulado = this.backend.simulado;
  private proteger<T>(resposta: Observable<T>) {
    const version = this.auth.sessionVersion;
    return resposta.pipe(
      tap(() => {
        if (this.auth.sessionVersion !== version) throw new SessionChangedError();
      }),
    );
  }
  obter(id: number) {
    return this.proteger(this.backend.obter(id));
  }
  criar(dados: MissaEscrita) {
    return this.proteger(this.backend.criar(dados));
  }
  atualizar(id: number, dados: MissaEscrita) {
    return this.proteger(this.backend.atualizar(id, dados));
  }
  excluir(id: number) {
    return this.proteger(this.backend.excluir(id));
  }
  candidatos(contexto: ContextoCandidatos) {
    return this.proteger(this.backend.candidatos(contexto));
  }
  convocar(id: number, dados: ConvocacaoEscrita) {
    return this.proteger(this.backend.convocar(id, dados));
  }
  listar(filtro: FiltroMissas) {
    const version = this.auth.sessionVersion;
    return this.backend.listar(filtro).pipe(
      tap(() => {
        if (this.auth.sessionVersion !== version) throw new SessionChangedError();
      }),
    );
  }
}
