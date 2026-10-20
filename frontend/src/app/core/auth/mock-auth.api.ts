import { Injectable } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { defer, of } from 'rxjs';
import { AuthApi } from './auth.api';
import { AuthUser, Credentials, tokenExpiry } from './auth.models';
import { SENHA, token, usuarios } from '../../../testing/fixtures';
export function mockError(status: number, detail: string): never {
  throw new HttpErrorResponse({ status, error: { detail } });
}
@Injectable({ providedIn: 'root' })
export class MockAuthApi implements AuthApi {
  readonly users = usuarios.map((user) => ({ ...user })) as (AuthUser & {
    membro_id: number | null;
    status: string;
    data_nascimento: string;
    possui_pendencias: boolean;
  })[];
  private user(access: string, kind: string) {
    try {
      const claims = JSON.parse(atob(access.split('.')[1]));
      const user = this.users.find((candidate) => candidate.id === claims.user_id);
      if (
        !access.endsWith('.mock') ||
        claims.token_type !== kind ||
        tokenExpiry(access) <= Date.now() ||
        !user ||
        user.perfil === 'MEMBRO'
      )
        return mockError(401, 'Sessão inválida.');
      return user;
    } catch {
      return mockError(401, 'Sessão inválida.');
    }
  }
  login(credentials: Credentials) {
    return defer(() => {
      const user = this.users.find(
        (candidate) => candidate.email === credentials.email.trim().toLowerCase(),
      );
      if (!user || user.perfil === 'MEMBRO' || credentials.password !== SENHA)
        return mockError(401, 'E-mail ou senha incorretos.');
      return of({
        access: token(undefined, user.id),
        refresh: token(Math.floor(Date.now() / 1000) + 86400, user.id, 'refresh'),
        user: this.publicUser(user),
      });
    });
  }
  refresh(refresh: string) {
    return defer(() => of({ access: token(undefined, this.user(refresh, 'refresh').id) }));
  }
  me(access: string) {
    return defer(() => of(this.publicUser(this.user(access, 'access'))));
  }
  recover(_email: string) {
    return of({ detail: 'Instruções enviadas por e-mail se cadastrado.' });
  }
  private publicUser(user: AuthUser): AuthUser {
    const { id, nome, email, perfil, pastoral_id } = user;
    return { id, nome, email, perfil, pastoral_id };
  }
}
