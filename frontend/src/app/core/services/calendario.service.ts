import { inject, Injectable, InjectionToken } from '@angular/core';
import { tap } from 'rxjs';
import { AuthService, SessionChangedError } from '../auth/auth.service';
import { CalendarioEscrita } from '../models/calendario.model';
import { CalendarioBackend, createCalendarioBackend } from './calendario-backend';

export const CALENDARIO_BACKEND = new InjectionToken<CalendarioBackend>('CALENDARIO_BACKEND', {
  factory: createCalendarioBackend,
});
@Injectable({ providedIn: 'root' })
export class CalendarioService {
  private readonly backend = inject(CALENDARIO_BACKEND);
  private readonly auth = inject(AuthService);
  readonly suportaSubmissao = this.backend.suportaSubmissao;
  private check(version: number) {
    if (this.auth.sessionVersion !== version) throw new SessionChangedError();
  }
  listar(ano: number) {
    const version = this.auth.sessionVersion;
    return this.backend.listar(ano).pipe(tap(() => this.check(version)));
  }
  criar(dados: CalendarioEscrita) {
    const version = this.auth.sessionVersion;
    return this.backend.criar(dados).pipe(tap(() => this.check(version)));
  }
  submeter(id: number) {
    const version = this.auth.sessionVersion;
    return this.backend.submeter(id).pipe(tap(() => this.check(version)));
  }
  homologar(id: number) {
    const version = this.auth.sessionVersion;
    return this.backend.homologar(id).pipe(tap(() => this.check(version)));
  }
}
