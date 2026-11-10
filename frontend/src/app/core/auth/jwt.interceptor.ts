import { inject } from '@angular/core';
import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { catchError, switchMap, throwError, of } from 'rxjs';
import { environment } from '../../../environments/environment';
import { BYPASS_AUTH } from './auth.api';
import { AuthService, SessionChangedError } from './auth.service';
import { CsrfService } from './csrf.service';
import { ConfirmacaoService } from './confirmacao.service';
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
  if (!isApiUrl(request.url)) return next(request);
  const path = new URL(request.url, document.baseURI).pathname;
  if (path.includes('/publico/'))
    return next(request.clone({ withCredentials: false, credentials: 'omit' }));
  const csrf = inject(CsrfService);
  const auth = inject(AuthService);
  const confirmacao = inject(ConfirmacaoService);
  const version = auth.sessionVersion;
  const credentialVersion = auth.credentialVersion;
  const send = (csrfToken?: string) => {
    const secured = request.clone({
      withCredentials: true,
      ...(csrfToken ? { setHeaders: { 'X-CSRFToken': csrfToken } } : {}),
    });
    return next(secured).pipe(
      catchError((error) => {
        if (
          error instanceof HttpErrorResponse &&
          error.status === 403 &&
          (error.error?.code === 'confirmacao_necessaria' ||
            error.error?.code === 'confirmacao_senha_necessaria') &&
          !request.context.get(BYPASS_AUTH)
        ) {
          return confirmacao
            .solicitar(error.error?.code === 'confirmacao_senha_necessaria')
            .pipe(
              switchMap((ok) =>
                ok && version === auth.sessionVersion ? next(secured) : throwError(() => error),
              ),
            );
        }
        if (
          !(error instanceof HttpErrorResponse) ||
          error.status !== 401 ||
          request.context.get(BYPASS_AUTH)
        )
          return throwError(() => error);
        if (version !== auth.sessionVersion)
          return throwError(() => new SessionChangedError('A sessão mudou.'));
        const renewed = credentialVersion !== auth.credentialVersion ? of('') : auth.refreshToken();
        return renewed.pipe(
          switchMap(() =>
            next(secured).pipe(
              catchError((retryError) => {
                if (
                  retryError instanceof HttpErrorResponse &&
                  retryError.status === 401 &&
                  version === auth.sessionVersion
                )
                  auth.logout('Sua sessão expirou. Entre novamente.');
                return throwError(() => retryError);
              }),
            ),
          ),
        );
      }),
    );
  };
  return ['GET', 'HEAD', 'OPTIONS'].includes(request.method)
    ? send()
    : csrf.token().pipe(switchMap(send));
};
