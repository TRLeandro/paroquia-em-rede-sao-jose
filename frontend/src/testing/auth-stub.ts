import { signal } from '@angular/core';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { AuthUser, PerfilAdministrativo } from '../app/core/auth/auth.models';
import { usuarios } from '../app/core/auth/mock-data';
export function authStub(perfil: PerfilAdministrativo = 'PAROCO') {
  const currentUser = signal<AuthUser | null>({ ...usuarios[0], perfis: [perfil] });
  return {
    currentUser,
    currentUser$: of(currentUser()),
    notice: signal(''),
    ensureSession: () => of(currentUser()),
    logout: vi.fn(),
  };
}
