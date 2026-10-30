import { inject, Injectable } from '@angular/core';
import { defer, of } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { hasRole, PROFILE_MANAGER_ROLES } from '../../core/auth/permissions';
import { MockAuthApi, mockError } from '../../core/auth/mock-auth.api';
import { pastorais } from '../../core/auth/mock-data';
import { PerfisApi } from './perfis.api';
import { AlterarPerfil, isCoordinator, isEligible } from './perfis.models';
@Injectable({ providedIn: 'root' })
export class MockPerfisApi implements PerfisApi {
  private readonly store = inject(MockAuthApi);
  private readonly auth = inject(AuthService);
  private nextUserId = 4;
  private authorize() {
    if (!hasRole(this.auth.currentUser(), PROFILE_MANAGER_ROLES))
      mockError(403, 'Sem permissão para gerenciar perfis.');
  }
  pessoas() {
    return defer(() => {
      this.authorize();
      return of(structuredClone(this.store.pessoas));
    });
  }
  pastorais() {
    return defer(() => {
      if (!hasRole(this.auth.currentUser())) mockError(403, 'Sem permissão.');
      return of(structuredClone(pastorais));
    });
  }
  change(id: number, data: AlterarPerfil) {
    return defer(() => {
      this.authorize();
      const pessoa = this.store.pessoas.find((candidate) => candidate.id === id);
      if (!pessoa) return mockError(404, 'Pessoa não encontrada.');
      if (pessoa.usuario?.id === this.auth.currentUser()?.id)
        return mockError(403, 'Você não pode alterar o próprio perfil.');
      if (data.acao === 'PROMOVER') {
        if (!isEligible(pessoa))
          return mockError(400, 'Pessoa inativa, Administrador ou já Coordenador.');
        const pastoral = pastorais.find((pastoral) => pastoral.id === data.pastoral_id);
        if (!pastoral) return mockError(400, 'Selecione uma pastoral válida.');
        if (!pessoa.usuario) {
          if (!data.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email))
            return mockError(400, 'Informe um e-mail válido.');
          if (
            this.store.pessoas.some(
              (p) => p.usuario?.email.toLowerCase() === data.email!.toLowerCase(),
            )
          )
            return mockError(400, 'Este e-mail já está em uso.');
          pessoa.usuario = {
            id: this.nextUserId++,
            nome_completo: pessoa.nome_completo,
            email: data.email,
            perfis: ['COORDENADOR'],
            pastoral_id: data.pastoral_id,
            pastoral_nome: pastoral.nome,
          };
        } else {
          pessoa.usuario.perfis.push('COORDENADOR');
          pessoa.usuario.pastoral_id = data.pastoral_id;
          pessoa.usuario.pastoral_nome = pastoral.nome;
        }
      } else {
        if (!isCoordinator(pessoa)) return mockError(400, 'Esta pessoa não é Coordenador.');
        pessoa.usuario!.perfis = pessoa.usuario!.perfis.filter(
          (perfil) => perfil !== 'COORDENADOR',
        );
        pessoa.usuario!.pastoral_id = null;
        pessoa.usuario!.pastoral_nome = null;
        if (!pessoa.usuario!.perfis.length) pessoa.usuario = null;
      }
      return of({
        id: pessoa.id,
        nome_completo: pessoa.nome_completo,
        perfis: [...(pessoa.usuario?.perfis ?? [])],
        pastoral_id: pessoa.usuario?.pastoral_id ?? null,
      });
    });
  }
}
