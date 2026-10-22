import { Injectable, computed, signal } from '@angular/core';

export type UserRole = 'Pároco' | 'Admin' | 'Coordenador';

@Injectable({
  providedIn: 'root',
})
export class AuthPerfilService {
  /**
   * Papel do usuário logado na sessão atual.
   * Por padrão inicia como 'Pároco' (ou Coordenador) para atender aos casos de uso.
   */
  readonly currentRole = signal<UserRole>('Pároco');

  /**
   * Nome de exibição do usuário ativo.
   */
  readonly userName = computed(() => {
    switch (this.currentRole()) {
      case 'Pároco':
        return 'Pe. Antônio';
      case 'Admin':
        return 'Suporte UNITINS';
      case 'Coordenador':
        return 'Mateus Viana';
      default:
        return 'Usuário';
    }
  });

  /**
   * Rótulo descritivo do papel.
   */
  readonly roleLabel = computed(() => {
    switch (this.currentRole()) {
      case 'Pároco':
        return 'Pároco Ativo';
      case 'Admin':
        return 'Admin de Sistema';
      case 'Coordenador':
        return 'Coordenador · Coroinhas';
      default:
        return 'Membro';
    }
  });

  /**
   * Iniciais do usuário para o avatar.
   */
  readonly userInitials = computed(() => {
    switch (this.currentRole()) {
      case 'Pároco':
        return 'PC';
      case 'Admin':
        return 'SU';
      case 'Coordenador':
        return 'MV';
      default:
        return 'PC';
    }
  });

  /**
   * RF 1 / UC 1.4: O botão Desativar é visível e permitido apenas para Pároco e Admin.
   */
  readonly canDesativar = computed(() => {
    const role = this.currentRole();
    return role === 'Pároco' || role === 'Admin';
  });

  /**
   * Altera o papel ativo no sistema (útil para alternar perfis e simulações de teste).
   */
  setRole(role: UserRole): void {
    this.currentRole.set(role);
  }
}
