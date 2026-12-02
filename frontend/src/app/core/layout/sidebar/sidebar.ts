import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../auth/auth.service';
import { canSeeNavigation } from '../../auth/permissions';
import { InstituicaoService } from '../../instituicao/instituicao.service';
import { NAV_ITEMS } from '../../navigation/nav-items';
import { ToastService } from '../../../shared/services/toast.service';
import { NotificacoesService } from '../../notificacoes/notificacoes.service';
import { WhatsappReconectarComponent } from '../../../shared/components/whatsapp-reconectar/whatsapp-reconectar';
@Component({
  selector: 'app-sidebar',
  imports: [RouterLink, RouterLinkActive, WhatsappReconectarComponent],
  templateUrl: './sidebar.html',
  styleUrl: './sidebar.css',
})
export class SidebarComponent {
  readonly auth = inject(AuthService);
  readonly instituicao = inject(InstituicaoService);
  readonly toast = inject(ToastService);
  readonly mobileOpen = signal(false);
  readonly avisos = inject(NotificacoesService);
  readonly avisosAbertos = signal(false);
  readonly reconectando = signal(false);
  readonly account = signal(false);
  readonly esquecendo = signal(false);
  sairRemovendoConfianca() {
    if (this.esquecendo()) return;
    this.esquecendo.set(true);
    this.auth.revogarNavegador().subscribe({
      next: () => {
        this.esquecendo.set(false);
        this.account.set(false);
        this.auth.logout(
          'A confiança neste navegador foi removida. No próximo acesso, informe sua senha e o código.',
        );
      },
      error: () => {
        this.esquecendo.set(false);
        this.toast.error(
          'Não foi possível remover a confiança. Você continua conectado; tente novamente.',
        );
      },
    });
  }
  readonly roleLabel = computed(() =>
    this.auth.currentUser()?.raiz ? 'Conta raiz' : 'Conta de acesso',
  );
  readonly userName = computed(() => this.auth.currentUser()?.nome_completo ?? '');
  readonly initials = computed(() => {
    const partes = this.userName().split(/\s+/).filter(Boolean);
    const ini =
      partes.length > 1
        ? partes[0][0] + partes[partes.length - 1][0]
        : (partes[0] ?? '').slice(0, 2);
    return ini.toUpperCase();
  });
  readonly brandInitials = computed(() => {
    const partes = this.instituicao
      .sistemaNome()
      .split(/\s+/)
      .filter((p) => p.length > 2 || p === p.toUpperCase());
    if (partes.length >= 2) return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
    return this.instituicao.sistemaNome().slice(0, 2).toUpperCase() || 'PR';
  });
  readonly navItems = computed(() =>
    NAV_ITEMS.filter(
      (item) => !item.unavailable && canSeeNavigation(item, this.auth.currentUser()),
    ),
  );
}
