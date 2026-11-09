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
  throwError,
} from 'rxjs';
import { AUTH_API, AUTH_MODE } from './auth.api';
import {
  AuthResponse,
  AuthUser,
  Credentials,
  PasswordDefinition,
  MfaChallenge,
  isMfaChallenge,
  validUser,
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
  readonly storageKey = `paroquia.auth-event.v2.${this.mode}`;
  private readonly userState = signal<AuthUser | null>(null);
  private readonly subject = new BehaviorSubject<AuthUser | null>(null);
  readonly currentUser$ = this.subject.asObservable();
  readonly currentUser = this.userState.asReadonly();
  readonly notice = signal('');
  readonly logoutFalhou = signal(false);
  readonly navegadorEsquecido = signal(false);
  private saindo = false;
  private epoch = 0;
  private renovacao = 0;
  get credentialVersion() {
    return this.renovacao;
  }
  private refreshing?: Observable<string>;
  private restoring?: Observable<AuthUser | null>;
  get sessionVersion() {
    return this.epoch;
  }
  constructor() {
    try {
      // Migração: nunca restaurar credenciais legadas acessíveis ao JavaScript.
      for (const mode of ['http', 'mock']) {
        this.storage?.removeItem(`paroquia.auth.v1.${mode}`);
        this.storage?.removeItem(`paroquia.mfa-dispositivo.v1.${mode}`);
      }
    } catch {
      /* Armazenamento indisponível: sessão continua exclusivamente no servidor. */
    }
    const listener = (event: StorageEvent) => {
      if (event.storageArea && event.storageArea !== this.storage) return;
      if (event.key !== this.storageKey || !event.newValue) return;
      try {
        if (this.storage?.getItem(this.storageKey) !== event.newValue) return;
        const tipo = JSON.parse(event.newValue).tipo;
        this.reset();
        this.saindo = tipo === 'logout';
        if (this.saindo) void this.router.navigate(['/login']);
        else this.ensureSession().subscribe();
      } catch {
        /* Eventos não são credenciais nem fonte de autorização. */
      }
    };
    window.addEventListener('storage', listener);
    inject(DestroyRef).onDestroy(() => window.removeEventListener('storage', listener));
  }
  login(credentials: Credentials): Observable<AuthUser | MfaChallenge> {
    return defer(() => {
      this.saindo = false;
      this.logoutFalhou.set(false);
      this.reset();
      const version = this.epoch;
      return this.api.login(credentials).pipe(
        map((response) => {
          this.checkVersion(version);
          if (isMfaChallenge(response)) return response;
          this.navegadorEsquecido.set(false);
          this.commit(response);
          this.notice.set('');
          this.broadcast('login');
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
          this.navegadorEsquecido.set(false);
          this.commit(response);
          this.notice.set('');
          this.broadcast('login');
          return this.currentUser()!;
        }),
      );
    });
  }
  reenviarCodigo(desafio: string) {
    return this.api.reenviarCodigo(desafio);
  }
  revogarNavegador() {
    return this.api.revogarNavegador().pipe(
      map((response) => {
        this.navegadorEsquecido.set(true);
        return response;
      }),
    );
  }
  recuperarSenha(email: string) {
    return this.api.recover(email);
  }
  definirSenha(definition: PasswordDefinition) {
    return this.api.definePassword(definition);
  }
  ensureSession(): Observable<AuthUser | null> {
    if (this.saindo) return of(null);
    if (!this.restoring) {
      const version = this.epoch;
      const request = this.api.me().pipe(
        catchError((error) =>
          error instanceof HttpErrorResponse && error.status === 401 && version === this.epoch
            ? this.refreshToken().pipe(switchMap(() => this.api.me()))
            : throwError(() => error),
        ),
        map((user) => {
          this.checkVersion(version);
          this.commit({ user });
          return user;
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
    const version = this.epoch;
    const tinhaIdentidade = !!this.currentUser();
    const request = defer(() => this.api.refresh()).pipe(
      map(() => {
        this.checkVersion(version);
        this.renovacao++;
        return '';
      }),
      catchError((error) => {
        if (version === this.epoch && this.invalidSession(error)) {
          this.reset();
          if (tinhaIdentidade) {
            this.notice.set('Sua sessão expirou. Entre novamente.');
            void this.router.navigate(['/login']);
          }
        }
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
    this.saindo = true;
    this.logoutFalhou.set(false);
    this.reset();
    this.broadcast('logout');
    this.notice.set(message);
    this.api.logout().subscribe({
      next: () => {
        this.saindo = false;
        void this.router.navigate(['/login']);
      },
      error: () => {
        this.logoutFalhou.set(true);
        this.notice.set('Não foi possível confirmar a saída no servidor. Tente sair novamente.');
        void this.router.navigate(['/login']);
      },
    });
  }
  marcarLgpdAceito() {
    const user = this.currentUser();
    if (user) this.publish({ ...user, precisa_aceitar_lgpd: false });
  }
  atualizarIdentidade() {
    this.restoring = undefined;
    return this.ensureSession();
  }
  private checkVersion(version: number) {
    if (version !== this.epoch) throw new SessionChangedError('A sessão mudou.');
  }
  private commit(response: AuthResponse) {
    if (!validUser(response.user)) throw new HttpErrorResponse({ status: 401 });
    this.publish(structuredClone(response.user));
  }
  private publish(user: AuthUser | null) {
    this.userState.set(user);
    this.subject.next(user);
  }
  private reset() {
    this.epoch++;
    this.refreshing = undefined;
    this.restoring = undefined;
    this.publish(null);
  }
  private invalidSession(error: unknown) {
    return error instanceof HttpErrorResponse && [400, 401, 403].includes(error.status);
  }
  private broadcast(tipo: string) {
    try {
      this.storage?.setItem(this.storageKey, JSON.stringify({ tipo, evento: crypto.randomUUID() }));
    } catch {
      /* A API continua sendo a autoridade mesmo sem comunicação entre abas. */
    }
  }
}
