import { signal } from '@angular/core';
import { AuthUser, PerfilAdministrativo } from '../app/core/auth/auth.models';
import { AuthService } from '../app/core/auth/auth.service';
import { MEMBRO_BACKEND } from '../app/core/services/membro.service';
import { MockMembroBackend } from '../app/core/services/mock-membro.backend';
import { PERFIS_API } from '../app/features/perfis/perfis.api';
import { of } from 'rxjs';
export function authMembros(perfis: PerfilAdministrativo[] = ['ADMINISTRADOR']) {
  return {
    currentUser: signal<AuthUser | null>({
      id: 1,
      nome_completo: 'Usuário Teste',
      email: 'teste@example.test',
      perfis,
      pastoral_id: 1,
    }),
    sessionVersion: 0,
  };
}
export function providersMembros(auth = authMembros()) {
  return [
    { provide: AuthService, useValue: auth },
    { provide: MEMBRO_BACKEND, useClass: MockMembroBackend },
    {
      provide: PERFIS_API,
      useValue: {
        pastorais: () =>
          of([
            { id: 1, nome: 'Coroinhas' },
            { id: 2, nome: 'Acólitos & Cerimoniários' },
          ]),
      },
    },
  ];
}
