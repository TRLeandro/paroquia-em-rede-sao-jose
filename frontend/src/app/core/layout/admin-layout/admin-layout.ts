import { Component, HostListener, inject, signal } from '@angular/core';
import { RouterOutlet, Router, NavigationEnd } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthService } from '../../auth/auth.service';
import { SidebarComponent } from '../sidebar/sidebar';
import { ToastComponent } from '../../../shared/components/toast/toast';
import { MvpDialogComponent } from '../../../shared/components/mvp-dialog/mvp-dialog';
import { NotificacoesService } from '../../notificacoes/notificacoes.service';
import { ToastService } from '../../../shared/services/toast.service';
import { effect } from '@angular/core';
@Component({
  selector: 'app-admin-layout',
  imports: [RouterOutlet, SidebarComponent, ToastComponent, MvpDialogComponent],
  templateUrl: './admin-layout.html',
  styleUrl: './admin-layout.css',
})
export class AdminLayoutComponent {
  readonly auth = inject(AuthService);
  readonly help = signal(false);
  readonly helpText = signal('');
  /** Esc fecha o pop-up ou menu aberto mais acima, como no protótipo. */
  @HostListener('document:keydown.escape')
  fecharTopo() {
    // Pop-ups do Angular Material (ex.: Promover) fecham sozinhos com Esc.
    if (document.querySelector('.cdk-overlay-container .mat-mdc-dialog-container')) return;
    const abertos = document.querySelectorAll<HTMLElement>('.scrim, .esc-menu-bd');
    abertos[abertos.length - 1]?.click();
  }
  constructor() {
    const router = inject(Router);
    const update = () => {
      const path = router.url.split('/')[1];
      this.helpText.set(
        (
          {
            missas:
              'Em Nova missa, cadastre missas avulsas, gere o mês a partir dos horários semanais ou crie uma missa de última hora com convocação direta. Defina as vagas de cada pastoral; zero indica que não participa. Depois de homologar, o calendário fica travado.',
            escalas:
              'Após homologar o calendário, abra a coleta e defina o prazo. Gere a escala prévia e ajuste os membros em cada missa. O coordenador envia ao pároco; pároco e administrador aprovam e publicam os PDFs.',
            membros:
              'Cadastre e consulte os membros da pastoral. Para menores, informe os dados do responsável. O cadastro precisa de homologação. O consentimento LGPD é dado posteriormente pelo membro ou responsável.',
            'missa-ultima-hora':
              'Preencha a missa, defina as vagas e selecione os membros que serão convocados. Confirme a convocação e acompanhe quem registrou ciência.',
            perfis:
              'Consulte as contas e altere os perfis autorizados. Confirme as alterações antes de aplicá-las.',
            homologacao: 'Confira os dados dos cadastros pendentes antes de aprovar ou recusar.',
            dashboard:
              'Acompanhe os membros por pastoral, as respostas de disponibilidade e a situação do calendário e da escala.',
          } as Record<string, string>
        )[path] ??
          'Preencha os dados obrigatórios, confira as informações e salve. Ações definitivas pedem confirmação.',
      );
      this.help.set(false);
    };
    const avisos = inject(NotificacoesService);
    const toast = inject(ToastService);
    // Avisos pontuais (ex.: sem permissão) viram pop-up; os pendentes ficam no sino.
    effect(() => {
      const msg = this.auth.notice();
      if (msg) {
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
