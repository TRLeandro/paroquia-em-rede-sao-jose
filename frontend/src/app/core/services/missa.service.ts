import { inject, Injectable, InjectionToken } from '@angular/core';
import { tap } from 'rxjs';
import { AuthService, SessionChangedError } from '../auth/auth.service';
import { FiltroMissas } from '../models/missa.model';
import { createMissaBackend, MissaBackend } from './missa-backend';

export const MISSA_BACKEND = new InjectionToken<MissaBackend>('MISSA_BACKEND', {
  factory: createMissaBackend,
});
@Injectable({ providedIn: 'root' })
export class MissaService {
  private readonly backend = inject(MISSA_BACKEND);
  private readonly auth = inject(AuthService);
  listar(filtro: FiltroMissas) {
    const version = this.auth.sessionVersion;
    return this.backend.listar(filtro).pipe(
      tap(() => {
        if (this.auth.sessionVersion !== version) throw new SessionChangedError();
      }),
    );
  }
}
