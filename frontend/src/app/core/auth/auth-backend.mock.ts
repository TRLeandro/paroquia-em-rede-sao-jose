import { PERFIS_API } from '../../features/perfis/perfis.api';
import { MockPerfisApi } from '../../features/perfis/mock-perfis.api';
import { Provider } from '@angular/core';
import { AUTH_API } from './auth.api';
import { MockAuthApi } from './mock-auth.api';
export const authBackendProviders: Provider[] = [
  { provide: AUTH_API, useExisting: MockAuthApi },
  { provide: PERFIS_API, useExisting: MockPerfisApi },
];
