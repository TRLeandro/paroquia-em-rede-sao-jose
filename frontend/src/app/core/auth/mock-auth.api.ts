import { Injectable } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { defer, of } from 'rxjs';
import { AuthApi } from './auth.api';
import { Credentials, PasswordDefinition } from './auth.models';
import { SENHA, pessoas } from './mock-data';
export function mockError(status: number, detail: string): never {
  throw new HttpErrorResponse({ status, error: { detail } });
}
@Injectable({ providedIn: 'root' })
export class MockAuthApi implements AuthApi {
  readonly pessoas = structuredClone(pessoas);
  private readonly initialUserIds = new Set(
    this.pessoas.flatMap((pessoa) => (pessoa.usuario ? [pessoa.usuario.id] : [])),
  );
  private activeId: number | null = (() => {
    try {
      return Number(localStorage.getItem('paroquia.mock-user.v2')) || null;
    } catch {
      return null;
    }
  })();
  logout() {
    this.activeId = null;
    try {
      localStorage.removeItem('paroquia.mock-user.v2');
    } catch {}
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
      this.activeId = user.id;
      try {
        localStorage.setItem('paroquia.mock-user.v2', String(user.id));
      } catch {}
      return of({
        user: structuredClone(user),
      });
    });
  }
  refresh() {
    return defer(() => {
      if (!this.activeId) return mockError(401, 'Sessão inválida.');
      return of({ detail: 'Sessão renovada.' });
    });
  }
  me() {
    return defer(() => {
      try {
        this.activeId = Number(localStorage.getItem('paroquia.mock-user.v2')) || null;
      } catch {}
      const pessoa = this.pessoas.find((p) => p.usuario?.id === this.activeId);
      if (!pessoa?.usuario?.conta_ativa) return mockError(401, 'Sessão inválida.');
      return of(structuredClone(pessoa.usuario));
    });
  }
  revogarNavegador() {
    return of({ detail: 'Este navegador voltará a pedir o código.' });
  }
  recover(_email: string) {
    return of({ detail: 'Instruções enviadas por e-mail se cadastrado.' });
  }
  definePassword(_definition: PasswordDefinition) {
    // O mock não emite links de e-mail nem simula tokens de definição de senha.
    return defer(() => mockError(400, 'Link inválido ou expirado. Solicite um novo link.'));
  }
}
