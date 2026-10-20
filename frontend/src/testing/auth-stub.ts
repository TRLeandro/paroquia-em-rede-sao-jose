import { signal } from '@angular/core';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { AuthUser } from '../app/core/auth/auth.models';
import { usuarios } from './fixtures';
export function authStub(perfil: AuthUser['perfil'] = 'PADRE') {
  const currentUser = signal<AuthUser | null>({ ...usuarios[0], perfil });
  return {
    currentUser,
    currentUser$: of(currentUser()),
    notice: signal(''),
    ensureSession: () => of(currentUser()),
    logout: vi.fn(),
  };
}
