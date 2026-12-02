import { registerLocaleData } from '@angular/common';
import pt from '@angular/common/locales/pt';
import { LOCALE_ID } from '@angular/core';
registerLocaleData(pt);
import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import {
  PreloadAllModules,
  provideRouter,
  withComponentInputBinding,
  withPreloading,
} from '@angular/router';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { jwtInterceptor } from './core/auth/jwt.interceptor';
import { carregamentoInterceptor, memoriaTelasInterceptor } from './core/carregamento/carregamento';
import { authBackendProviders } from './core/auth/auth-backend';
import { InstituicaoService } from './core/instituicao/instituicao.service';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    { provide: LOCALE_ID, useValue: 'pt-BR' },
    ...authBackendProviders,
    provideBrowserGlobalErrorListeners(),
    provideAppInitializer(() => inject(InstituicaoService).carregar()),
    provideRouter(routes, withComponentInputBinding(), withPreloading(PreloadAllModules)),
    provideHttpClient(
      withFetch(),
      withInterceptors([carregamentoInterceptor, memoriaTelasInterceptor, jwtInterceptor]),
    ),
  ],
};
