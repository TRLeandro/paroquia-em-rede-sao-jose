import { environment } from '../../../environments/environment';
import { MVP_API } from '../services/mvp-api';
import { MockMvpApi } from '../services/mock-mvp-api';
import { MEMBRO_BACKEND } from '../services/membro.service';
import { MockMembroBackend } from '../services/mock-membro.backend';
import { PERFIS_API } from '../../features/perfis/perfis.api';
import { MockPerfisApi } from '../../features/perfis/mock-perfis.api';
import { Provider } from '@angular/core';
import { AUTH_API } from './auth.api';
import { MockAuthApi } from './mock-auth.api';
export const authBackendProviders: Provider[] = environment.useMock
  ? [
      { provide: MVP_API, useExisting: MockMvpApi },
      { provide: MEMBRO_BACKEND, useExisting: MockMembroBackend },
      { provide: AUTH_API, useExisting: MockAuthApi },
      { provide: PERFIS_API, useExisting: MockPerfisApi },
    ]
  : [];
