import { inject } from '@angular/core';
import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { catchError, switchMap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { BYPASS_AUTH } from './auth.api';
import { AuthService, SessionChangedError } from './auth.service';
export function isApiUrl(value: string): boolean {
  try {
    const target = new URL(value, document.baseURI);
    const api = new URL(environment.apiUrl, document.baseURI);
    const path = api.pathname.replace(/\/$/, '');
    return (
      target.origin === api.origin &&
      (target.pathname === path || target.pathname.startsWith(`${path}/`))
    );
  } catch {
    return false;
  }
}
export const jwtInterceptor: HttpInterceptorFn = (request, next) => {
  const path = (() => {
    try {
      return new URL(request.url, document.baseURI).pathname;
    } catch {
      return '';
    }
  })();
  if (
    !isApiUrl(request.url) ||
    /\/publico\/(disponibilidade|ciencia|lgpd)\//.test(path) ||
    request.context.get(BYPASS_AUTH) ||
    /\/auth\/(login|refresh|recuperar-senha|definir-senha)\/?$/.test(path)
  )
    return next(request);
  const auth = inject(AuthService);
  const token = auth.accessToken;
  const version = auth.sessionVersion;
  if (!token) return next(request);
  const withToken = (value: string) =>
    request.clone({ setHeaders: { Authorization: `Bearer ${value}` } });
  const retry = (value: string) =>
    next(withToken(value)).pipe(
      catchError((error) => {
        if (
          error instanceof HttpErrorResponse &&
          error.status === 401 &&
          version === auth.sessionVersion
        )
          auth.logout('Sua sessão expirou. Entre novamente.');
        return throwError(() => error);
      }),
    );
  return next(withToken(token)).pipe(
    catchError((error) => {
      if (!(error instanceof HttpErrorResponse) || error.status !== 401)
        return throwError(() => error);
      if (version !== auth.sessionVersion)
        return throwError(() => new SessionChangedError('A sessão mudou.'));
      if (auth.accessToken && auth.accessToken !== token) return retry(auth.accessToken);
      return auth.refreshToken().pipe(switchMap(retry));
    }),
  );
};
