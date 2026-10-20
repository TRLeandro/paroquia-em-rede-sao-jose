import { DestroyRef, Injectable, InjectionToken, inject, signal } from '@angular/core';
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
import { AuthResponse, AuthUser, Credentials, tokenExpiry, validUser } from './auth.models';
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
      if ((event.key === this.storageKey && event.newValue === null) || event.key === null)
        this.logout();
    };
    window.addEventListener('storage', listener);
    inject(DestroyRef).onDestroy(() => window.removeEventListener('storage', listener));
  }
  login(credentials: Credentials): Observable<AuthUser> {
    return defer(() => {
      this.reset();
      const version = this.epoch;
      return this.api.login(credentials).pipe(
        map((response) => {
          this.checkVersion(version);
          this.commit(response);
          return this.currentUser()!;
        }),
      );
    });
  }
  recuperarSenha(email: string) {
    return this.api.recover(email);
  }
  ensureSession(): Observable<AuthUser | null> {
    if (!this.session) return of(null);
    if (tokenExpiry(this.session.access) <= Date.now())
      return this.refreshToken().pipe(
        map(() => this.currentUser()),
        catchError(() => of(null)),
      );
    if (this.currentUser()) return of(this.currentUser());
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
    this.reset();
    this.notice.set(message);
    void this.router.navigate(['/login']);
  }
  private checkVersion(version: number) {
    if (version !== this.epoch) throw new SessionChangedError('A sessão mudou.');
  }
  private commit(response: AuthResponse) {
    if (
      !validUser(response.user) ||
      response.user.perfil === 'MEMBRO' ||
      tokenExpiry(response.access) <= Date.now() ||
      tokenExpiry(response.refresh) <= Date.now()
    )
      throw new HttpErrorResponse({ status: 401, error: { detail: 'Sessão inválida.' } });
    const { id, nome, email, perfil, pastoral_id } = response.user;
    this.session = {
      access: response.access,
      refresh: response.refresh,
      user: { id, nome, email, perfil, pastoral_id },
    };
    this.publish(this.session.user);
    this.notice.set('');
    try {
      this.storage?.setItem(this.storageKey, JSON.stringify(this.session));
    } catch {
      /* Sessão em memória. */
    }
  }
  private publish(user: AuthUser | null) {
    this.subject.next(user);
    this.userState.set(user);
  }
  private reset() {
    this.epoch++;
    this.session = null;
    this.refreshing = undefined;
    this.restoring = undefined;
    this.publish(null);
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
