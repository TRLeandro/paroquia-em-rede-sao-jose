import { CALENDARIO_BACKEND } from '../services/calendario.service';
import { MockCalendarioBackend } from '../services/mock-calendario.backend';
import { MEMBRO_BACKEND } from '../services/membro.service';
import { MockMembroBackend } from '../services/mock-membro.backend';
import { MISSA_BACKEND } from '../services/missa.service';
import { MockMissaBackend } from '../services/mock-missa.backend';
import { PERFIS_API } from '../../features/perfis/perfis.api';
import { MockPerfisApi } from '../../features/perfis/mock-perfis.api';
import { Provider } from '@angular/core';
import { AUTH_API } from './auth.api';
import { MockAuthApi } from './mock-auth.api';
export const authBackendProviders: Provider[] = [
  { provide: MEMBRO_BACKEND, useExisting: MockMembroBackend },
  { provide: MISSA_BACKEND, useExisting: MockMissaBackend },
  { provide: CALENDARIO_BACKEND, useExisting: MockCalendarioBackend },
  { provide: AUTH_API, useExisting: MockAuthApi },
  { provide: PERFIS_API, useExisting: MockPerfisApi },
];
