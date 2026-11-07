import { Injectable } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { defer, of } from 'rxjs';
import { AuthApi } from './auth.api';
import { AuthUser, Credentials, PasswordDefinition, tokenExpiry } from './auth.models';
import { SENHA, token, pessoas } from './mock-data';
export function mockError(status: number, detail: string): never {
  throw new HttpErrorResponse({ status, error: { detail } });
}
@Injectable({ providedIn: 'root' })
export class MockAuthApi implements AuthApi {
  readonly pessoas = structuredClone(pessoas);
  private readonly initialUserIds = new Set(
    this.pessoas.flatMap((pessoa) => (pessoa.usuario ? [pessoa.usuario.id] : [])),
  );
  private user(access: string, kind: string): AuthUser {
    try {
      const claims = JSON.parse(atob(access.split('.')[1]));
      const pessoa = this.pessoas.find((candidate) => candidate.usuario?.id === claims.user_id);
      if (
        !access.endsWith('.mock') ||
        claims.token_type !== kind ||
        tokenExpiry(access) <= Date.now() ||
        !pessoa ||
        !pessoa.usuario?.conta_ativa
      )
        return mockError(401, 'Sessão inválida.');
      return pessoa.usuario;
    } catch {
      return mockError(401, 'Sessão inválida.');
    }
  }
  logout() {
    return of({});
  }
  // O mock não usa segundo fator; existe só para cumprir a interface.
  loginCodigo() {
    return mockError(401, 'Código inválido.');
  }
  reenviarCodigo() {
    return mockError(401, 'Código expirado.');
  }
  login(credentials: Credentials) {
    return defer(() => {
      const pessoa = this.pessoas.find(
        (candidate) => candidate.usuario?.email === credentials.email.trim().toLowerCase(),
      );
      if (
        !pessoa ||
        !pessoa.usuario?.conta_ativa ||
        !this.initialUserIds.has(pessoa.usuario.id) ||
        credentials.password !== SENHA
      )
        return mockError(401, 'E-mail ou senha incorretos.');
      const user = pessoa.usuario;
      return of({
        access: token(undefined, user.id),
        refresh: token(Math.floor(Date.now() / 1000) + 86400, user.id, 'refresh'),
        user: structuredClone(user),
      });
    });
  }
  refresh(refresh: string) {
    return defer(() => of({ access: token(undefined, this.user(refresh, 'refresh').id) }));
  }
  me(access: string) {
    return defer(() => of(structuredClone(this.user(access, 'access'))));
  }
  recover(_email: string) {
    return of({ detail: 'Instruções enviadas por e-mail se cadastrado.' });
  }
  definePassword(_definition: PasswordDefinition) {
    // O mock não emite links de e-mail nem simula tokens de definição de senha.
    return defer(() => mockError(400, 'Link inválido ou expirado. Solicite um novo link.'));
  }
}
