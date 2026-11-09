import { DestroyRef, Injectable, effect, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { AuthService } from './auth.service';
import { SegurancaApi } from './seguranca.api';
import { Router, NavigationEnd } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { timeout } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class InatividadeService {
  private readonly auth = inject(AuthService);
  private readonly api = inject(SegurancaApi);
  private readonly router = inject(Router);
  readonly aviso = signal(false);
  readonly segundos = signal(120);
  readonly erro = signal('');
  readonly aguardando = signal(false);
  private prazo = 0;
  private servidorOffset = 0;
  private ultimaChamada = 0;
  private idUsuario: number | null = null;
  private versao = -1;
  private avisoDispensado = false;
  private atividadePendente = false;
  constructor() {
    this.router.events.pipe(takeUntilDestroyed()).subscribe((e) => {
      if (e instanceof NavigationEnd) {
        if (this.protegida()) this.consultar();
        else this.aviso.set(false);
      }
    });
    const refresh = () => this.consultar();
    const click = (event: MouseEvent) => {
      if (
        event.isTrusted &&
        !this.aviso() &&
        event.target instanceof Element &&
        !event.target.closest('[data-aviso-inatividade]') &&
        event.target.closest('button,a,[role="button"],input[type="checkbox"],input[type="radio"]')
      ) {
        this.registrar();
      }
    };
    document.addEventListener('click', click);
    const timer = window.setInterval(() => this.verificar(), 1000);
    const consulta = window.setInterval(refresh, 30000);
    effect(() => {
      const id = this.auth.currentUser()?.id ?? null;
      if (id !== this.idUsuario || this.versao !== this.auth.sessionVersion) {
        this.idUsuario = id;
        this.versao = this.auth.sessionVersion;
        this.prazo = 0;
        this.avisoDispensado = false;
        this.atividadePendente = false;
        this.aviso.set(false);
        if (id) {
          this.api.novaSessaoMock();
          this.consultar();
        }
      }
    });
    inject(DestroyRef).onDestroy(() => {
      document.removeEventListener('click', click);
      window.clearInterval(timer);
      window.clearInterval(consulta);
    });
  }
  consultar() {
    if (this.auth.currentUser() && this.protegida()) this.chamar(false);
  }
  registrar() {
    if (!this.auth.currentUser() || !this.protegida()) return;
    if (this.aguardando() || Date.now() - this.ultimaChamada < 10000) {
      this.atividadePendente = true;
      return;
    }
    this.chamar(true);
  }
  fecharAviso() {
    this.avisoDispensado = true;
    this.aviso.set(false);
  }
  continuar() {
    this.chamar(true);
  }
  sair() {
    this.auth.logout('Sua sessão foi encerrada. Entre novamente.');
  }
  verificar() {
    if (!this.auth.currentUser() || !this.prazo || !this.protegida()) return;
    if (this.atividadePendente && Date.now() - this.ultimaChamada >= 10000 && !this.aguardando()) {
      this.atividadePendente = false;
      this.chamar(true);
    }
    const restante = Math.ceil((this.prazo - Date.now() - this.servidorOffset) / 1000);
    this.segundos.set(Math.max(0, restante));
    if (restante <= 0) {
      // Outra aba pode ter registrado atividade. Confirmar no servidor antes
      // de revogar uma sessão cujo prazo local esteja desatualizado.
      if (!this.aguardando()) this.chamar(false);
    } else this.aviso.set(restante <= 120 && !this.avisoDispensado);
  }
  private chamar(renovar: boolean) {
    if (this.aguardando()) return;
    const version = this.auth.sessionVersion;
    if (renovar) this.ultimaChamada = Date.now();
    this.aguardando.set(true);
    this.api
      .atividade(renovar)
      .pipe(timeout(10000))
      .subscribe({
        next: (p) => {
          this.aguardando.set(false);
          if (version !== this.auth.sessionVersion) return;
          this.servidorOffset = Date.parse(p.agora) - Date.now();
          this.prazo = Math.min(Date.parse(p.inativa_em), Date.parse(p.expira_em));
          if (this.prazo <= Date.now() + this.servidorOffset) {
            this.sair();
            return;
          }
          if (renovar) this.avisoDispensado = false;
          this.erro.set('');
          this.verificar();
        },
        error: (e: unknown) => {
          this.aguardando.set(false);
          if (version !== this.auth.sessionVersion) return;
          if (e instanceof HttpErrorResponse && e.status === 401) this.sair();
          else if (this.prazo && this.prazo <= Date.now() + this.servidorOffset) this.sair();
          else this.erro.set('Não foi possível confirmar sua atividade. Tente novamente.');
        },
      });
  }
  private protegida() {
    return !/^\/(?:login|recuperar-senha|definir-senha|[dcl]\/|disponibilidade\/|ciencia\/)/.test(
      this.router.url,
    );
  }
}
