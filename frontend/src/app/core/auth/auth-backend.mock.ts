import { environment } from '../../../environments/environment';
import { CALENDARIO_API } from '../services/calendario-api';
import { MockCalendarioApi } from '../services/mock-calendario-api';
import { MEMBRO_BACKEND } from '../services/membro.service';
import { MockMembroBackend } from '../services/mock-membro.backend';
import { PERFIS_API } from '../../features/perfis/perfis.api';
import { MockPerfisApi } from '../../features/perfis/mock-perfis.api';
import { Provider } from '@angular/core';
import { AUTH_API } from './auth.api';
import { MockAuthApi } from './mock-auth.api';
export const authBackendProviders: Provider[] = environment.useMock
  ? [
      { provide: CALENDARIO_API, useExisting: MockCalendarioApi },
      { provide: MEMBRO_BACKEND, useExisting: MockMembroBackend },
      { provide: AUTH_API, useExisting: MockAuthApi },
      { provide: PERFIS_API, useExisting: MockPerfisApi },
    ]
  : [];
