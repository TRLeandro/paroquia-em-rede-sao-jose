import { DestroyRef, Injectable, InjectionToken, inject, signal, computed } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import {
  BehaviorSubject,
  Observable,
  catchError,
  defer,
  finalize,
  map,
  of,
  shareReplay,
  switchMap,
  tap,
  throwError,
} from 'rxjs';
import { AUTH_API, AUTH_MODE } from './auth.api';
import {
  AuthResponse,
  AuthUser,
  Credentials,
  PasswordDefinition,
  tokenExpiry,
  validUser,
  MfaChallenge,
  isMfaChallenge,
} from './auth.models';
export const SESSION_STORAGE = new InjectionToken<Storage | null>('SESSION_STORAGE', {
  factory: () => {
    try {
      return localStorage;
    } catch {
      return null;
    }
  },
});
export class SessionChangedError extends Error {}
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(AUTH_API);
  private readonly storage = inject(SESSION_STORAGE);
  private readonly mode = inject(AUTH_MODE);
  private readonly router = inject(Router);
  readonly storageKey = `paroquia.auth.v1.${this.mode}`;
  /** Dispositivo lembrado no segundo fator; sobrevive ao logout e é validado pelo servidor. */
  readonly dispositivoKey = `paroquia.mfa-dispositivo.v1.${this.mode}`;
  private session: AuthResponse | null = this.read();
  private readonly subject = new BehaviorSubject<AuthUser | null>(null);
  readonly currentUser$ = this.subject.asObservable();
  private readonly userState = signal<AuthUser | null>(null);
  readonly currentUser = this.userState.asReadonly();
  readonly notice = signal('');
  private epoch = 0;
  private refreshing?: Observable<string>;
  private restoring?: Observable<AuthUser | null>;
  get accessToken() {
    return this.session?.access ?? null;
  }
  get sessionVersion() {
    return this.epoch;
  }
  constructor() {
    const listener = (event: StorageEvent) => {
      if (event.storageArea && event.storageArea !== this.storage) return;
      if (!((event.key === this.storageKey && event.newValue === null) || event.key === null))
        return;
      try {
        // Eventos são assíncronos: outra aba pode já ter gravado uma nova sessão.
        if (this.storage?.getItem(this.storageKey)) return;
      } catch {
        /* Sem acesso ao storage, invalida somente a sessão em memória. */
      }
      this.reset(false);
      this.notice.set('');
      void this.router.navigate(['/login']);
    };
    window.addEventListener('storage', listener);
    inject(DestroyRef).onDestroy(() => window.removeEventListener('storage', listener));
  }
  /** Devolve o usuário logado ou, com segundo fator, o desafio do código enviado por e-mail. */
  login(credentials: Credentials): Observable<AuthUser | MfaChallenge> {
    return defer(() => {
      this.reset();
      const version = this.epoch;
      const dispositivo = this.lerDispositivo(credentials.email);
      return this.api.login(dispositivo ? { ...credentials, dispositivo } : credentials).pipe(
        map((response) => {
          this.checkVersion(version);
          if (isMfaChallenge(response)) return response;
          this.commit(response);
          return this.currentUser()!;
        }),
      );
    });
  }
  confirmarCodigo(desafio: string, codigo: string, lembrar = false): Observable<AuthUser> {
    return defer(() => {
      const version = this.epoch;
      return this.api.loginCodigo(desafio, codigo, lembrar).pipe(
        map((response) => {
          this.checkVersion(version);
          this.commit(response);
          if (lembrar && response.dispositivo)
            this.gravarDispositivo(response.user.email, response.dispositivo);
          return this.currentUser()!;
        }),
      );
    });
  }
  reenviarCodigo(desafio: string) {
    return this.api.reenviarCodigo(desafio);
  }
  private lerDispositivo(email: string): string | undefined {
    try {
      const salvo = JSON.parse(this.storage?.getItem(this.dispositivoKey) ?? 'null') as {
        email?: unknown;
        token?: unknown;
      } | null;
      return salvo && typeof salvo.token === 'string' && salvo.email === email.trim().toLowerCase()
        ? salvo.token
        : undefined;
    } catch {
      return undefined;
    }
  }
  private gravarDispositivo(email: string, token: string) {
    try {
      this.storage?.setItem(
        this.dispositivoKey,
        JSON.stringify({ email: email.trim().toLowerCase(), token }),
      );
    } catch {
      /* Sem storage: o código volta a ser pedido no próximo login. */
    }
  }
  recuperarSenha(email: string) {
    return this.api.recover(email);
  }
  definirSenha(definition: PasswordDefinition) {
    return this.api.definePassword(definition);
  }
  ensureSession(): Observable<AuthUser | null> {
    if (!this.session) return of(null);
    if (tokenExpiry(this.session.access) <= Date.now())
      return this.refreshToken().pipe(
        map(() => this.currentUser()),
        catchError(() => of(null)),
      );
    if (!this.restoring) {
      const version = this.epoch;
      const session = this.session;
      const request = this.api.me(session.access).pipe(
        tap((user) => {
          this.checkVersion(version);
          this.commit({ ...session, user });
        }),
        catchError((error) => {
          if (version === this.epoch && this.invalidSession(error)) this.reset();
          return of(null);
        }),
        finalize(() => {
          if (this.restoring === request) this.restoring = undefined;
        }),
        shareReplay({ bufferSize: 1, refCount: false }),
      );
      this.restoring = request;
    }
    return this.restoring;
  }
  refreshToken(): Observable<string> {
    if (this.refreshing) return this.refreshing;
    if (!this.session) return throwError(() => new Error('Sem sessão.'));
    const session = this.session;
    const version = this.epoch;
    const request = defer(() => this.api.refresh(session.refresh)).pipe(
      switchMap((tokens) => {
        this.checkVersion(version);
        return this.api.me(tokens.access).pipe(
          map((user) => ({
            access: tokens.access,
            refresh: tokens.refresh ?? session.refresh,
            user,
          })),
        );
      }),
      map((response) => {
        this.checkVersion(version);
        this.commit(response);
        return response.access;
      }),
      catchError((error) => {
        if (version === this.epoch && this.invalidSession(error))
          this.logout('Sua sessão expirou. Entre novamente.');
        return throwError(() => error);
      }),
      finalize(() => {
        if (this.refreshing === request) this.refreshing = undefined;
      }),
      shareReplay({ bufferSize: 1, refCount: false }),
    );
    this.refreshing = request;
    return request;
  }
  logout(message = '') {
    // Avisa o servidor para cancelar o refresh; se falhar, ele expira sozinho em até 12 h.
    const refresh = this.session?.refresh;
    if (refresh) this.api.logout(refresh).subscribe({ error: () => undefined });
    this.reset();
    this.notice.set(message);
    void this.router.navigate(['/login']);
  }
  /** Depois do aceite do termo LGPD, libera a navegação sem pedir novo login. */
  marcarLgpdAceito() {
    if (!this.session) return;
    this.session = { ...this.session, user: { ...this.session.user, precisa_aceitar_lgpd: false } };
    this.publish(this.session.user);
    try {
      this.storage?.setItem(this.storageKey, JSON.stringify(this.session));
    } catch {
      /* Sessão em memória. */
    }
  }
  private checkVersion(version: number) {
    if (version !== this.epoch) throw new SessionChangedError('A sessão mudou.');
  }
  private commit(response: AuthResponse) {
    if (
      !validUser(response.user) ||
      tokenExpiry(response.access) <= Date.now() ||
      tokenExpiry(response.refresh) <= Date.now()
    )
      throw new HttpErrorResponse({ status: 401, error: { detail: 'Sessão inválida.' } });
    const u = response.user;
    this.session = {
      access: response.access,
      refresh: response.refresh,
      user: {
        id: u.id,
        nome_completo: u.nome_completo,
        email: u.email,
        raiz: u.raiz,
        conta_ativa: u.conta_ativa,
        ...(u.pessoa_id == null ? {} : { pessoa_id: u.pessoa_id }),
        ...(u.precisa_aceitar_lgpd == null ? {} : { precisa_aceitar_lgpd: u.precisa_aceitar_lgpd }),
        permissoes: u.permissoes.map((p) => ({
          codigo: p.codigo,
          permitido: p.permitido,
          todas_pastorais: p.todas_pastorais,
          pastorais: [...p.pastorais],
        })),
      },
    };
    this.publish(this.session.user);
    this.notice.set('');
    try {
      this.storage?.setItem(this.storageKey, JSON.stringify(this.session));
    } catch {
      /* Sessão em memória. */
    }
  }
  atualizarIdentidade(): Observable<AuthUser | null> {
    this.restoring = undefined;
    return this.ensureSession();
  }
  private publish(user: AuthUser | null) {
    this.userState.set(user);
    this.subject.next(this.currentUser());
  }
  private reset(clearStorage = true) {
    this.epoch++;
    this.session = null;
    this.refreshing = undefined;
    this.restoring = undefined;
    this.publish(null);
    if (!clearStorage) return;
    try {
      this.storage?.removeItem(this.storageKey);
    } catch {
      /* Storage indisponível. */
    }
  }
  private invalidSession(error: unknown) {
    return error instanceof HttpErrorResponse && [400, 401, 403].includes(error.status);
  }
  private read(): AuthResponse | null {
    try {
      const value = this.storage?.getItem(this.storageKey);
      if (!value) return null;
      const data = JSON.parse(value) as AuthResponse;
      if (
        !validUser(data.user) ||
        typeof data.access !== 'string' ||
        typeof data.refresh !== 'string' ||
        !tokenExpiry(data.access) ||
        tokenExpiry(data.refresh) <= Date.now()
      )
        throw new Error('Sessão corrompida.');
      return data;
    } catch {
      try {
        this.storage?.removeItem(this.storageKey);
      } catch {
        /* Storage indisponível. */
      }
      return null;
    }
  }
}
