import { inject, Injectable, InjectionToken } from '@angular/core';
import { HttpClient, HttpContext, HttpContextToken, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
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
export const BYPASS_AUTH = new HttpContextToken<boolean>(() => false);
export interface AuthApi {
  login(credentials: Credentials): Observable<AuthResponse | MfaChallenge>;
  loginCodigo(desafio: string, codigo: string, lembrar: boolean): Observable<AuthResponse>;
  reenviarCodigo(desafio: string): Observable<ReenvioCodigo>;
  refresh(refresh: string): Observable<RefreshResponse>;
  logout(refresh: string): Observable<unknown>;
  me(access: string): Observable<AuthUser>;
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
    return { context: new HttpContext().set(BYPASS_AUTH, true) };
  }
  login(credentials: Credentials) {
    return this.http.post<AuthResponse | MfaChallenge>(
      `${this.base}/auth/login/`,
      credentials,
      this.options(),
    );
  }
  loginCodigo(desafio: string, codigo: string, lembrar: boolean) {
    return this.http.post<AuthResponse>(
      `${this.base}/auth/login/codigo/`,
      { desafio, codigo, lembrar },
      this.options(),
    );
  }
  reenviarCodigo(desafio: string) {
    return this.http.post<ReenvioCodigo>(
      `${this.base}/auth/login/codigo/reenviar/`,
      { desafio },
      this.options(),
    );
  }
  refresh(refresh: string) {
    return this.http.post<RefreshResponse>(
      `${this.base}/auth/refresh/`,
      { refresh },
      this.options(),
    );
  }
  /** Cancela o refresh no servidor (lista de bloqueio do simplejwt). */
  logout(refresh: string) {
    return this.http.post(`${this.base}/auth/logout/`, { refresh }, this.options());
  }
  recover(email: string) {
    return this.http.post<DetailResponse>(
      `${this.base}/auth/recuperar-senha/`,
      { email },
      this.options(),
    );
  }
  me(access: string) {
    return this.http.get<AuthUser>(`${this.base}/auth/me/`, {
      ...this.options(),
      headers: new HttpHeaders({ Authorization: `Bearer ${access}` }),
    });
  }
  definePassword(definition: PasswordDefinition) {
    return this.http.post<DetailResponse>(
      `${this.base}/auth/definir-senha/`,
      definition,
      this.options(),
    );
  }
}
