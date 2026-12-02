import { COORDENACOES_API } from '../../features/membros/coordenacoes.api';
import { MockCoordenacoesApi } from '../../features/membros/mock-coordenacoes.api';
import { ACESSOS_API } from '../../features/usuarios/acessos.api';
import { MockAcessosApi } from '../../features/usuarios/mock-acessos.api';
import { environment } from '../../../environments/environment';
import { CALENDARIO_API } from '../services/calendario-api';
import { MockCalendarioApi } from '../services/mock-calendario-api';
import { MEMBRO_BACKEND } from '../services/membro.service';
import { MockMembroBackend } from '../services/mock-membro.backend';
import { PERFIS_API } from '../../features/perfis/perfis.api';
import { MockPerfisApi } from '../../features/perfis/mock-perfis.api';
import { INSTITUICAO_MOCK } from '../instituicao/instituicao.service';
import { MockInstituicaoApi } from '../instituicao/mock-instituicao.api';
import { Provider } from '@angular/core';
import { AUTH_API } from './auth.api';
import { MockAuthApi } from './mock-auth.api';
export const authBackendProviders: Provider[] = environment.useMock
  ? [
      { provide: COORDENACOES_API, useExisting: MockCoordenacoesApi },
      { provide: ACESSOS_API, useExisting: MockAcessosApi },
      { provide: CALENDARIO_API, useExisting: MockCalendarioApi },
      { provide: MEMBRO_BACKEND, useExisting: MockMembroBackend },
      { provide: AUTH_API, useExisting: MockAuthApi },
      { provide: PERFIS_API, useExisting: MockPerfisApi },
      { provide: INSTITUICAO_MOCK, useExisting: MockInstituicaoApi },
    ]
  : [];
