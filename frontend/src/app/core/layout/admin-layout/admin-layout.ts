import { Component, HostListener, inject, signal } from '@angular/core';
import { RouterOutlet, Router, NavigationEnd } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthService } from '../../auth/auth.service';
import { SidebarComponent } from '../sidebar/sidebar';
import { ToastComponent } from '../../../shared/components/toast/toast';
import { InfoDialogoComponent } from '../../../shared/components/info-dialogo/info-dialogo';
import { ChaveInformativo } from '../../../shared/components/info-dialogo/informativos';
import { NotificacoesService } from '../../notificacoes/notificacoes.service';
import { ToastService } from '../../../shared/services/toast.service';
import { effect } from '@angular/core';
const AJUDA_POR_ROTA: Record<string, ChaveInformativo> = {
  dashboard: 'dashboard',
  membros: 'membros',
  homologacao: 'homologacao',
  missas: 'missas',
  calendario: 'missas',
  escalas: 'escalas',
  usuarios: 'usuarios',
  seguranca: 'seguranca',
  configuracoes: 'configuracoes',
};
@Component({
  selector: 'app-admin-layout',
  imports: [RouterOutlet, SidebarComponent, ToastComponent, InfoDialogoComponent],
  templateUrl: './admin-layout.html',
  styleUrl: './admin-layout.css',
})
export class AdminLayoutComponent {
  readonly auth = inject(AuthService);
  readonly help = signal(false);
  /** Tela sem informativo próprio não mostra o botão de ajuda. */
  readonly helpChave = signal<ChaveInformativo | null>(null);
  /** Esc fecha o pop-up ou menu aberto mais acima, como no protótipo. */
  @HostListener('document:keydown.escape')
  fecharTopo() {
    // Pop-up nativo aberto (ex.: informações sobre um diálogo) fecha só ele mesmo.
    if (document.querySelector('dialog[open]')) return;
    // Pop-ups do Angular Material (ex.: Promover) fecham sozinhos com Esc.
    if (document.querySelector('.cdk-overlay-container .mat-mdc-dialog-container')) return;
    const abertos = document.querySelectorAll<HTMLElement>('.scrim, .esc-menu-bd');
    abertos[abertos.length - 1]?.click();
  }
  constructor() {
    const router = inject(Router);
    const update = () => {
      const path = router.url.split(/[?#]/)[0].split('/')[1];
      this.helpChave.set(AJUDA_POR_ROTA[path] ?? null);
      this.help.set(false);
    };
    const avisos = inject(NotificacoesService);
    const toast = inject(ToastService);
    // Avisos pontuais (ex.: sem permissão) viram pop-up; os pendentes ficam no sino.
    effect(() => {
      const msg = this.auth.notice();
      if (msg && this.auth.currentUser()) {
        toast.error(msg);
        this.auth.notice.set('');
      }
    });
    router.events.pipe(takeUntilDestroyed()).subscribe((e) => {
      if (e instanceof NavigationEnd) {
        update();
        void avisos.atualizar();
      }
    });
    void avisos.atualizar();
    update();
  }
}
