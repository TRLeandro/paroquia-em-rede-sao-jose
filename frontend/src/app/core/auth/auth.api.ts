import { inject, Injectable, InjectionToken } from '@angular/core';
import { HttpClient, HttpContext, HttpContextToken } from '@angular/common/http';
import { Observable, defer, firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  AuthResponse,
  AuthUser,
  Credentials,
  DetailResponse,
  MfaChallenge,
  PasswordDefinition,
  RefreshResponse,
  ReenvioCodigo,
} from './auth.models';
let pendingAuth: Promise<unknown> = Promise.resolve();
function ordered<T>(factory: () => Observable<T>): Observable<T> {
  return defer(() => {
    const run = () => firstValueFrom(factory());
    if (typeof navigator !== 'undefined' && navigator.locks)
      return navigator.locks.request('paroquia-auth-cookie-v2', run);
    const next = pendingAuth.then(run, run);
    pendingAuth = next.catch(() => undefined);
    return next;
  });
}
export const BYPASS_AUTH = new HttpContextToken<boolean>(() => false);
export interface AuthApi {
  login(credentials: Credentials): Observable<AuthResponse | MfaChallenge>;
  loginCodigo(desafio: string, codigo: string, lembrar: boolean): Observable<AuthResponse>;
  reenviarCodigo(desafio: string): Observable<ReenvioCodigo>;
  refresh(): Observable<RefreshResponse>;
  logout(): Observable<unknown>;
  revogarNavegador(): Observable<DetailResponse>;
  me(): Observable<AuthUser>;
  recover(email: string): Observable<DetailResponse>;
  definePassword(definition: PasswordDefinition): Observable<DetailResponse>;
}
export const AUTH_MODE = new InjectionToken<'mock' | 'http'>('AUTH_MODE', {
  factory: () => environment.authMode,
});
export const AUTH_API = new InjectionToken<AuthApi>('AUTH_API', {
  factory: () => inject(HttpAuthApi),
});
@Injectable({ providedIn: 'root' })
export class HttpAuthApi implements AuthApi {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiUrl;
  private options() {
    return { context: new HttpContext().set(BYPASS_AUTH, true), withCredentials: true };
  }
  login(credentials: Credentials) {
    return ordered(() =>
      this.http.post<AuthResponse | MfaChallenge>(
        `${this.base}/auth/login/`,
        credentials,
        this.options(),
      ),
    );
  }
  loginCodigo(desafio: string, codigo: string, lembrar: boolean) {
    return ordered(() =>
      this.http.post<AuthResponse>(
        `${this.base}/auth/login/codigo/`,
        { desafio, codigo, lembrar },
        this.options(),
      ),
    );
  }
  reenviarCodigo(desafio: string) {
    return this.http.post<ReenvioCodigo>(
      `${this.base}/auth/login/codigo/reenviar/`,
      { desafio },
      this.options(),
    );
  }
  refresh() {
    return ordered(() =>
      this.http.post<RefreshResponse>(`${this.base}/auth/refresh/`, {}, this.options()),
    );
  }
  /** Revoga a sessão no servidor antes de apagar os cookies de autenticação. */
  logout() {
    return ordered(() => this.http.post(`${this.base}/auth/logout/`, {}, this.options()));
  }
  revogarNavegador() {
    return ordered(() =>
      this.http.post<DetailResponse>(`${this.base}/auth/dispositivo/revogar/`, {}, this.options()),
    );
  }
  recover(email: string) {
    return this.http.post<DetailResponse>(
      `${this.base}/auth/recuperar-senha/`,
      { email },
      this.options(),
    );
  }
  me() {
    return ordered(() => this.http.get<AuthUser>(`${this.base}/auth/me/`, this.options()));
  }
  definePassword(definition: PasswordDefinition) {
    return this.http.post<DetailResponse>(
      `${this.base}/auth/definir-senha/`,
      definition,
      this.options(),
    );
  }
}
