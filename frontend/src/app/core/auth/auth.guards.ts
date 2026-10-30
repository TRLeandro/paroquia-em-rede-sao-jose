import { inject } from '@angular/core';
import { CanActivateFn, CanActivateChildFn, Router } from '@angular/router';
import { map } from 'rxjs';
import { AuthService } from './auth.service';
import { hasRole } from './permissions';
export const authGuard: CanActivateFn & CanActivateChildFn = (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.ensureSession().pipe(
    map((user) => {
      if (!hasRole(user))
        return router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
      // Sem o aceite do termo LGPD, nenhuma outra tela abre.
      if (user?.precisa_aceitar_lgpd)
        return router.createUrlTree(['/aceite-lgpd'], { queryParams: { returnUrl: state.url } });
      return true;
    }),
  );
};
export const lgpdGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.ensureSession().pipe(
    map((user) => {
      if (!hasRole(user))
        return router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
      return user?.precisa_aceitar_lgpd ? true : router.createUrlTree(['/dashboard']);
    }),
  );
};
export const roleGuard: CanActivateFn = (route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.ensureSession().pipe(
    map((user) => {
      if (!hasRole(user))
        return router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
      if (hasRole(user, route.data['roles'] ?? [])) return true;
      auth.notice.set('Você não possui permissão para acessar esta página.');
      return router.createUrlTree(['/dashboard']);
    }),
  );
};
export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth
    .ensureSession()
    .pipe(map((user) => (hasRole(user) ? router.createUrlTree(['/dashboard']) : true)));
};
