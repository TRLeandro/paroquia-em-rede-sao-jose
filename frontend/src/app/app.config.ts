import { registerLocaleData } from '@angular/common';
import pt from '@angular/common/locales/pt';
import { LOCALE_ID } from '@angular/core';
registerLocaleData(pt);
import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import {
  PreloadAllModules,
  provideRouter,
  withComponentInputBinding,
  withPreloading,
} from '@angular/router';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { jwtInterceptor } from './core/auth/jwt.interceptor';
import { carregamentoInterceptor, memoriaTelasInterceptor } from './core/carregamento/carregamento';
import { authBackendProviders } from './core/auth/auth-backend';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    { provide: LOCALE_ID, useValue: 'pt-BR' },
    ...authBackendProviders,
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding(), withPreloading(PreloadAllModules)),
    provideHttpClient(
      withFetch(),
      withInterceptors([carregamentoInterceptor, memoriaTelasInterceptor, jwtInterceptor]),
    ),
    provideAnimationsAsync(),
  ],
};
