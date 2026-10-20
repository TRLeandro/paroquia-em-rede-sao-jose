import { inject, Injectable } from '@angular/core';
import { defer, of } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { hasRole, MANAGER_ROLES } from '../../core/auth/permissions';
import { MockAuthApi, mockError } from '../../core/auth/mock-auth.api';
import { pastorais } from '../../../testing/fixtures';
import { PerfisApi } from './perfis.api';
import { AlterarPerfil, isEligible } from './perfis.models';
@Injectable({ providedIn: 'root' })
export class MockPerfisApi implements PerfisApi {
  private readonly store = inject(MockAuthApi);
  private readonly auth = inject(AuthService);
  readonly history: { usuario_id: number; anterior: string; novo: string; motivo?: string }[] = [];
  private authorize() {
    if (!hasRole(this.auth.currentUser(), MANAGER_ROLES))
      mockError(403, 'Sem permissão para gerenciar perfis.');
  }
  users() {
    return defer(() => {
      this.authorize();
      return of(this.store.users.map((user) => ({ ...user })));
    });
  }
  pastorais() {
    return defer(() => {
      this.authorize();
      return of(pastorais.map((pastoral) => ({ ...pastoral })));
    });
  }
  change(id: number, data: AlterarPerfil) {
    return defer(() => {
      this.authorize();
      const user = this.store.users.find((candidate) => candidate.id === id);
      if (!user) return mockError(404, 'Usuário não encontrado.');
      if (
        !['MEMBRO', 'COORDENADOR'].includes(user.perfil) ||
        !['MEMBRO', 'COORDENADOR'].includes(data.perfil)
      )
        return mockError(400, 'Alteração de perfil não permitida.');
      if (data.perfil === 'COORDENADOR') {
        if (!isEligible(user))
          return mockError(400, 'Somente membros ativos e maiores de idade podem ser promovidos.');
        if (!pastorais.some((pastoral) => pastoral.id === data.pastoral_id))
          return mockError(400, 'Selecione uma pastoral válida.');
        const previous = this.store.users.find(
          (candidate) =>
            candidate.perfil === 'COORDENADOR' && candidate.pastoral_id === data.pastoral_id,
        );
        if (previous && !data.substituir_coordenador)
          return mockError(400, 'Confirme a substituição do coordenador atual.');
        // Todas as validações precedem a mutação; substituição única e sem estado parcial.
        if (previous) {
          previous.perfil = 'MEMBRO';
          this.history.push({
            usuario_id: previous.id,
            anterior: 'COORDENADOR',
            novo: 'MEMBRO',
            motivo: 'Substituição de coordenador',
          });
        }
      } else {
        if (user.perfil !== 'COORDENADOR') return mockError(400, 'Este usuário não é coordenador.');
        if (user.possui_pendencias && !data.confirmar_sem_coordenador)
          return mockError(400, 'Confirme que a pastoral ficará sem coordenador.');
      }
      this.history.push({
        usuario_id: user.id,
        anterior: user.perfil,
        novo: data.perfil,
        motivo: data.motivo,
      });
      user.perfil = data.perfil;
      if (data.perfil === 'COORDENADOR') user.pastoral_id = data.pastoral_id;
      return of({
        id: user.id,
        nome: user.nome,
        perfil: user.perfil,
        pastoral_id: user.pastoral_id,
      });
    });
  }
}
