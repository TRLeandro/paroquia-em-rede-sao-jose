import { CATALOGO_ACESSOS } from '../app/core/auth/catalogo-acessos';
import { signal } from '@angular/core';
import { AuthUser } from '../app/core/auth/auth.models';
import { AuthService } from '../app/core/auth/auth.service';
import { MEMBRO_BACKEND } from '../app/core/services/membro.service';
import { MockMembroBackend } from '../app/core/services/mock-membro.backend';
import { PERFIS_API } from '../app/features/perfis/perfis.api';
import { of } from 'rxjs';
export function authMembros(perfis: string[] = ['ADMINISTRADOR']) {
  return {
    currentUser: signal<AuthUser | null>({
      id: 1,
      nome_completo: 'Usuário Teste',
      email: 'teste@example.test',
      raiz: perfis.includes('ADMINISTRADOR'),
      conta_ativa: true,
      permissoes: CATALOGO_ACESSOS.filter(
        (p) => !perfis.includes('COORDENADOR') || p.alcance === 'POR_PASTORAL',
      ).map((p) => ({
        codigo: p.codigo,
        permitido: true,
        todas_pastorais: p.alcance === 'POR_PASTORAL' && !perfis.includes('COORDENADOR'),
        pastorais: p.alcance === 'POR_PASTORAL' && perfis.includes('COORDENADOR') ? [1] : [],
      })),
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
            { id: 2, nome: 'Acólitos' },
          ]),
      },
    },
  ];
}
