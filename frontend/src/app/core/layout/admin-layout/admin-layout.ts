import { Component, HostListener, inject, signal } from '@angular/core';
import {
  RouterOutlet,
  Router,
  NavigationCancel,
  NavigationEnd,
  NavigationError,
  NavigationStart,
} from '@angular/router';
import { CarregamentoService } from '../../carregamento/carregamento';
import { PreCarregamentoService } from '../../carregamento/pre-carregamento';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuthService } from '../../auth/auth.service';
import { SidebarComponent } from '../sidebar/sidebar';
import { ToastComponent } from '../../../shared/components/toast/toast';
import { InfoDialogoComponent } from '../../../shared/components/info-dialogo/info-dialogo';
import { ChaveInformativo } from '../../../shared/components/info-dialogo/informativos';
import { NotificacoesService } from '../../notificacoes/notificacoes.service';
import { ToastService } from '../../../shared/services/toast.service';
import { effect, untracked } from '@angular/core';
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
  /** Troca de tela: esconde a tela nova até as requisições dela terminarem. */
  readonly carregandoTela = signal(true);
  private readonly carregamento = inject(CarregamentoService);
  private readonly preCarregamento = inject(PreCarregamentoService);
  private navegando = true;
  private ocioso?: ReturnType<typeof setTimeout>;
  private limite?: ReturnType<typeof setTimeout>;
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
    // Tela pronta = navegação concluída e nenhuma requisição pendente por um instante
    // (o tempo de a tela nova disparar as dela). Máximo de 10 s para nunca travar.
    effect(() => {
      const pendentes = this.carregamento.pendentes();
      if (pendentes > 0) clearTimeout(this.ocioso);
      else if (!this.navegando && untracked(this.carregandoTela)) this.agendarFim();
    });
    router.events.pipe(takeUntilDestroyed()).subscribe((e) => {
      if (e instanceof NavigationStart) {
        // Só troca de tela; mudar ?query na mesma tela não mostra o carregando.
        const tela = (url: string) => url.split(/[?#]/)[0];
        if (tela(e.url) !== tela(router.url)) {
          this.navegando = true;
          this.carregandoTela.set(true);
          clearTimeout(this.limite);
          this.limite = setTimeout(() => this.terminarCarregamento(true), 10000);
        }
      }
      if (
        e instanceof NavigationEnd ||
        e instanceof NavigationCancel ||
        e instanceof NavigationError
      ) {
        this.navegando = false;
        if (this.carregamento.pendentes() === 0 && this.carregandoTela()) this.agendarFim();
      }
      if (e instanceof NavigationEnd) {
        update();
        void avisos.atualizar();
      }
    });
    void avisos.atualizar();
    update();
    // Layout criado depois da primeira navegação (raro): já pode encerrar quando ficar ocioso.
    this.navegando = !router.navigated;
    if (!this.navegando) this.agendarFim();
    this.limite = setTimeout(() => this.terminarCarregamento(true), 10000);
  }
  private agendarFim() {
    clearTimeout(this.ocioso);
    this.ocioso = setTimeout(() => this.terminarCarregamento(), 40);
  }
  private terminarCarregamento(forcar = false) {
    if (!forcar && (this.navegando || this.carregamento.pendentes() > 0)) return;
    clearTimeout(this.limite);
    clearTimeout(this.ocioso);
    this.carregandoTela.set(false);
    // Primeira tela pronta: aproveita para buscar por trás os dados das outras telas.
    void this.preCarregamento.aquecer();
  }
}
