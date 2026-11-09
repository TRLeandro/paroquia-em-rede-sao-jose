import { signal } from '@angular/core';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { AuthUser } from '../app/core/auth/auth.models';
import { usuarios } from '../app/core/auth/mock-data';
export function authStub(perfil: string = 'PAROCO') {
  const currentUser = signal<AuthUser | null>(usuarioTeste(perfil));
  return {
    currentUser,
    currentUser$: of(currentUser()),
    notice: signal(''),
    logoutFalhou: signal(false),
    navegadorEsquecido: signal(false),
    ensureSession: () => of(currentUser()),
    logout: vi.fn(),
  };
}

export function usuarioTeste(perfil: string = 'ADMINISTRADOR'): AuthUser {
  const u = structuredClone(
    usuarios[perfil === 'ADMINISTRADOR' ? 1 : perfil === 'COORDENADOR' ? 2 : 0],
  );
  if (perfil === 'COORDENADOR')
    u.permissoes = u.permissoes.filter(
      (p) =>
        ![
          'membros.homologar',
          'membros.desativar',
          'membros.reativar',
          'lgpd.revogar',
          'acessos.gerenciar',
        ].includes(p.codigo),
    );
  return u;
}
